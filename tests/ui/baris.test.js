/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Mengolah baris RAB seperti lembar kerja: pilih, sisip, salin, potong, tempel, ubah sekaligus; selalu bisa diurungkan dan tersimpan.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';
import { buatBerkas, proyekBaru } from '../../src/inti/proyek.js';
import { barisHitung, itemBaru, judulBaru } from '../../src/inti/rab.js';

let server, browser;
before(async () => {
  server = await jalankan(0);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
});
after(async () => { await browser?.close(); await server?.tutup(); });

const analisis = { kode: '1.1', nama: 'Galian', satuan: 'm3', hal: 1, pdf: 1, baris: [['T', 'Pekerja', '', 'OH', 0.5, '0,5', 0, '']] };
const contoh = () => ({ ...proyekBaru('2026-01-01'), ahsp: { 1.1: analisis }, rab: [
  judulBaru(1, 'Tanah'), itemBaru(2, { uraian: 'Galian', satuan: 'm3', volume: 10, ahsp: '1.1' }), itemBaru(3, { uraian: 'Urugan', satuan: 'm3', harga: 1000, sendiri: true, hitung: [barisHitung({ dari: 2, jumlah: 0.5 })] }), itemBaru(4, { uraian: 'Pasir', satuan: 'm3', volume: 4, harga: 20 }),
  judulBaru(5, 'Beton'), itemBaru(6, { uraian: 'Kolom', satuan: 'm3', volume: 1, harga: 500 }),
] });
async function buka(p, konteks) {
  konteks ??= await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'id-ID', permissions: ['clipboard-read', 'clipboard-write'] });
  const h = await konteks.newPage(), galat = [];
  h.on('pageerror', (e) => galat.push(e.message));
  h.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  await h.goto(`http://localhost:${server.port}/estimate/app#/rab`);
  await h.locator('#isi').waitFor();
  if (p) {
    await h.evaluate((s) => localStorage.setItem('estimasi:proyek', s), JSON.stringify({ isi: buatBerkas(p, '2026-01-01T00:00:00Z'), berubah: false, berkas: null }));
    await h.reload();
    await h.locator('#lembar tr[data-baris]').first().waitFor();
  }
  return {
    h, galat, konteks,
    no: (id) => h.locator(`.pegangan[data-id="${id}"]`), centang: (id) => h.locator(`.centang-baris[data-id="${id}"]`), sel: (id, k) => h.locator(`#lembar [data-id="${id}"][data-k="${k}"]`),
    nama: () => h.locator('#lembar [data-k="uraian"]').evaluateAll((d) => d.map((e) => e.value).join(' ')),
    dipilih: () => h.locator('#lembar tr.dipilih').evaluateAll((d) => d.map((e) => e.dataset.baris).join(' ')),
    menu: (k) => h.locator(`#menu-baris [data-menu="${k}"]`), pesan: () => h.locator('#rab-pesan').innerText(),
    simpanan: () => h.evaluate(() => JSON.parse(localStorage.getItem('estimasi:proyek')).isi.rab),
  };
}
const AWAL = 'Tanah Galian Urugan Pasir Beton Kolom';

test('memilih baris: klik, Shift, Ctrl, centang, judul beserta isinya, papan ketik', async () => {
  const x = await buka(contoh());
  await x.no(2).click();
  assert.equal(await x.dipilih(), '2');
  await x.no(4).click({ modifiers: ['Shift'] });
  assert.equal(await x.dipilih(), '2 3 4');
  await x.no(3).click({ modifiers: ['Control'] });
  assert.equal(await x.dipilih(), '2 4');
  await x.centang(5).click();
  assert.equal(await x.dipilih(), '2 4 5 6', 'centang judul memilih isinya');
  assert.match(await x.h.locator('#bilah-pilih').innerText(), /4 baris terpilih/);
  assert.equal(await x.h.locator('.centang-semua').evaluate((e) => e.indeterminate), true);
  await x.sel(3, 'uraian').click();
  assert.equal(await x.dipilih(), '2 4 5 6', 'mengetik di sel lain tidak menghilangkan pilihan');
  await x.no(1).click();
  await x.h.keyboard.press('Escape');
  assert.equal(await x.dipilih(), '');
  assert.ok(await x.h.locator('#bilah-pilih').isHidden());
  await x.sel(2, 'uraian').click();
  await x.h.keyboard.press('Escape'); // dari sel ke barisnya
  await x.h.keyboard.press('Shift+ArrowDown');
  assert.equal(await x.dipilih(), '2 3');
  await x.h.keyboard.press('Control+a');
  assert.equal(await x.dipilih(), '1 2 3 4 5 6');
  assert.deepEqual(x.galat, []);
  await x.konteks.close();
});

