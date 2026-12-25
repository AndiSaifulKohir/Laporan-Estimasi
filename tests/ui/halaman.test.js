/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { jalankan } from '../../scripts/dev.js';
import { SUMBER_TERBUKA } from '../../src/tampilan/kepala.js';

let server, browser;
before(async () => {
  server = await jalankan(0);
  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
});
after(async () => { await browser?.close(); await server?.tutup(); });

test('halaman depan: bahasa, tema, HP, lalu ke aplikasi dan kembali', async () => {
  const konteks = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: 'id-ID' }), h = await konteks.newPage(), galat = [];
  h.on('pageerror', (e) => galat.push(e.message));
  h.on('console', (m) => { if (m.type() === 'error') galat.push(m.text()); });
  await h.goto(`http://localhost:${server.port}/`);
  assert.equal(new URL(h.url()).pathname, '/estimate/');
  assert.equal(await h.locator('h1').innerText(), 'RAB yang jelas asal harganya');
  assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tidak melebar');
  assert.equal(await h.locator('.kaki [data-sumber]').isVisible(), SUMBER_TERBUKA);
  await h.locator('.kaki a[href="#penting"]').click();
  assert.match(await h.locator('#penting').innerText(), /bukan produk Kementerian Pekerjaan Umum[\s\S]*Tanpa jaminan/);
  await h.locator('[data-bahasa="en"]').click();
  assert.match(await h.locator('#penting').innerText(), /not a product of the Ministry/);
  assert.match(await h.locator('h1').innerText(), /every price comes from/);
  await h.locator('#tema').click();
  assert.equal(await h.locator('html').getAttribute('data-theme'), 'dark');
  await h.locator('.pembuka .tombol.utama').click();
  await h.locator('#hal-rab').waitFor();
  assert.equal(await h.locator('html').getAttribute('data-theme'), 'dark');
  assert.match(await h.title(), /Cost plan/);
  assert.match(await h.locator('.kaki').innerText(), /AGPL-3\.0/);
  assert.equal(await h.locator('.kaki [data-sumber]').isVisible(), SUMBER_TERBUKA);
  await h.locator('.logo').click();
  await h.locator('.pembuka').waitFor();
  assert.deepEqual(galat, []);
  await konteks.close();
});

test('alamat lama /estimasi/ membuka proyek yang tersimpan', async () => {
  const konteks = await browser.newContext({ locale: 'id-ID' }), h = await konteks.newPage(), asal = `http://localhost:${server.port}`;
  await h.goto(`${asal}/estimate/app#/rab`);
  await h.locator('#nama-proyek').fill('Rumah lama');
  await h.locator('#nama-proyek').press('Tab');
  await h.goto('about:blank');
  await h.goto(`${asal}/estimasi/#/rab`);
  await h.locator('#hal-rab').waitFor();
  assert.equal(h.url(), `${asal}/estimate/app#/rab`);
  assert.equal(await h.locator('#nama-proyek').inputValue(), 'Rumah lama');
  await konteks.close();
});

test('aplikasi: peringatan di bawah tombol unduh menuju halaman depan', async () => {
  const konteks = await browser.newContext({ locale: 'id-ID' }), h = await konteks.newPage(), asal = `http://localhost:${server.port}/estimate`;
  await h.goto(`${asal}/app#/rab`);
  await h.locator('#hal-rab').waitFor();
  assert.equal(await h.locator('#penafian-rab').isVisible(), false);
  await h.locator('#rab-item').click();
  await h.locator('#penafian-rab a').click();
  await h.locator('#penting').waitFor();
  await konteks.close();
});

test('tombol masukan di halaman depan dan aplikasi: saluran, isi pesan, dan HP', async () => {
  const konteks = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: 'id-ID' }), h = await konteks.newPage();
  for (const [alamat, halaman] of [['/estimate/', '/estimate/'], ['/estimate/app#/rab', '/estimate/app#/rab']]) {
    await h.goto(`http://localhost:${server.port}${alamat}`);
    const y = (id) => h.locator(id).evaluate((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2); });
    assert.ok(Math.abs(await y('.logo') - await y('#tema')) < 6, 'kepala tetap satu baris');
    await h.locator('#masukan').click();
    const d = h.locator('#dialog-masukan');
    assert.deepEqual(await d.locator('[data-saluran]').evaluateAll((a) => a.map((x) => x.dataset.saluran)), ['email', 'whatsapp', ...(SUMBER_TERBUKA ? ['github'] : [])]);
    const surat = await d.locator('[data-saluran="email"]').getAttribute('href');
    assert.ok(surat.startsWith('mailto:hi@asaiko.work?'));
    assert.ok(decodeURIComponent(surat).includes(`halaman ${halaman})`));
    assert.match(await d.locator('[data-saluran="whatsapp"]').getAttribute('href'), /^https:\/\/wa\.me\/6285174264076\?text=/);
    assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tidak melebar');
    await d.locator('button').click();
    assert.equal(await d.isVisible(), false);
  }
  await konteks.close();
});
