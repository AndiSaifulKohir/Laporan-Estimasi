/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Uji di browser sungguhan: npm run test:ui (memakai Microsoft Edge, UJI_BROWSER, atau CHROME_PATH).
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';

let server, browser;
before(async () => {
  server = await jalankan(0);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
});
after(async () => { await browser?.close(); await server?.tutup(); });

async function buka({ lebar = 1280, tinggi = 900, jalur = '', bahasa = 'id' } = {}) {
  const konteks = await browser.newContext({ viewport: { width: lebar, height: tinggi }, locale: bahasa === 'id' ? 'id-ID' : 'en-GB', timezoneId: bahasa === 'id' ? 'Asia/Makassar' : 'Europe/London', acceptDownloads: true });
  const h = await konteks.newPage(), galat = [];
  h.on('pageerror', (e) => galat.push(e.message));
  h.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  await h.goto(`http://localhost:${server.port}/estimate/app${jalur}`);
  await h.locator('#isi').waitFor();
  return { h, galat, tutup: () => konteks.close() };
}
const isiHarga = async (h, nama, nilai) => { const i = h.getByLabel(nama); await i.fill(nilai); await i.press('Tab'); };

test('cari, isi harga, hitung, dan tetap ada setelah dimuat ulang', async () => {
  const { h, galat, tutup } = await buka();
  await h.locator('#tanya').fill('bekisting kolom');
  assert.match(await h.locator('#hasil li').first().innerText(), /2\.2\.1\.3\.3/);
  await h.goto(`http://localhost:${server.port}/estimate/app#/ahsp/1.2.1.1.1`);
  assert.match(await h.locator('.asal').innerText(), /Lampiran VI hal\. 5271 \(PDF hal\. 178\)/);
  await h.locator('.sumber input').first().fill('Survei contoh');
  await isiHarga(h, /Harga satuan.*Pekerja, OH/, '100.000');
  assert.match(await h.locator('.jumlahan').innerText(), /1 harga kosong/);
  assert.equal(await h.locator('#total').innerText(), '–');
  await isiHarga(h, /Harga satuan.*Mandor, OH/, '200000');
  assert.equal(await h.locator('#total').innerText(), 'Rp 90.860');
  assert.match(await h.locator('.k-harga small').first().innerText(), /Survei contoh · .* · Sulawesi Selatan/);
  await h.reload();
  assert.equal(await h.locator('#total').innerText(), 'Rp 90.860');
  await isiHarga(h, /Harga satuan.*Pekerja, OH/, '1.5');
  assert.match(await h.locator('.k-harga small').first().innerText(), /Tulis angka/);
  assert.deepEqual(galat, []);
  await tutup();
});

test('simpan ke berkas, lanjutkan di perangkat lain, dan peringatan sebelum mengganti', async () => {
  const { h, galat, tutup } = await buka({ jalur: '#/ahsp/1.2.1.1.1' });
  await h.locator('#nama-proyek').fill('Rumah contoh');
  await isiHarga(h, /Pekerja, OH/, '100000');
  assert.match(await h.locator('#status-berkas').innerText(), /belum disimpan/);
  const [unduhan] = await Promise.all([h.waitForEvent('download'), h.locator('#simpan').click()]);
  assert.match(unduhan.suggestedFilename(), /^Rumah-contoh-\d{8}-\d{4}\.json$/);
  const folder = await mkdtemp(join(tmpdir(), 'estimasi-')), berkas = join(folder, unduhan.suggestedFilename());
  await unduhan.saveAs(berkas);
  assert.match(await h.locator('#status-berkas').innerText(), /Sama dengan berkas/);

  const lain = await buka({ jalur: '#/ahsp/1.2.1.1.1' });
  await lain.h.locator('#buka').setInputFiles(berkas);
  await lain.h.getByText('Proyek "Rumah contoh" dibuka').waitFor();
  assert.equal(await lain.h.locator('#nama-proyek').inputValue(), 'Rumah contoh');
  assert.equal(await lain.h.getByLabel(/Pekerja, OH/).inputValue(), '100.000');
  await lain.tutup();

  await isiHarga(h, /Pekerja, OH/, '120000');
  await h.locator('#buka').setInputFiles(berkas);
  await h.locator('#dialog-ganti[open]').waitFor();
  assert.match(await h.locator('#dialog-ganti').innerText(), /belum disimpan ke berkas/);
  await h.getByRole('button', { name: 'Jangan ganti' }).click();
  assert.equal(await h.getByLabel(/Pekerja, OH/).inputValue(), '120.000');
  await h.locator('#buka').setInputFiles(berkas);
  await h.getByRole('button', { name: 'Ganti dengan isi berkas' }).click();
  assert.equal(await h.getByLabel(/Pekerja, OH/).inputValue(), '100.000');

  const lama = join(folder, 'lama.json');
  await writeFile(lama, JSON.stringify({ ...JSON.parse(await readFile(berkas, 'utf8')), disimpan: '2020-01-01T00:00:00.000Z' }));
  await h.locator('#buka').setInputFiles(lama);
  await h.locator('#dialog-ganti').getByText(/lebih lama/).waitFor();
  await h.getByRole('button', { name: 'Jangan ganti' }).click();
  await writeFile(lama, '{"x":1}');
  await h.locator('#buka').setInputFiles(lama);
  await h.locator('#kabar').getByText(/bukan berkas proyek/).waitFor();
  assert.deepEqual(galat, []);
  await tutup();
});

