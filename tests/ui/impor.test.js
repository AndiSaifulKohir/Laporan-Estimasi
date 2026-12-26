/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Alur utama: impor daftar kontraktor, pastikan AHSP setiap item, lalu lanjut ke harga. Daftarnya karangan.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';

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
async function berkas(nama, ...lembar) {
  const buku = XLSX.utils.book_new(), di = join(tmpdir(), nama);
  for (const [n, isi] of lembar) XLSX.utils.book_append_sheet(buku, XLSX.utils.aoa_to_sheet(isi), n);
  await writeFile(di, XLSX.write(buku, { type: 'buffer', bookType: 'xlsx' }));
  return di;
}
const KEPALA = ['No', 'Uraian Pekerjaan', 'Satuan', 'Volume'], kartu = (h, nama) => h.locator('#daftar-cocok li').filter({ has: h.locator('strong', { hasText: new RegExp(`^${nama}$`) }) });
/** Layar pencocokan mulai dari tanya jawab; tes ini memakai daftarnya. */
async function keDaftar(h) { await h.locator('.kartu-tanya').waitFor(); await h.locator('#cocok-mode').click(); await h.locator('#daftar-cocok li').first().waitFor(); }
const teks = (h, id) => h.locator(id).innerText();

test('jawaban bekisting kolom tidak terpasang dan tidak diusulkan untuk balok', async () => {
  const { h, galat, tutup } = await buka();
  const di = await berkas('daftar-unsur.xlsx', ['RAB', [KEPALA, ['A', 'PEKERJAAN STRUKTUR'], ['I', 'Kolom K1'], [1, 'Bekisting 2x pakai', 'm2', 10], ['II', 'Kolom K2'], [2, 'Bekisting 2x pakai', 'm2', 20], ['III', 'Balok B1'], [3, 'Bekisting 2x pakai', 'm2', 30]]]);
  await h.locator('#rab-impor').click();
  await h.locator('#impor-berkas').setInputFiles(di);
  await h.locator('#impor-masuk').click();
  await h.locator('.kartu-tanya').waitFor();
  assert.match(await teks(h, '.kartu-tanya'), /Kolom K1; .*Kolom K2[^]*2 baris yang sama/);
  await h.locator('[data-kode="2.2.1.3.3"]').click();
  await h.locator('.kartu-tanya').getByText('Balok B1').waitFor();
  assert.match(await teks(h, '#cocok-kemajuan'), /2 dari 3/);
  assert.equal(await h.locator('[data-kode="2.2.1.3.3"]').count(), 0);
  assert.equal(await h.locator('[data-kode="2.2.1.3.4"]').count(), 1);
  assert.deepEqual(galat, []);
  await tutup();
});

test('item yang membawa harga dari daftarnya tidak dipasangi AHSP otomatis', async () => {
  const { h, galat, tutup } = await buka();
  const di = await berkas('daftar-berharga.xlsx', ['RAB', [[...KEPALA, 'Harga Satuan'], ['A', 'PEKERJAAN DINDING'], [1, 'Acian dinding', 'm2', 40, 50000], [2, 'Acian dinding', 'm2', 10]]]);
  await h.locator('#rab-impor').click();
  await h.locator('#impor-berkas').setInputFiles(di);
  await h.locator('#impor-jumlah').waitFor();
  await h.locator('[data-kolom=harga]').selectOption('4');
  await h.locator('#impor-masuk').click();
  await keDaftar(h);
  assert.match(await teks(h, '#cocok-kemajuan'), /1 dari 2/, 'yang tanpa harga saja');
  assert.match(await kartu(h, 'Acian dinding').innerText(), /Sesuai/);
  await h.locator('#cocok-ke-rab').click();
  await h.locator('#lembar').waitFor();
  assert.match(await teks(h, '#rekap'), /2\.000\.000/);
  assert.deepEqual(galat, []);
  await tutup();
});

