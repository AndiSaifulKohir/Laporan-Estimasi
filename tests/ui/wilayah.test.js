/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Harga wilayah dan pilihan AHSP yang pernah dipakai di browser.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';
import { buatBerkas, proyekBaru, salinAhsp } from '../../src/inti/proyek.js';
import { itemBaru, judulBaru } from '../../src/inti/rab.js';

const data = JSON.parse(readFileSync(new URL('../../data/ahsp-cipta-karya.json', import.meta.url)));
let server, browser;
before(async () => {
  server = await jalankan(0);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
});
after(async () => { await browser?.close(); await server?.tutup(); });

const KODE = '2.2.1.4.5'; // beton 20 MPa manual: upah, semen, pasir, kerikil, air
const proyek = (kedua) => ({ ...proyekBaru('2026-01-01'), nama: 'Contoh', ahsp: { [KODE]: salinAhsp(data.analisis.find((a) => a.kode === KODE)) },
  rab: [judulBaru(1, 'Beton'), itemBaru(2, { uraian: 'Beton rabat khas teras', satuan: 'm3', volume: 2, ahsp: KODE }), ...(kedua ? [itemBaru(3, { uraian: 'Beton rabat khas teras', satuan: 'm3', volume: 1 })] : [])] });
async function buka(isi, jalur) {
  const konteks = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'id-ID', acceptDownloads: true }), h = await konteks.newPage(), galat = [];
  h.on('pageerror', (e) => galat.push(e.message));
  h.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  await h.goto(`http://localhost:${server.port}/estimate/app`);
  await h.evaluate((s) => localStorage.setItem('estimasi:proyek', s), JSON.stringify({ isi: buatBerkas(isi, '2026-01-01T00:00:00Z'), berubah: false, berkas: null }));
  await h.goto(`http://localhost:${server.port}/estimate/app${jalur}`);
  await h.reload();
  await h.locator('#isi').waitFor();
  return { h, galat, tutup: () => konteks.close() };
}

