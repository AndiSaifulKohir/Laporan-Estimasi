/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Worker app.asaiko.work/estimate: hanya berkas statis dari dist/. Tidak ada data proyek yang dikirim ke sini.
// Server lokal (scripts/dev.js) memakai Worker yang sama.
import { KEAMANAN } from './keamanan.js';

const AWALAN = '/estimate', HALAMAN = { '/': '/index.html', '/app': '/app.html', '/changelog/': '/changelog/index.html' };
const galat = (status, isi, tambahan = {}) => new Response(isi, { status, headers: { ...KEAMANAN, 'Content-Type': 'text/plain; charset=utf-8', ...tambahan } });
const alihkan = (url, ke) => new Response(null, { status: 302, headers: { Location: `${url.origin}${AWALAN}${ke}${url.search}`, 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === AWALAN) return alihkan(url, '/');
    if (!url.pathname.startsWith(`${AWALAN}/`)) return galat(404, 'Tidak ditemukan');
    if (request.method !== 'GET' && request.method !== 'HEAD') return galat(405, 'Metode tidak didukung', { Allow: 'GET, HEAD' });
    const jalur = url.pathname.slice(AWALAN.length); // dist/ tidak memakai folder estimate/
    if (jalur === '/app/') return alihkan(url, '/app');
    if (jalur === '/changelog') return alihkan(url, '/changelog/');
    const asal = await env.ASSETS.fetch(new Request(new URL(Object.hasOwn(HALAMAN, jalur) ? HALAMAN[jalur] : jalur, url.origin), request)), r = new Response(asal.body, asal);
    for (const [k, v] of Object.entries(KEAMANAN)) r.headers.set(k, v);
    return r;
  },
};