test('impor .xlsx, pastikan AHSP, harga sendiri, cari lain, dan urungkan', async () => {
  const { h, galat, tutup } = await buka();
  const di = await berkas('daftar-contoh.xlsx', ['Sampul', [['Rumah contoh']]], ['RAB', [['DAFTAR'], KEPALA, ['A', 'PEKERJAAN DINDING'], [1, 'Acian dinding', 'm2', 40], [2, 'Acian dinding', 'm2', 2.5], [3, 'Galian tanah', 'm3', 12], [4, 'Acian dinding', 'm3', 1], [5, 'Taman hias zen', 'ls', 1], ['', 'Jumlah', '', '']]]);
  await h.locator('#rab-impor').click();
  await h.locator('#impor-berkas').setInputFiles(di);
  await h.locator('#impor-jumlah').waitFor();
  assert.match(await teks(h, '#impor-jumlah'), /5 item dan 1 judul/);
  assert.match(await teks(h, '#impor-sheet'), /RAB \(5 item\)/);
  assert.match(await teks(h, '#dialog-impor summary'), /1 baris tidak dimasukkan/);
  await h.locator('#impor-masuk').click();
  await keDaftar(h);

  assert.match(await teks(h, '#cocok-kemajuan'), /2 dari 5/, 'hanya yang sesuai yang dipasang otomatis');
  assert.equal(await h.locator('#daftar-cocok li').count(), 3, 'dua baris yang sama digabung');
  assert.match(await kartu(h, 'Taman hias zen').innerText(), /Tidak ditemukan/);
  assert.match(await kartu(h, 'Galian tanah').innerText(), /Perlu dipastikan/);
  assert.match(await h.locator('#daftar-cocok li').filter({ hasText: 'per m3, AHSP per m2' }).innerText(), /Satuan berbeda/);
  await h.locator('#cocok-otomatis summary').click();
  await h.locator('#oto-batal').click();
  assert.match(await teks(h, '#cocok-kemajuan'), /0 dari 5/);
  assert.ok(await h.locator('#cocok-otomatis').isHidden());
  await h.locator('#cocok-pakai-semua').click();
  assert.match(await teks(h, '#cocok-kemajuan'), /2 dari 5/);

  const pilih = kartu(h, 'Galian tanah').locator('select'), kedua = await pilih.locator('option').nth(1).getAttribute('value');
  await pilih.selectOption(kedua);
  await kartu(h, 'Galian tanah').getByRole('button', { name: /^Pakai/ }).click();
  assert.match(await teks(h, '#cocok-pesan'), new RegExp(kedua.replaceAll('.', '\\.')));
  await h.locator('#cocok-urung').click();
  assert.match(await teks(h, '#cocok-kemajuan'), /2 dari 5/);
  await kartu(h, 'Galian tanah').getByRole('button', { name: /^Cari lain/ }).click();
  await h.locator('#untuk').getByText('Galian tanah').waitFor();
  await h.locator('#tanya').fill('1.2.1.1.1');
  await h.locator('.tambah[data-kode="1.2.1.1.1"]').click();
  await h.locator('#hal-cocok').waitFor();
  assert.match(await teks(h, '#cocok-kemajuan'), /3 dari 5/);
  await kartu(h, 'Taman hias zen').getByRole('button', { name: /^Harga sendiri/ }).click();
  await h.locator('#daftar-cocok').getByRole('button', { name: /^Harga sendiri/ }).click();
  assert.match(await teks(h, '#cocok-selesai'), /Semua item sudah diputuskan/);

  await h.reload();
  await h.locator('#cocok-ke-rab').click();
  await h.locator('#lembar').waitFor();
  assert.match(await teks(h, '#rekap'), /2 item memakai harga sendiri/);
  assert.equal(await h.locator('#ke-cocokkan').count(), 0);
  assert.deepEqual(await h.locator('#lembar a[data-k="ahsp"]').allInnerTexts(), ['3.7.8', '3.7.8', '1.2.1.1.1']);
  await h.locator('#nav-harga').click();
  await h.locator('#isi-harga input').first().waitFor();
  assert.deepEqual(galat, []);
  await tutup();
});

