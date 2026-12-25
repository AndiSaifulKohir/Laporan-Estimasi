/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Alur RAB di browser: kumpulkan item, isi harga sekali, volume, tempel dari Excel, dan unduh .xlsx.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';
import { buatBerkas, proyekBaru, salinAhsp } from '../../src/inti/proyek.js';
import { barisHitung, hargaPerlu, itemBaru, judulBaru } from '../../src/inti/rab.js';

const XLSX = createRequire(import.meta.url)('xlsx');
let server, browser;
before(async () => {
  server = await jalankan(0);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
});
after(async () => { await browser?.close(); await server?.tutup(); });

async function buka(jalur = '#/rab', lebar = 1280) {
  const konteks = await browser.newContext({ viewport: { width: lebar, height: 900 }, locale: 'id-ID', acceptDownloads: true }), h = await konteks.newPage(), galat = [];
  h.on('pageerror', (e) => galat.push(e.message));
  h.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  await h.goto(`http://localhost:${server.port}/estimate/app${jalur}`);
  await h.locator('#isi').waitFor();
  return { h, galat, tutup: () => konteks.close() };
}
const sel = (h, id, k) => h.locator(`#lembar [data-id="${id}"][data-k="${k}"]`);
const tempel = (l, teks) => l.evaluate((e, isi) => { const d = new DataTransfer(); d.setData('text/plain', isi); e.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, teks);
async function unduh(h, tombol) {
  const [u] = await Promise.all([h.waitForEvent('download'), h.locator(tombol).click()]), di = join(tmpdir(), u.suggestedFilename());
  await u.saveAs(di);
  return { nama: u.suggestedFilename(), buku: XLSX.read(await readFile(di)) };
}

test('kumpulkan item per judul, isi harga sekali, lalu total dan .xlsx', async () => {
  const { h, galat, tutup } = await buka('');
  await h.locator('#nama-judul').fill('Pekerjaan persiapan');
  await h.locator('#nama-judul').press('Enter');
  await h.locator('#tanya').fill('1.2.1.1.1');
  const tambah = h.locator('#hasil [data-kode="1.2.1.1.1"]');
  await tambah.click();
  await tambah.click();
  assert.match(await h.locator('#hasil li').first().innerText(), /Dipilih 2×/);
  assert.match(await h.locator('#buka-daftar').innerText(), /2 item/);
  await h.locator('#buka-daftar').click();
  await h.locator('#lembar tr.item').first().waitFor(); // pindah layar lewat hashchange, sesudah klik selesai
  assert.equal(await h.locator('#lembar tr.item').count(), 2);
  await sel(h, 2, 'volume').fill('10');
  await sel(h, 3, 'volume').click(); // pindah sel dengan tetikus saat isian belum disimpan
  assert.equal(await h.evaluate(() => document.activeElement.dataset.id), '3');
  await h.keyboard.type('2,5');
  await h.keyboard.press('Tab');
  assert.match(await h.locator('#belum').innerText(), /2 item belum lengkap/);
  await h.locator('#nav-harga').click();
  await h.locator('#harga-kemajuan', { hasText: '0 dari 2' }).waitFor();
  await h.locator('#isi-harga input').nth(0).click();
  await h.keyboard.type('200.000');
  await h.keyboard.press('Enter');
  await h.keyboard.type('100.000');
  await h.keyboard.press('Tab');
  await h.waitForFunction(() => /2 dari 2/.test(document.getElementById('harga-kemajuan').textContent));
  assert.match(await h.locator('#isi-harga').innerText(), /Sumber belum diisi/);
  await h.locator('#harga-sumber summary').click();
  await h.locator('#harga-sumber input').first().fill('Survei contoh');
  await h.keyboard.press('Tab');
  await h.locator('#isi-harga small', { hasText: 'Survei contoh' }).nth(1).waitFor();
  assert.equal(await h.locator('#isi-harga small', { hasText: 'Survei contoh' }).count(), 2, 'sumber juga berlaku bagi harga yang sudah diketik');
  await h.locator('#nav-rab').click();
  await h.locator('#lembar').waitFor();
  assert.equal(await sel(h, 2, 'harga').inputValue(), '90.860');
  assert.match(await h.locator('#rekap .total').innerText(), /Rp 1\.260\.682,5/);
  const { nama, buku } = await unduh(h, '#unduh-xlsx');
  assert.match(nama, /-RAB\.xlsx$/);
  assert.deepEqual(buku.SheetNames, ['Rekap', 'RAB', 'Backup Volume', 'AHSP', 'Harga Dasar', 'Disclaimer']);
  await h.goto(`http://localhost:${server.port}/estimate/app#/ahsp/1.2.1.1.1`);
  await h.locator('#unduh-analisis').waitFor();
  assert.deepEqual((await unduh(h, '#unduh-analisis')).buku.SheetNames, ['AHSP', 'Harga Dasar', 'Disclaimer']);
  assert.deepEqual(galat, []);
  await tutup();
});

test('lembar kerja: papan ketik, backup volume, tempel dari Excel, urungkan', async () => {
  const { h, galat, tutup } = await buka();
  await h.locator('#rab-item').click();
  await tempel(sel(h, 1, 'uraian'), 'A\tTANAH\t\t\t\n1\tGalian\tm3\t\t90.000\n2\tUrugan\tm3\t\t30.000\n');
  assert.equal(await h.locator('#lembar tr.item').count(), 2);
  const [galian, urugan] = await h.locator('#lembar tr.item').evaluateAll((d) => d.map((e) => e.dataset.baris));
  await sel(h, galian, 'rinci').click();
  await h.keyboard.type('As 1');
  await h.keyboard.press('Tab');
  await h.keyboard.press('Tab');
  await h.keyboard.type('2');
  await h.keyboard.press('Tab');
  await h.keyboard.type('10');
  await h.keyboard.press('Enter');
  assert.equal(await sel(h, galian, 'volume').inputValue(), '20');
  await tempel(h.locator(`[data-id="${galian}"][data-h="1"][data-k="h-uraian"]`), 'Bukaan\t-1\t2,5\t2\n');
  assert.equal(await sel(h, galian, 'volume').inputValue(), '15');
  await sel(h, urugan, 'rinci').click();
  await h.locator(`[data-id="${urugan}"][data-h="0"][data-k="h-dari"]`).selectOption(galian);
  await h.locator(`[data-id="${urugan}"][data-h="0"][data-k="h-jumlah"]`).fill('0,2');
  await h.keyboard.press('Enter');
  assert.equal(await sel(h, urugan, 'volume').inputValue(), '3');
  assert.match(await h.locator('#rekap').innerText(), /1\.440\.000/);
  await sel(h, urugan, 'harga').fill('abc');
  await h.keyboard.press('ArrowUp');
  assert.match(await h.locator('#rab-pesan').innerText(), /bukan angka/);
  assert.equal(await sel(h, urugan, 'harga').inputValue(), '30.000');
  await sel(h, galian, 'uraian').click();
  await h.locator('#rab-hapus').click();
  assert.match(await h.locator('#rab-pesan').innerText(), /mengacu/);
  await h.locator('#rab-urung').click();
  assert.equal(await sel(h, urugan, 'volume').inputValue(), '3');
  await h.reload();
  assert.equal(await sel(h, urugan, 'volume').inputValue(), '3');
  assert.deepEqual(galat, []);
  await tutup();
});

test('pilih AHSP untuk item yang sudah ada, lalu kembali ke barisnya', async () => {
  const { h, galat, tutup } = await buka();
  await h.locator('#rab-item').click();
  await h.keyboard.type('bekisting kolom');
  await h.keyboard.press('Tab');
  await h.keyboard.type('m3');
  await h.keyboard.press('Tab');
  await h.locator('#lembar button[data-aksi="cari"]').click();
  await h.locator('#untuk', { hasText: 'bekisting kolom' }).waitFor();
  assert.equal(await h.locator('#tanya').inputValue(), 'bekisting kolom');
  await h.locator('#hasil .tambah').first().click();
  await h.locator('#lembar').waitFor();
  assert.equal(await sel(h, 1, 'uraian').inputValue(), 'bekisting kolom');
  assert.match(await h.locator('#lembar tr.item').innerText(), /AHSP per m2/);
  assert.equal(await h.evaluate(() => document.activeElement.dataset.k), 'volume');
  assert.deepEqual(galat, []);
  await tutup();
});

test('600 item: mengetik, menyimpan otomatis, harga, dan unduhan tetap lancar', async () => {
  const data = JSON.parse(await readFile(new URL('../../data/ahsp-cipta-karya.json', import.meta.url), 'utf8')).analisis.filter((a) => !a.ragu && a.baris.length);
  const p = { ...proyekBaru('2026-12-25'), nama: 'Besar' };
  for (let i = 0; i < 600; i += 1) {
    if (i % 40 === 0) p.rab.push(judulBaru(1000 + i, `Bagian ${i / 40 + 1}`));
    const a = data[(i * 4) % data.length];
    p.ahsp[a.kode] = salinAhsp(a);
    p.rab.push(itemBaru(i + 1, { uraian: `${a.nama} ${i}`.slice(0, 500), satuan: a.satuan, ahsp: a.kode, hitung: [1, 2, 3].map((n) => barisHitung({ jumlah: n, p: 2.5, l: 1.2 })) }));
  }
  for (const x of hargaPerlu(p)) p.harga[x.kunci] = { nama: x.nama, satuan: x.satuan, harga: 12500, sumber: 'Contoh', tanggal: '2026-12-01', wilayah: '' };
  const berkas = join(tmpdir(), 'besar.json');
  await writeFile(berkas, JSON.stringify(buatBerkas(p, new Date().toISOString())));
  const { h, galat, tutup } = await buka();
  await h.locator('#buka').setInputFiles(berkas);
  await h.locator('#lembar tr.item').nth(599).waitFor();
  await sel(h, 300, 'satuan').click();
  const ubah = await h.evaluate(async () => { const e = document.activeElement, m = performance.now(); e.value = 'uji'; e.dispatchEvent(new Event('change', { bubbles: true })); return performance.now() - m; });
  const ukuran = await h.evaluate(() => localStorage.getItem('estimasi:proyek').length);
  let m = performance.now();
  const { buku } = await unduh(h, '#unduh-xlsx');
  const waktuUnduh = performance.now() - m;
  assert.equal(XLSX.utils.sheet_to_json(buku.Sheets.RAB, { header: 1 }).length, 3 + 600 + 15 + 1);
  m = performance.now();
  await h.locator('#nav-harga').click();
  await h.locator('#isi-harga input').first().waitFor();
  const waktuHarga = performance.now() - m;
  console.log(`# 600 item: ubah satu sel ${ubah.toFixed(0)} ms, unduh ${waktuUnduh.toFixed(0)} ms, layar harga ${waktuHarga.toFixed(0)} ms, simpanan ${(ukuran / 1024).toFixed(0)} KB, ${hargaPerlu(p).length} harga`);
  assert.ok(ubah < 1000, `satu perubahan ${ubah} ms`);
  await h.locator('#nav-rab').click();
  await h.reload();
  assert.equal(await sel(h, 300, 'satuan').inputValue(), 'uji');
  assert.deepEqual(galat, []);
  await tutup();
});

test('HP: halaman RAB dan harga tidak melebar', async () => {
  const { h, galat, tutup } = await buka('#/rab', 360);
  const pas = () => h.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await h.locator('#rab-judul').click();
  await h.locator('#rab-item').click();
  assert.ok(await pas());
  await h.locator('#nav-cari').click();
  await h.locator('#hasil .tambah').first().click();
  assert.ok(await pas());
  await h.locator('#nav-harga').click();
  assert.ok(await pas());
  assert.deepEqual(galat, []);
  await tutup();
});

test('seret item dan judul: urutan, nomor, isi, urungkan, dan papan ketik', async () => {
  const p = { ...proyekBaru('2026-01-01'), rab: [judulBaru(1, 'Tanah'), itemBaru(2, { uraian: 'Galian', volume: 2, harga: 10 }), itemBaru(3, { uraian: 'Urugan', volume: 3, harga: 10 }), judulBaru(4, 'Beton'), ...Array.from({ length: 300 }, (_, i) => itemBaru(5 + i, { uraian: `Item ${i}`, volume: 1, harga: 1 }))] };
  const { h, galat, tutup } = await buka();
  await h.evaluate((s) => localStorage.setItem('estimasi:proyek', s), JSON.stringify({ isi: buatBerkas(p, '2026-01-01T00:00:00Z'), berubah: false, berkas: null }));
  await h.reload();
  await h.locator('#lembar tr.item').first().waitFor();
  const urutan = (n = 5) => h.locator('#lembar tr[data-baris]').evaluateAll((d, m) => d.slice(0, m).map((e) => e.dataset.baris).join(' '), n), pegangan = (id) => h.locator(`.pegangan[data-id="${id}"]`);
  const seret = async (id, ke, lepas = true) => {
    const a = await pegangan(id).boundingBox(), b = await h.locator(`tr[data-baris="${ke}"]`).boundingBox();
    await h.mouse.move(a.x + a.width - 14, a.y + 15);
    await h.mouse.down();
    await h.mouse.move(a.x + a.width - 14, a.y + 30);
    await h.mouse.move(a.x + 30, b.y + 4, { steps: 4 });
    await h.waitForTimeout(60);
    if (lepas) await h.mouse.up();
  };
  await seret(2, 5); // Galian ke judul Beton
  assert.equal(await urutan(), '1 3 4 2 5');
  assert.equal(await pegangan(3).innerText(), '1');
  assert.match(await h.locator('tr[data-baris="1"] .l-hasil').innerText(), /^30/);
  assert.equal(await sel(h, 2, 'volume').inputValue(), '2');
  await h.locator('#rab-pesan button').click();
  assert.equal(await urutan(), '1 2 3 4 5');
  await seret(2, 5, false);
  assert.equal(await h.locator('.sisip-atas').count(), 1);
  await h.keyboard.press('Escape');
  await h.mouse.up();
  assert.equal(await urutan(), '1 2 3 4 5', 'Escape membatalkan');
  await seret(4, 1); // judul Beton beserta 300 itemnya ke paling atas
  assert.equal(await urutan(3), '4 5 6');
  assert.equal(await pegangan(4).innerText(), 'A');
  await h.locator('#rab-urung').click();

  const a = await pegangan(2).boundingBox(), kotak = await h.locator('#lembar').boundingBox();
  await h.mouse.move(a.x + a.width - 14, a.y + 15);
  await h.mouse.down();
  await h.mouse.move(a.x + a.width - 14, Math.min(kotak.y + kotak.height, 900) - 5, { steps: 3 }); // tahan di tepi: lembar menggulung sampai akhir
  await h.waitForFunction(() => { const e = document.getElementById('lembar'); return e.scrollTop + e.clientHeight >= e.scrollHeight - 2; }, null, { timeout: 15000 });
  await h.waitForTimeout(60);
  await h.mouse.up();
  const letak = await h.locator('#lembar tr[data-baris]').evaluateAll((d) => d.findIndex((e) => e.dataset.baris === '2'));
  assert.ok(letak > 295, `dilepas di akhir lembar, bukan di baris ${letak}`);
  await h.locator('#rab-urung').click();

  await sel(h, 2, 'volume').fill('7');
  await h.keyboard.press('Alt+ArrowDown');
  await h.keyboard.press('Alt+ArrowDown');
  assert.equal(await urutan(), '1 3 4 2 5');
  assert.equal(await sel(h, 2, 'volume').inputValue(), '7');
  assert.deepEqual(await h.evaluate(() => [document.activeElement.dataset.id, document.activeElement.dataset.k]), ['2', 'volume']);
  await h.locator('#rab-kanan').click({ force: true });
  assert.match(await h.locator('#rab-pesan').innerText(), /Pilih baris judul dulu/);
  await sel(h, 4, 'uraian').click();
  await h.keyboard.press('Alt+Shift+ArrowRight');
  assert.equal(await pegangan(4).innerText(), 'I');
  assert.equal(await h.locator('#rab-kanan').getAttribute('aria-disabled'), 'true');
  await h.locator('#rab-kiri').click();
  assert.equal(await pegangan(4).innerText(), 'B');
  assert.deepEqual(galat, []);
  await tutup();
});
