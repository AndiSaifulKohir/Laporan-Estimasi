/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import worker from '../server/index.js';
import { TEKS_HALAMAN } from '../src/tampilan/teks-halaman.js';

const minta = (jalur, opsi) => worker.fetch(new Request(`https://app.asaiko.work${jalur}`, opsi), { ASSETS: { fetch: async (r) => new Response(new URL(r.url).pathname) } });

test('Worker: halaman depan, aplikasi, dan berkasnya', async () => {
  for (const [jalur, berkas] of [['/estimate/', '/index.html'], ['/estimate/app', '/app.html'], ['/estimate/app.js', '/app.js'], ['/estimate/changelog/', '/changelog/index.html'], ['/estimate/changelog/changelog.css', '/changelog/changelog.css'], ['/estimate/gambar/tautan.png', '/gambar/tautan.png']]) {
    const r = await minta(jalur);
    assert.equal(await r.text(), berkas);
    assert.match(r.headers.get('Content-Security-Policy'), /default-src 'self'/);
  }
});
test('Worker: pengalihan, metode lain, dan alamat aplikasi lain', async () => {
  for (const [jalur, ke] of [['/estimate', '/estimate/'], ['/estimate?utm_source=x', '/estimate/?utm_source=x'], ['/estimate/app/', '/estimate/app'], ['/estimate/changelog', '/estimate/changelog/']]) { const r = await minta(jalur); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), `https://app.asaiko.work${ke}`); }
  assert.equal((await minta('/estimate/', { method: 'POST', body: 'x' })).status, 405);
  assert.equal((await minta('/estimated')).status, 404);
});
test('rute Cloudflare mencakup /estimate dengan parameter', async () => {
  const w = await readFile(new URL('../wrangler.toml', import.meta.url), 'utf8');
  assert.deepEqual([...w.matchAll(/pattern = "([^"]+)"/g)].map((m) => m[1]), ['app.asaiko.work/estimate*']);
});
test('halaman depan: semua teks dan gambar yang dipakai ada', async () => {
  const h = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const [, k] of h.matchAll(/data-t(?:-alt|-label)?="([^"]+)"/g)) assert.equal(TEKS_HALAMAN[k]?.length, 2, k);
  for (const [, f] of h.matchAll(/src="\.\/(gambar\/[^"]+)"/g)) await readFile(new URL(`../public/${f}`, import.meta.url));
});