test('harga dasar: hapus bisa dibatalkan', async () => {
  const { h, galat, tutup } = await buka({ jalur: '#/ahsp/1.2.1.1.1' });
  await isiHarga(h, /Pekerja, OH/, '100000');
  await h.locator('#nav-harga').click();
  const baris = h.locator('#isi-harga input');
  await baris.waitFor();
  assert.equal(await baris.count(), 1);
  await h.locator('#isi-harga .silang').click();
  assert.equal(await baris.count(), 0);
  await h.getByRole('button', { name: 'Batalkan' }).click();
  assert.equal(await baris.count(), 1);
  assert.deepEqual(galat, []);
  await tutup();
});

test('HP: tidak melebar, rincian menggantikan hasil, dan bisa kembali', async () => {
  const { h, galat, tutup } = await buka({ lebar: 360, tinggi: 740 });
  const pas = () => h.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(await pas());
  await h.locator('#tanya').fill('beton 20 MPa');
  await h.locator('#hasil a').first().click();
  await h.locator('.kembali').waitFor();
  assert.ok(await h.locator('.daftar-hasil').isHidden());
  assert.ok(await pas());
  await h.locator('.kembali').click();
  assert.equal(await h.locator('#tanya').inputValue(), 'beton 20 MPa');
  await h.locator('#nav-harga').click();
  assert.ok(await pas());
  assert.deepEqual(galat, []);
  await tutup();
});

test('analisis yang belum pasti tidak dihitung; bahasa Inggris dan tema gelap berjalan', async () => {
  const { h, galat, tutup } = await buka({ jalur: '#/ahsp/1.1.4.5', bahasa: 'en' });
  assert.match(await h.locator('#rincian').innerText(), /not calculated/);
  assert.equal(await h.locator('#total').count(), 0);
  await h.locator('#tema').click();
  assert.equal(await h.locator('html').getAttribute('data-theme'), 'dark');
  await h.getByRole('button', { name: 'ID', exact: true }).click();
  assert.match(await h.locator('#rincian').innerText(), /tidak dihitung otomatis/);
  assert.deepEqual(galat, []);
  await tutup();
});
test('bidang Sumber Daya Air: dimuat saat dipilih, diingat, bisa dibuka dari alamatnya, dan masuk RAB dengan lampirannya', async () => {
  const { h, galat, tutup } = await buka();
  await h.getByLabel('Bidang').selectOption('sda');
  await h.waitForFunction(() => document.querySelector('#hasil .kode')?.textContent.startsWith('A.'));
  await h.locator('#tanya').fill('bronjong');
  assert.ok((await h.locator('#hasil .kode').allTextContents()).every((k) => k.startsWith('A.')));
  await h.goto(`http://localhost:${server.port}/estimate/app#/ahsp/A.3.02.1b`);
  await h.locator('#nama-analisis', { hasText: 'Pembuangan material' }).waitFor();
  const isi = await h.locator('#rincian').innerText();
  for (const x of ['Lampiran IV hal. 497', 'Bersifat informatif', 'Cara mekanis › Irigasi dan rawa']) assert.ok(isi.includes(x), x);
  await h.locator('#ke-rab').click();
  await h.reload();
  await h.locator('#isi').waitFor();
  assert.equal(await h.getByLabel('Bidang').inputValue(), 'sda');
  await h.goto(`http://localhost:${server.port}/estimate/app#/rab`);
  assert.equal(await h.locator('td.l-sumber span').first().innerText(), 'SE 47/2026 Lamp. IV hal. 497');
  assert.deepEqual(galat, []);
  await tutup();
});
test('alamat analisis bidang lain memuat datanya sendiri', async () => {
  const { h, tutup } = await buka({ jalur: '#/ahsp/2.2.1.4.5' });
  await h.evaluate(() => { location.hash = '#/ahsp/A.1.02.4a.1.a'; });
  await h.locator('#nama-analisis', { hasText: 'Pasangan' }).waitFor();
  assert.equal(await h.getByLabel('Bidang').inputValue(), 'sda');
  await tutup();
});
test('bidang Bina Marga: dipilih, dicari menurut kode lampiran, dan harganya memakai jam kerja proyek', async () => {
  const { h, galat, tutup } = await buka();
  await h.getByLabel('Bidang').selectOption('bm');
  await h.waitForFunction(() => document.querySelector('#hasil .kode')?.textContent.startsWith('BM.'));
  assert.match((await h.locator('#bab option').allTextContents()).join('|'), /BM\.B Drainase.*BM\.J Pekerjaan pemeliharaan/);
  await h.locator('#tanya').fill('b.1');
  await h.locator('#hasil a[href="#/ahsp/BM.B.1"]').click();
  await h.locator('#rincian').getByText(/Lampiran V hal\./).first().waitFor();
  const isi = await h.locator('#rincian').innerText();
  for (const x of ['Lampiran V hal.', 'Bersifat informatif', 'Drainase', '0,2914']) assert.ok(isi.includes(x), x);
  if (process.env.POTRET) await h.screenshot({ path: `${process.env.POTRET}/bm.png` });
  await h.locator('#ke-rab').click();
  await h.goto(`http://localhost:${server.port}/estimate/app#/harga`);
  await h.locator('#harga-jam').fill('8');
  await h.locator('#harga-jam').press('Tab');
  await h.locator('#isi-harga .pakai').first().click();
  assert.match(await h.locator('#isi-harga').innerText(), /÷ 8 jam/);
  if (process.env.POTRET) { await h.setViewportSize({ width: 390, height: 844 }); await h.screenshot({ path: `${process.env.POTRET}/bm-hp.png` }); }
  assert.deepEqual(galat, []);
  await tutup();
});