test('menu klik kanan: sisipkan item dan judul di baris mana pun, hapus', async () => {
  const x = await buka(contoh());
  await x.sel(3, 'uraian').click({ button: 'right' });
  await x.menu('atas-item').click();
  await x.h.keyboard.type('Pancang');
  await x.h.keyboard.press('Tab');
  assert.equal(await x.nama(), 'Tanah Galian Pancang Urugan Pasir Beton Kolom');
  await x.no(4).click({ button: 'right' });
  await x.menu('atas-judul').click();
  await x.h.keyboard.type('Lapisan');
  await x.sel(6, 'uraian').click();
  assert.equal(await x.nama(), 'Tanah Galian Pancang Urugan Lapisan Pasir Beton Kolom');
  assert.equal(await x.no(4).innerText(), '1', 'nomor mulai lagi di judul baru');
  await x.h.keyboard.press('Alt+Shift+ArrowDown');
  await x.h.keyboard.type('Balok');
  await x.no(5).click();
  assert.equal(await x.nama(), 'Tanah Galian Pancang Urugan Lapisan Pasir Beton Kolom Balok');
  await x.h.keyboard.press('Delete'); // Beton beserta isinya
  await x.h.locator('#dialog-pastikan .utama').click();
  assert.equal(await x.nama(), 'Tanah Galian Pancang Urugan Lapisan Pasir');
  while (await x.h.locator('#rab-urung').isEnabled()) await x.h.locator('#rab-urung').click();
  assert.equal(await x.nama(), AWAL);
  await x.sel(2, 'uraian').click({ button: 'right' });
  await x.h.keyboard.press('Escape');
  assert.ok(await x.h.locator('#menu-baris').isHidden());
  assert.deepEqual(x.galat, []);
  await x.konteks.close();
});