test('tempel daftar, ganti kolom, berkas yang ditolak, dan templat', async () => {
  const { h, galat, tutup } = await buka('');
  await h.locator('#cari-impor').click();
  const [u] = await Promise.all([h.waitForEvent('download'), h.locator('#templat').click()]), templat = join(tmpdir(), 'templat.xlsx');
  await u.saveAs(templat);
  assert.deepEqual(XLSX.utils.sheet_to_json(XLSX.read(await readFile(templat)).Sheets['Daftar Item'], { header: 1 })[0], KEPALA);
  await h.locator('#impor-berkas').setInputFiles(templat);
  await h.locator('#impor-jumlah').waitFor();
  assert.ok(await h.locator('#impor-masuk').isDisabled(), 'templat kosong tidak menghasilkan item');
  await h.getByRole('button', { name: 'Pilih daftar lain' }).click();
  const lama = join(tmpdir(), 'lama.xls');
  await writeFile(lama, Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0));
  await h.locator('#impor-berkas').setInputFiles(lama);
  await h.locator('#dialog-impor').getByText(/simpan sebagai .xlsx/).waitFor();
  await h.locator('#dialog-impor textarea').fill('Uraian\tSatuan\tVolume\tKontrak\nAcian dinding\tm2\t10,5\t20\n');
  await h.locator('#impor-lanjut').click();
  await h.locator('[data-kolom="volume"]').selectOption('3');
  await h.locator('#impor-masuk').click();
  await h.locator('#cocok-otomatis').waitFor();
  assert.match(await teks(h, '#cocok-selesai'), /Semua item sudah diputuskan/);
  await h.locator('#cocok-urung').click();
  assert.match(await teks(h, '.kartu-tanya'), /20 m2/, 'pemasangan otomatis diurungkan lebih dulu, itemnya tetap ada');
  await h.locator('#cocok-urung').click();
  await h.locator('#cocok-ke-rab').click();
  await h.locator('#rab-kosong').waitFor();
  assert.deepEqual(galat, []);
  await tutup();
});

test('600 item: usulan dan setiap keputusan tetap cepat', async (uji) => {
  const { h, galat, tutup } = await buka();
  const jenis = [['Galian tanah pondasi', 'm3'], ['Plesteran dinding 1:4', 'm2'], ['Kolom beton 30/30 K-250', 'm3'], ['Lantai keramik 40x40', 'm2'], ['Bekisting balok', 'm2'], ['Cat plafon', 'm2']];
  const di = await berkas('besar.xlsx', ['RAB', [KEPALA, ...Array.from({ length: 600 }, (_, i) => [i + 1, `${jenis[i % 6][0]} blok ${i}`, jenis[i % 6][1], i + 1])]]);
  await h.locator('#rab-impor').click();
  await h.locator('#impor-berkas').setInputFiles(di);
  await h.locator('#impor-masuk').click();
  let t0 = Date.now();
  await keDaftar(h);
  const buka1 = Date.now() - t0;
  t0 = Date.now();
  await h.locator('#daftar-cocok').getByRole('button', { name: /^Harga sendiri/ }).first().click();
  await h.locator('#cocok-kemajuan').getByText('1 dari 600').waitFor();
  uji.diagnostic(`usulan 600 item ${buka1} ms, satu keputusan ${Date.now() - t0} ms`);
  assert.ok(buka1 < 5000 && Date.now() - t0 < 1500);
  assert.equal(await h.locator('#daftar-cocok li').count(), 50);
  assert.deepEqual(galat, []);
  await tutup();
});

test('HP: layar impor dan pencocokan tidak melebar', async () => {
  const { h, tutup } = await buka('#/rab', 390), lebar = () => h.evaluate(() => document.documentElement.scrollWidth);
  await h.locator('#rab-impor').click();
  await h.locator('#dialog-impor textarea').fill('Uraian\tSatuan\tVolume\nAcian dinding\tm2\t10\nGalian tanah\tm3\t4\n');
  await h.locator('#impor-lanjut').click();
  assert.ok(await lebar() <= 390);
  await h.locator('#impor-masuk').click();
  await keDaftar(h);
  assert.ok(await lebar() <= 390);
  await tutup();
});
