/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Baris langkah: angka dari isi proyek, membuka yang belum selesai, dan tidak mengunci apa pun.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';
import { buatBerkas, proyekBaru } from '../../src/inti/proyek.js';
import { itemBaru, judulBaru } from '../../src/inti/rab.js';

let server, browser;
before(async () => {
  server = await jalankan(0);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
});
after(async () => { await browser?.close(); await server?.tutup(); });

test('langkah: hitungan hidup, menuju yang kosong, unduhan, dan ringkas', async () => {
  const konteks = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'id-ID', acceptDownloads: true }), h = await konteks.newPage(), galat = [];
  h.on('pageerror', (e) => galat.push(e.message));
  h.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  await h.goto(`http://localhost:${server.port}/estimate/app`);
  await h.locator('#isi').waitFor();
  assert.ok(await h.locator('#langkah').isHidden(), 'tidak di layar pencarian');
  const p = { ...proyekBaru('2026-01-01'), rab: [judulBaru(1, 'Tanah'), itemBaru(2, { uraian: 'Galian tanah', satuan: 'm3' }), itemBaru(3, { uraian: 'Uji lab', satuan: 'ls', volume: 1, sendiri: true })] };
  await h.evaluate((s) => localStorage.setItem('estimasi:proyek', s), JSON.stringify({ isi: buatBerkas(p, '2026-01-01T00:00:00Z'), berubah: false, berkas: null }));
  await h.goto(`http://localhost:${server.port}/estimate/app#/harga`);
  await h.reload();
  const l = (k) => h.locator(`#langkah [data-langkah="${k}"]`), kini = () => h.evaluate(() => [document.activeElement.dataset.id, document.activeElement.dataset.k]);
  await l('ahsp').waitFor();
  assert.match(await l('ahsp').innerText(), /1 belum/);
  assert.equal(await l('ahsp').getAttribute('aria-current'), 'step');
  await l('volume').click();
  await h.locator('#lembar tr.item').first().waitFor();
  assert.deepEqual(await kini(), ['2', 'volume']);
  await h.keyboard.type('4');
  await l('harga').click(); // isian tersimpan dulu, lalu ke item harga sendiri yang kosong
  await h.waitForFunction(() => document.activeElement.dataset.k === 'harga');
  assert.deepEqual(await kini(), ['3', 'harga']);
  assert.match(await l('volume').innerText(), /✓/);
  await h.keyboard.type('1000');
  await l('ahsp').click();
  await h.locator('#hal-cocok').waitFor();
  assert.ok(await h.locator('#langkah').isVisible());
  await h.locator('#cocok-mode').click();
  await h.locator('#daftar-cocok button[data-utama]').first().click();
  await h.locator('#langkah [data-langkah="harga"][aria-current="step"]').waitFor();
  await l('harga').click();
  await h.waitForFunction(() => document.activeElement.dataset.k === 'dasar');
  for (let n = await h.locator('#isi-harga input[data-k="dasar"]').count(); n > 0; n -= 1) { await h.keyboard.type('1000'); await h.keyboard.press('Enter'); }
  await h.keyboard.press('Tab');
  assert.match(await l('unduh').innerText(), /siap/);
  await l('unduh').click();
  await h.waitForFunction(() => document.activeElement.id === 'unduh-xlsx');
  await Promise.all([h.waitForEvent('download'), h.keyboard.press('Enter')]);
  await h.locator('#langkah p', { hasText: 'Semua terisi' }).waitFor();
  await h.reload();
  await l('lipat').waitFor(); // data dimuat dulu
  assert.match(await h.locator('#langkah').innerText(), /Semua terisi/);
  await h.locator('#rab-item').click();
  assert.match(await l('ahsp').innerText(), /1 belum/, 'berubah lagi: langkahnya kembali');
  await l('lipat').click();
  assert.match(await h.locator('#langkah').innerText(), /1 dari 5 langkah selesai/);
  await h.reload();
  await l('lipat').waitFor(); // data dimuat dulu
  assert.match(await h.locator('#langkah').innerText(), /1 dari 5/);
  await l('lipat').click();
  await h.setViewportSize({ width: 360, height: 800 });
  assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('langkah').scrollWidth <= document.getElementById('langkah').clientWidth));
  if (process.env.POTRET) { await h.screenshot({ path: `${process.env.POTRET}/hp.png` }); await h.setViewportSize({ width: 1280, height: 560 }); await h.screenshot({ path: `${process.env.POTRET}/lebar.png` }); }
  assert.deepEqual(galat, []);
  await konteks.close();
});