test('salin, potong, tempel, gandakan: isi lengkap, urungkan, dan tersimpan', async () => {
  const x = await buka(contoh());
  await x.no(2).click();
  await x.no(3).click({ modifiers: ['Shift'] });
  await x.h.keyboard.press('Control+c');
  assert.match(await x.pesan(), /2 baris disalin/);
  await x.no(6).click();
  await x.h.keyboard.press('Control+v');
  assert.equal(await x.nama(), `${AWAL} Galian Urugan`);
  let r = await x.simpanan();
  assert.deepEqual([r[6].ahsp, r[6].volume, r[7].hitung[0].dari, r[7].harga], ['1.1', 10, r[6].id, 1000]);
  await x.h.reload();
  await x.h.locator('#lembar tr[data-baris]').first().waitFor();
  assert.equal(await x.nama(), `${AWAL} Galian Urugan`);
  await x.sel(r[6].id, 'volume').fill('20'); // salinan berdiri sendiri
  await x.h.keyboard.press('Enter');
  assert.deepEqual([await x.sel(r[7].id, 'volume').inputValue(), await x.sel(3, 'volume').inputValue()], ['10', '5']);

  await x.no(5).click();
  await x.h.keyboard.press('Control+x');
  assert.equal(await x.h.locator('tr.dipotong').count(), 4);
  assert.equal((await x.simpanan()).length, 8, 'belum ada yang hilang sebelum ditempel');
  await x.no(1).click({ button: 'right' });
  await x.menu('tempel').click();
  await x.h.locator('tr.dipotong').first().waitFor({ state: 'detached' });
  assert.equal(await x.nama(), `${AWAL} Galian Urugan`, 'judul tidak mengambil isi judul lain');
  await x.no(3).click();
  await x.h.keyboard.press('Control+x');
  await x.no(6).click();
  await x.h.keyboard.press('Control+v');
  assert.equal(await x.nama(), 'Tanah Galian Pasir Beton Kolom Urugan Galian Urugan');
  assert.equal(await x.sel(3, 'volume').inputValue(), '5', 'acuannya tetap hidup');
  await x.h.keyboard.press('Control+z');
  assert.equal(await x.nama(), `${AWAL} Galian Urugan`);
  await x.no(4).click();
  await x.h.keyboard.press('Control+d');
  assert.equal(await x.nama(), 'Tanah Galian Urugan Pasir Pasir Beton Kolom Galian Urugan');
  assert.deepEqual(x.galat, []);

  // Proyek lain di tab lain: AHSP dan volume ikut, acuan menjadi angka.
  await x.no(3).click();
  await x.h.keyboard.press('Control+c');
  const lain = await browser.newContext({ locale: 'id-ID' }), y = await buka({ ...proyekBaru('2026-01-01'), rab: [itemBaru(2, { uraian: 'Galian', volume: 99 })] }, lain);
  const isi = await x.h.evaluate(async () => { const d = new DataTransfer(), e = new ClipboardEvent('copy', { clipboardData: d, bubbles: true, cancelable: true }); document.activeElement.dispatchEvent(e); return [d.getData('text/plain'), d.getData('application/x-laporan-estimasi')]; });
  await y.no(2).click();
  await y.h.evaluate(([t, a]) => { const d = new DataTransfer(); d.setData('text/plain', t); d.setData('application/x-laporan-estimasi', a); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, isi);
  assert.equal(await y.nama(), 'Galian Urugan');
  r = await y.simpanan();
  assert.deepEqual([r[1].hitung[0].dari, r[1].hitung[0].p, r[1].hitung[0].jumlah], [null, 10, 0.5]);
  assert.deepEqual(y.galat, []);
  await lain.close();
  await x.konteks.close();
});

test('ke dan dari Excel lewat papan klip', async () => {
  const x = await buka(contoh());
  await x.no(1).click();
  await x.h.keyboard.press('Control+c');
  const teks = await x.h.evaluate(() => navigator.clipboard.readText());
  assert.deepEqual(teks.split(/\r?\n/).map((b) => b.split('\t').slice(0, 4)), [['A', 'Tanah', '', ''], ['1', 'Galian', 'm3', '10'], ['2', 'Urugan', 'm3', '5'], ['3', 'Pasir', 'm3', '4']]);
  await x.h.evaluate(() => navigator.clipboard.writeText('1\tBalok\tm3\t2,5\n2\tPelat\tm3\t3\n'));
  await x.no(6).click();
  await x.h.keyboard.press('Control+v');
  assert.equal(await x.nama(), `${AWAL} Balok Pelat`);
  assert.match(await x.pesan(), /AHSP-nya belum dipilih/);
  await x.sel(4, 'uraian').click();
  await x.h.keyboard.press('End');
  await x.h.evaluate(() => navigator.clipboard.writeText(' urug'));
  await x.h.keyboard.press('Control+v'); // satu teks tetap masuk ke sel
  await x.h.keyboard.press('Tab');
  assert.equal(await x.sel(4, 'uraian').inputValue(), 'Pasir urug');
  assert.deepEqual(x.galat, []);
  await x.konteks.close();
});

test('ubah sekaligus: satuan, volume, AHSP, pindah judul, hapus; satu kali urungkan', async () => {
  const x = await buka(contoh()), massal = (k) => x.h.locator(`#bilah-pilih [data-massal="${k}"]`), lama = await x.simpanan();
  const urung = async () => { await x.h.locator('#rab-urung').click(); assert.deepEqual(await x.simpanan(), lama); };
  await x.centang(1).click();
  await x.h.locator('#massal-volume').fill('7');
  await massal('volume').click();
  assert.match(await x.pesan(), /Volume 2 item terisi\. 1 item dilewati/);
  assert.deepEqual((await x.simpanan()).map((b) => b.volume ?? null), [null, 7, null, 7, null, 1]);
  await urung();
  await x.h.locator('#massal-satuan').fill('m2');
  await massal('satuan').click();
  assert.match(await x.h.locator('#dialog-pastikan').innerText(), /1 item memakai AHSP dengan satuan lain/);
  await x.h.locator('#dialog-pastikan .tombol:not(.utama)').click();
  assert.deepEqual(await x.simpanan(), lama);
  await massal('satuan').click();
  await x.h.locator('#dialog-pastikan .utama').click();
  await x.h.waitForFunction(() => /m2/.test(document.getElementById('rab-pesan').textContent));
  assert.deepEqual((await x.simpanan()).map((b) => b.satuan ?? ''), ['', 'm2', 'm2', 'm2', '', 'm3']);
  await urung();
  await massal('lepas').click();
  assert.equal((await x.simpanan())[1].ahsp, null);
  await urung();
  await x.centang(1).click(); // lepas semua, lalu dua item
  await x.centang(2).click();
  await x.centang(4).click();
  await x.h.locator('#massal-judul').selectOption('5');
  await massal('judul').click();
  assert.equal(await x.nama(), 'Tanah Urugan Beton Kolom Galian Pasir');
  await urung();
  await massal('gandakan').click();
  assert.equal(await x.nama(), 'Tanah Galian Galian Urugan Pasir Pasir Beton Kolom');
  await urung();
  await x.centang(2).click();
  await x.centang(4).click();
  await massal('hapus').click();
  assert.match(await x.h.locator('#dialog-pastikan').innerText(), /Hapus 2 baris\?[\s\S]*1 item lain/);
  await x.h.locator('#dialog-pastikan .utama').click();
  assert.equal(await x.nama(), 'Tanah Urugan Beton Kolom');
  await urung();
  assert.deepEqual(x.galat, []);
  await x.konteks.close();
});

test('seret satu baris terpilih memindahkan seluruh pilihan', async () => {
  const x = await buka(contoh());
  await x.no(2).click();
  await x.no(4).click({ modifiers: ['Control'] });
  const a = await x.no(4).boundingBox(), b = await x.h.locator('tr[data-baris="6"]').boundingBox();
  await x.h.mouse.move(a.x + a.width - 14, a.y + 15);
  await x.h.mouse.down();
  await x.h.mouse.move(a.x + a.width - 14, a.y + 30);
  await x.h.mouse.move(a.x + a.width - 14, b.y + b.height - 3, { steps: 4 });
  await x.h.waitForTimeout(60);
  await x.h.mouse.up();
  assert.equal(await x.nama(), 'Tanah Urugan Beton Kolom Galian Pasir');
  assert.equal(await x.dipilih(), '2 4', 'pilihan tetap sesudah diseret');
  assert.deepEqual(x.galat, []);
  await x.konteks.close();
});

test('1.400 baris: pilih, gandakan, dan ubah tetap lancar', async () => {
  const p = { ...proyekBaru('2026-01-01'), rab: Array.from({ length: 1400 }, (_, i) => (i % 50 ? itemBaru(i + 1, { uraian: `Item ${i}`, satuan: 'm3', volume: 1, harga: 10 }) : judulBaru(i + 1, `Judul ${i / 50}`))) };
  const x = await buka(p), waktu = async (fn) => { const m = performance.now(); await fn(); return Math.round(performance.now() - m); };
  const pilih = await waktu(() => x.h.locator('.centang-semua').click()), volume = await waktu(async () => { await x.h.locator('#massal-volume').fill('3'); await x.h.keyboard.press('Enter'); await x.h.waitForFunction(() => /1\.372/.test(document.getElementById('rab-pesan').textContent)); });
  await x.h.locator('#lembar').evaluate((e) => { e.scrollTop = 0; });
  await x.no(1).click();
  const ganda = await waktu(async () => { await x.h.keyboard.press('Control+d'); await x.h.waitForFunction(() => document.querySelectorAll('#lembar tr[data-baris]').length === 1450); });
  console.log(`# 1.400 baris: pilih semua ${pilih} ms, isi volume ${volume} ms, gandakan 50 baris ${ganda} ms`);
  assert.ok(Math.max(pilih, volume, ganda) < 6000);
  await x.h.reload();
  await x.h.locator('#lembar tr[data-baris]').first().waitFor();
  assert.equal(await x.h.locator('#lembar tr[data-baris]').count(), 1450);
  assert.deepEqual(x.galat, []);
  await x.konteks.close();
});

test('kolom No: centang dan titik seret hanya muncul saat diperlukan, tanpa menggeser nomor', async () => {
  const x = await buka(contoh()), bening = (l) => l.evaluate((e) => getComputedStyle(e).opacity), seret = (id) => x.no(id).evaluate((e) => getComputedStyle(e, '::after').opacity);
  const letak = () => x.no(2).evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().x; });
  await x.h.mouse.move(5, 5);
  assert.deepEqual([await bening(x.centang(2)), await seret(2), await bening(x.h.locator('.centang-semua'))], ['0', '0', '0']);
  const awal = await letak();
  await x.sel(2, 'uraian').hover();
  assert.deepEqual([await bening(x.centang(2)), await seret(2), await bening(x.centang(3))], ['1', '0.7', '0']);
  await x.h.mouse.move(5, 5);
  await x.no(3).focus();
  assert.equal(await bening(x.centang(3)), '1', 'fokus papan ketik juga memunculkannya');
  await x.centang(2).click();
  await x.h.mouse.move(5, 5);
  assert.deepEqual([await bening(x.centang(4)), await bening(x.h.locator('.centang-semua'))], ['1', '1'], 'semua centang tampil selama ada pilihan');
  assert.equal(await letak(), awal);
  assert.equal(await x.centang(1).evaluate((e) => e.indeterminate), true, 'judul yang isinya terpilih sebagian');
  assert.equal(await x.centang(5).evaluate((e) => e.indeterminate), false);
  assert.deepEqual(x.galat, []);
  await x.konteks.close();
  const y = await buka(contoh(), await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, locale: 'id-ID' }));
  assert.deepEqual([await bening(y.centang(2)), await y.no(2).evaluate((e) => getComputedStyle(e, '::after').opacity)], ['1', '0.7'], 'layar sentuh: selalu tampil');
  await y.centang(2).tap();
  assert.equal(await y.dipilih(), '2');
  await y.konteks.close();
});