const tempel = (l, teks) => l.evaluate((e, isi) => { const d = new DataTransfer(); d.setData('text/plain', isi); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, teks);

test('layar Harga dasar: isi yang sama persis sekaligus, pastikan yang ragu di barisnya, tempel ke bawah', async () => {
  const { h, galat, tutup } = await buka(proyek(), '#/harga'), kemajuan = h.locator('#harga-kemajuan');
  const baris = (nama) => h.locator('#isi-harga tr').filter({ has: h.locator('.h-uraian', { hasText: new RegExp(`^${nama}$`) }) });
  await h.locator('#harga-pasti', { hasText: 'Isi 4 harga' }).click(); // Pekerja, Kepala Tukang, Mandor, Air
  assert.match(await kemajuan.innerText(), /4 dari 8/);
  assert.equal(await baris('Semen Portland').locator('input').inputValue(), '', 'yang dihitung dari zak harus ditekan sendiri');
  await baris('Semen Portland').locator('.pakai').click();
  assert.match(await kemajuan.innerText(), /5 dari 8/);
  assert.match(await baris('Semen Portland').innerText(), /hal\. PDF 38: Semen, Berat 40 Kg, Rp75\.900\/Zak ÷ 40.*Zona 1/);
  assert.equal(await h.evaluate(() => document.activeElement.dataset.k + document.activeElement.value), 'dasar', 'fokus pindah ke harga kosong berikutnya');
  await baris('Pekerja').locator('input').press('Control+z');
  assert.match(await kemajuan.innerText(), /4 dari 8/);
  await baris('Pekerja').locator('input').press('Control+z');
  assert.match(await kemajuan.innerText(), /0 dari 8/);
  await h.locator('.bilah select').selectOption('2');
  assert.equal(await h.locator('#harga-pasti', { hasText: 'Isi 4 harga' }).count(), 0, 'upah Zona 1 tidak otomatis dipakai untuk Zona 2');
  await tempel(h.locator('#isi-harga input').first(), '200.000\n210.000\n220.000\n');
  assert.match(await kemajuan.innerText(), /3 dari 8/);
  assert.equal(await h.locator('#isi-harga input').nth(2).inputValue(), '220.000');
  await h.locator('#kabar button').click();
  assert.match(await kemajuan.innerText(), /0 dari 8/);
  assert.deepEqual(galat, []);
  await tutup();
});

test('RAB: semua harga diisi tanpa meninggalkan tabel, jumlahnya langsung berubah, dan bisa diurungkan', async () => {
  const isi = proyek(), KEDUA = '1.1.1.3';
  isi.ahsp[KEDUA] = salinAhsp(data.analisis.find((a) => a.kode === KEDUA));
  isi.rab.push(itemBaru(3, { uraian: 'Pagar', satuan: "m'", volume: 10, ahsp: KEDUA }));
  const { h, galat, tutup } = await buka(isi, '#/rab'), panel = h.locator('.rincian-harga');
  await h.locator('#rab-pasti').click();
  assert.match(await h.locator('#rab-pesan').innerText(), /harga dari Pergub/);
  await h.locator('#rab-lengkapi').click();
  await panel.waitFor();
  while (await panel.locator('.pakai').count()) await panel.locator('.pakai').first().click();
  for (const pilihan = panel.locator('.pilih-dulu select'); await pilihan.count();) await pilihan.first().selectOption({ index: 1 });
  assert.match(await h.locator('tr[data-baris="2"] .l-hasil').innerText(), /^[\d.,]+$/);
  assert.equal(await h.evaluate(() => document.activeElement.dataset.aksi), 'harga-berikut');
  await h.keyboard.press('Enter');
  const kawat = panel.locator('tr').filter({ hasText: 'Kawat duri' });
  assert.equal(await kawat.locator('.pakai').count(), 0, 'yang hanya mirip atau jauh berbeda harganya harus dipilih dari daftar');
  assert.match(await panel.innerText(), new RegExp(`AHSP ${KEDUA.replaceAll('.', '\\.')}`));
  await h.keyboard.type('190.000'); // fokus sudah di harga kosong pertama
  await h.keyboard.press('Enter');
  assert.ok((await panel.locator('input').evaluateAll((d) => d.map((e) => e.value))).includes('190.000'));
  await panel.locator('[data-k="sumber"]').fill('Survei');
  await h.keyboard.press('Tab');
  assert.match(await panel.innerText(), /Survei · /);
  assert.equal(await h.locator('#lembar tr.item').count(), 2, 'Enter di harga tidak menambah baris');
  for (let i = 0; i < 20 && await h.locator('#rab-urung').isEnabled(); i += 1) await h.locator('#rab-urung').click();
  assert.match(await h.locator('#rab-kemajuan').innerText(), /^0 dari/);
  assert.match(await h.locator('tr[data-baris="2"] .kurang').innerText(), /8 harga kosong/);
  assert.deepEqual(galat, []);
  await tutup();
});

test('RAB: rujukan resmi di kolom Sumber, bukan di nama item; berkas lama ikut dirapikan', async () => {
  const a = data.analisis.find((x) => x.kode === '1.1.1.1'), isi = { ...proyekBaru('2026-01-01'), ahsp: { [a.kode]: salinAhsp(a) }, rab: [itemBaru(1, { uraian: a.nama, satuan: a.satuan, ahsp: a.kode }), itemBaru(2, { uraian: 'Harga sendiri', satuan: 'ls', volume: 1, harga: 5 })] };
  const { h, galat, tutup } = await buka(isi, '#/rab');
  assert.doesNotMatch(await h.locator('[data-id="1"][data-k="uraian"]').inputValue(), /Permen/);
  assert.match(await h.locator('tr[data-baris="1"] .l-sumber').innerText(), /SE 47\/2026 hal\. \d+\s+Permen PUPR 08\/2023\/B\/U\.1\.1\.1\(c\)/);
  assert.match(await h.locator('tr[data-baris="1"] .l-sumber').getAttribute('title'), /Lihat Permen PUPR Nomor 8 Tahun 2023 Lampiran B/);
  assert.equal(await h.locator('tr[data-baris="2"] .l-sumber').innerText(), '–');
  const tengah = await h.locator('tr[data-baris="1"]').evaluate((tr) => ['.l-no', '[data-k="satuan"]', '[data-k="volume"]', '.kurang', '.l-hasil', '.kode-ahsp a'].map((s) => { const r = tr.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; }));
  assert.ok(Math.max(...tengah) - Math.min(...tengah) < 3, `isi baris tidak sejajar: ${tengah}`);
  assert.deepEqual(galat, []);
  await tutup();
});

test('pilihan AHSP sebelumnya diusulkan lagi, tetapi tetap harus ditekan', async () => {
  const { h, galat, tutup } = await buka(proyek(true), '#/cocokkan'), kartu = h.locator('#daftar-cocok li').first();
  assert.match(await h.locator('.kartu-tanya').innerText(), new RegExp(`Pernah Anda pilih[^]*${KODE.replaceAll('.', '\\.')}`));
  await h.locator('#cocok-mode').click();
  assert.match(await kartu.innerText(), /Pernah Anda pilih/);
  assert.equal(await kartu.locator('select').inputValue(), KODE);
  assert.match(await h.locator('#cocok-kemajuan').innerText(), /1 dari 2/);
  assert.ok(await h.locator('#cocok-pakai-semua').isHidden(), 'tidak ikut "Pakai yang sesuai"');
  await h.locator('[data-saring="pernah"]').click();
  await h.locator('#cocok-pakai-semua').click();
  assert.match(await h.locator('#cocok-kemajuan').innerText(), /2 dari 2/);
  assert.deepEqual(galat, []);
  await tutup();
});

test('PPN per harga, hapus semua, dan ganti sumber: semuanya bisa diurungkan', async () => {
  const { h, galat, tutup } = await buka(proyek(), '#/harga'), kemajuan = h.locator('#harga-kemajuan'), dialog = h.locator('#dialog-ganti-harga');
  const baris = (nama) => h.locator('#isi-harga tr').filter({ has: h.locator('.h-uraian', { hasText: new RegExp(`^${nama}$`) }) });
  assert.ok(await h.locator('#harga-hapus').isHidden() && await h.locator('#harga-ganti').isHidden());
  await h.locator('#harga-pasti').click();
  await baris('Semen Portland').locator('.pakai').click();
  assert.doesNotMatch(await baris('Semen Portland').innerText(), /tanpa PPN/, 'harga daftar dipakai utuh');
  assert.equal(await baris('Pekerja').locator('[data-aksi="ppn"]').count(), 0, 'upah tidak punya tanda PPN');
  await baris('Semen Portland').locator('[data-aksi="ppn"]').check();
  assert.match(await baris('Semen Portland').innerText(), /dihitung Rp1\.709,46 tanpa PPN/);
  await baris('Semen Portland').locator('[data-aksi="ppn"]').uncheck();
  assert.doesNotMatch(await baris('Semen Portland').innerText(), /tanpa PPN/);
  await baris('Mandor').locator('input[data-k="dasar"]').fill('250.000');
  await h.keyboard.press('Tab');

  await h.locator('#harga-ganti').click();
  await dialog.locator('select').selectOption('2');
  await dialog.locator('section').first().locator('button').click();
  const beda = dialog.locator('tbody tr').filter({ hasText: 'Semen Portland' });
  assert.ok(await beda.locator('input').isChecked());
  await dialog.locator('.tombol.utama').click();
  assert.match(await baris('Semen Portland').innerText(), /Zona 2/);
  assert.match(await baris('Pekerja').innerText(), /Zona 1/, 'upah hanya ada untuk Zona 1');
  assert.equal(await baris('Mandor').locator('input').inputValue(), '250.000');
  await h.locator('#kabar button').click();
  assert.match(await baris('Semen Portland').innerText(), /Zona 1/);

  await h.locator('#harga-ganti').click();
  await dialog.locator('textarea').fill('Semen Portland\tkg\t2.000\nMandor\tOH\t260.000');
  await dialog.locator('section').last().locator('button').click();
  assert.match(await dialog.locator('details').innerText(), /3 harga tidak ada di sumber baru/); // Pekerja, Kepala Tukang, Air
  await dialog.locator('.tombol.utama', { hasText: 'Ganti 1 harga' }).click();
  assert.equal(await baris('Semen Portland').locator('input[data-k="dasar"]').inputValue(), '2.000');
  assert.match(await baris('Pekerja').innerText(), /tidak ada di sumber yang baru/);
  assert.equal(await baris('Mandor').locator('input').inputValue(), '250.000', 'ketikan tidak ikut diganti');
  await h.locator('#kabar button').click();

  await h.locator('#harga-hapus').click();
  await dialog.locator('.tombol', { hasText: 'Jangan hapus' }).click();
  assert.match(await kemajuan.innerText(), /5 dari 8/);
  await h.locator('#harga-hapus').click();
  assert.match(await dialog.innerText(), /Anda ketik sendiri: 1/);
  await dialog.locator('.bahaya').click();
  assert.match(await kemajuan.innerText(), /0 dari 8/);
  await h.locator('#kabar button').click();
  assert.match(await kemajuan.innerText(), /5 dari 8/);
  assert.deepEqual(galat, []);
  await tutup();
});

test('proyek lama: total tetap sampai pengguna memakai harga daftar utuh', async () => {
  const isi = proyek(), lama = (nama, satuan, harga, sumber, tanda = {}) => [`${nama}|${satuan}`.toLowerCase(), { nama, satuan, harga, sumber, tanggal: '', wilayah: '', ...tanda }];
  isi.harga = Object.fromEntries([lama('Semen Portland', 'kg', 1897.5, 'Pergub Sulsel 10/2025, SSH 2026', { ppn: true })]);
  const { h, galat, tutup } = await buka(isi, '#/rab');
  assert.match(await h.locator('#rekap-beda-ppn').innerText(), /^1 harga/);
  assert.ok(!await h.locator('#rekap-daftar-ppn').isChecked());
  assert.match(await h.locator('#ppn-keluar').innerText(), /dari 1 harga/, 'belum berubah diam-diam');
  await h.locator('#rekap-beda-ppn button').click();
  assert.equal(await h.locator('#rekap-beda-ppn').count(), 0);
  assert.equal(await h.locator('#ppn-keluar').count(), 0);
  await h.locator('#rab-urung').click();
  assert.equal(await h.locator('#rekap-beda-ppn').count(), 1);
  assert.deepEqual(galat, []);
  await tutup();
});

test('setelan PPN harga daftar berlaku untuk semua, juga yang diisi kemudian, tersimpan, dan bisa diurungkan', async () => {
  const { h, galat, tutup } = await buka(proyek(), '#/harga'), kotak = h.locator('#harga-daftar-ppn');
  const baris = (nama) => h.locator('#isi-harga tr').filter({ has: h.locator('.h-uraian', { hasText: new RegExp(`^${nama}$`) }) }), tanda = (nama) => baris(nama).locator('[data-aksi="ppn"]').isChecked();
  await baris('Semen Portland').locator('.pakai').click();
  assert.equal(await tanda('Semen Portland'), false);
  await kotak.check();
  assert.equal(await tanda('Semen Portland'), true);
  await h.locator('#kabar button').click();
  assert.equal(await kotak.isChecked() || await tanda('Semen Portland'), false, 'setelan dan tandanya diurungkan bersama');
  await kotak.check();
  await baris('Semen Portland').locator('.silang').click();
  await baris('Semen Portland').locator('.pakai').click();
  assert.equal(await tanda('Semen Portland'), true, 'harga daftar baru mengikuti setelan');
  await h.waitForTimeout(600);
  await h.reload();
  await h.evaluate(() => { location.hash = '#/rab'; });
  assert.ok(await h.locator('#rekap-daftar-ppn').isChecked());
  assert.deepEqual(galat, []);
  await tutup();
});

test('jam kerja per hari: upah usulan ikut berubah, ketikan tetap, bisa diurungkan, dan tersimpan', async () => {
  const sda = JSON.parse(readFileSync(new URL('../../data/ahsp-sda.json', import.meta.url))).analisis.find((a) => a.kode === 'A.3.02.1b');
  const { h, galat, tutup } = await buka({ ...proyekBaru('2026-01-01'), nama: 'Saluran', ahsp: { [sda.kode]: salinAhsp({ ...sda, bidang: 'sda' }) }, rab: [itemBaru(1, { uraian: 'Buang tanah', satuan: 'm3', volume: 1, ahsp: sda.kode })] }, '#/harga');
  const baris = (nama) => h.locator('#isi-harga tr').filter({ has: h.locator('.h-uraian', { hasText: new RegExp(`^${nama}$`) }) }), harga = (nama) => baris(nama).locator('input').first().inputValue(), jam = h.locator('#harga-jam');
  const angka = (s) => Number(s.replace(/\./g, '').replace(',', '.'));
  assert.equal(await jam.inputValue(), '7');
  await baris('Pekerja').locator('.pakai').click();
  await baris('Mandor').locator('input').first().fill('30.000');
  await baris('Mandor').locator('input').first().press('Enter');
  const tujuh = angka(await harga('Pekerja'));
  await jam.fill('8');
  await jam.press('Tab');
  assert.ok(Math.abs(angka(await harga('Pekerja')) - tujuh * 7 / 8) < 0.02);
  assert.match(await baris('Pekerja').innerText(), /÷ 8 jam/);
  assert.equal(await harga('Mandor'), '30.000');
  assert.match(await h.locator('#harga-bilah').innerText(), /untuk 7 jam; di sini upah yang sama dibagi 8 jam/);
  await jam.fill('30');
  await jam.press('Tab');
  assert.equal(await jam.inputValue(), '8');
  assert.match(await h.locator('#kabar').innerText(), /bukan jam kerja/);
  await h.reload();
  assert.equal(await jam.inputValue(), '8');
  await h.locator('.nav a[href="#/rab"], #nav-rab').first().click();
  await h.locator('#rab-jam').fill('7,5');
  await h.locator('#rab-jam').press('Tab');
  await h.locator('#rab-urung').click();
  assert.equal(await h.locator('#rab-jam').inputValue(), '8');
  await h.locator('#nav-harga').click();
  assert.ok(Math.abs(angka(await harga('Pekerja')) - tujuh * 7 / 8) < 0.02);
  if (process.env.POTRET) await h.screenshot({ path: process.env.POTRET });
  assert.deepEqual(galat, []);
  await tutup();
});
