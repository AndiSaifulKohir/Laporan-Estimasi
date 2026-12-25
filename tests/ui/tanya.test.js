/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Daftar polos dari kontraktor: dikelompokkan, yang pasti dipasang otomatis, sisanya ditanyakan. Daftarnya karangan.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';

let server, browser;
before(async () => {
  server = await jalankan(0);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
});
after(async () => { await browser?.close(); await server?.tutup(); });
async function buka(lebar = 1280, locale = 'id-ID') {
  const konteks = await browser.newContext({ viewport: { width: lebar, height: 900 }, locale }), h = await konteks.newPage(), galat = [];
  h.on('pageerror', (e) => galat.push(e.message));
  h.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  await h.goto(`http://localhost:${server.port}/estimate/app#/rab`);
  await h.locator('#isi').waitFor();
  return { h, galat, tutup: () => konteks.close() };
}
async function tulis(h, isi) {
  await h.locator('#rab-impor').click();
  await h.locator('#dialog-impor textarea').fill(isi);
  await h.locator('#impor-lanjut').click();
  await h.locator('#impor-jumlah').waitFor();
}
const proyek = (h) => h.evaluate(() => new Promise((s) => { setTimeout(() => s(Object.values(localStorage).map((v) => { try { return JSON.parse(v); } catch { return null; } }).map((v) => v?.isi).find((v) => v?.rab)), 600); }));
const judul = (h) => h.locator('#tanya-item').innerText();

test('daftar polos: otomatis, dikelompokkan, ditanya, dan diurungkan', async () => {
  const { h, galat, tutup } = await buka();
  await tulis(h, 'Acian dinding 40 m2\nBeton 12,5 m3\nBeton sloof 3 m3\nBesi 1.250 kg\nBekisting kolom 40 m2\nTaman hias zen');
  assert.match(await h.locator('#impor-jumlah').innerText(), /6 item/);
  assert.ok(await h.locator('#impor-kelompok').isChecked());
  await h.locator('#impor-masuk').click();
  await h.locator('.kartu-tanya').waitFor();
  assert.match(await h.locator('#cocok-kemajuan').innerText(), /1 dari 6/);
  assert.match(await h.locator('#cocok-otomatis summary').innerText(), /1 item dicocokkan otomatis/);

  assert.equal(await judul(h), 'Beton');
  assert.match(await h.locator('.kartu-tanya h3').innerText(), /Mutu betonnya/);
  assert.ok(await h.locator('#tanya-serupa').isChecked(), 'mutu biasanya sama untuk seluruh proyek');
  for (let i = 0; i < 5 && /mutu|cara|volume/i.test(await h.locator('.kartu-tanya h3').innerText()); i += 1) await h.locator('.jawaban button').first().click();
  assert.match(await h.locator('#cocok-pesan').innerText(), /2 item selesai dari jawaban ini/);
  assert.match(await h.locator('#cocok-kemajuan').innerText(), /3 dari 6/);
  await h.locator('#cocok-urung').click();
  assert.match(await h.locator('#cocok-kemajuan').innerText(), /1 dari 6/, 'satu jawaban = satu langkah urungkan');
  assert.match(await h.locator('.kartu-tanya h3').innerText(), /Mutu betonnya/, 'sesudah diurungkan ditanya dari awal');

  await h.locator('[data-aksi="lewati"]').click();
  assert.notEqual(await judul(h), 'Beton');
  await h.locator('#cocok-otomatis summary').click();
  await h.locator('#cocok-otomatis li button').click();
  assert.equal(await judul(h), 'Acian dinding', 'yang diubah langsung ditanyakan');
  await h.locator('.jawaban button').first().click();
  assert.ok(await h.locator('#cocok-otomatis').isHidden(), 'pilihan pengguna bukan lagi otomatis');

  const p = await proyek(h), nama = p.rab.filter((b) => b.jenis === 'judul').map((b) => b.uraian);
  assert.deepEqual(nama, ['Pekerjaan struktur', 'Pekerjaan dinding dan plesteran', 'Pekerjaan lain-lain']);
  assert.equal(p.rab.filter((b) => b.otomatis).length, 0);
  assert.deepEqual(galat, []);
  await tutup();
});

test('daftar .csv dan .txt, judul dipertahankan, dan tanda otomatis di RAB', async () => {
  const { h, galat, tutup } = await buka();
  await h.locator('#rab-impor').click();
  await h.locator('#impor-berkas').setInputFiles({ name: 'daftar.csv', mimeType: 'text/csv', buffer: Buffer.from('Uraian;Satuan;Volume\r\n"Acian; dinding";m2;12,5\r\nGalian tanah;m3;3') });
  await h.locator('#impor-jumlah').waitFor();
  assert.match(await h.locator('#dialog-impor table').innerText(), /Acian; dinding\s+m2\s+12,5/);
  await h.keyboard.press('Escape');
  await h.locator('#rab-impor').click();
  await h.locator('#impor-berkas').setInputFiles({ name: 'daftar.txt', mimeType: 'text/plain', buffer: Buffer.from('Lantai dua:\n- Acian dinding 40 m2\n- Beton 2 m3\n') });
  await h.locator('#impor-jumlah').waitFor();
  assert.ok(!(await h.locator('#impor-kelompok').isChecked()), 'judul pengguna tidak diganti kecuali diminta');
  await h.locator('#impor-masuk').click();
  await h.locator('.kartu-tanya').waitFor();
  await h.locator('#cocok-ke-rab').click();
  assert.match(await h.locator('#lembar .l-ahsp small').first().innerText(), /otomatis/);
  assert.equal(await h.locator('#lembar .judul [data-k="uraian"]').first().inputValue(), 'Lantai dua');
  await h.locator('#lembar [data-aksi="lepas"]').click();
  assert.equal((await proyek(h)).rab.filter((b) => b.otomatis).length, 0);
  assert.deepEqual(galat, []);
  await tutup();
});

test('600 item polos dan layar HP', async () => {
  const { h, galat, tutup } = await buka(390, 'en-US');
  await tulis(h, Array.from({ length: 600 }, (_, i) => `${['Beton', 'Besi', 'Bekisting', 'Acian dinding', 'Cat tembok', 'Keramik lantai'][i % 6]} blok ${i} ${i + 1} ${['m3', 'kg', 'm2', 'm2', 'm2', 'm2'][i % 6]}`).join('\n'));
  let mulai = Date.now();
  await h.locator('#impor-masuk').click();
  await h.locator('.kartu-tanya').waitFor();
  assert.ok(Date.now() - mulai < 15000, `impor ${Date.now() - mulai} ms`);
  mulai = Date.now();
  await h.locator('.jawaban button').first().click();
  await h.locator('#tanya-item').waitFor();
  assert.ok(Date.now() - mulai < 5000, `jawaban ${Date.now() - mulai} ms`);
  assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tidak melebar');
  assert.deepEqual(galat, []);
  await tutup();
});
