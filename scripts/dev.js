/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Server lokal: npm run dev, lalu buka http://localhost:8791/estimate/ . Memakai Worker yang sama dengan versi online; disusun ulang setiap halaman dimuat.
import { context } from 'esbuild';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { basename, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import worker from '../server/index.js';

const akar = fileURLToPath(new URL('..', import.meta.url)), umum = join(akar, 'public') + sep;
const TIPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const MASUKAN = ['app', 'halaman'], LAMA = '/estimasi'; // alamat lokal sampai v0.0.16; penyimpanan browser mengikuti localhost:port, jadi proyeknya tetap ada

export async function jalankan(port = 8791) {
  const ctx = await context({ entryPoints: MASUKAN.map((m) => join(akar, `src/${m}.js`)), outdir: join(akar, 'dist'), bundle: true, format: 'esm', target: 'es2022', sourcemap: 'inline', write: false });
  const ambil = async (jalur) => {
    if (MASUKAN.some((m) => jalur === `/${m}.js`)) return (await ctx.rebuild()).outputFiles.find((f) => basename(f.path) === jalur.slice(1)).text;
    if (['/ahsp-cipta-karya.json', '/ahsp-sda.json', '/ahsp-bina-marga.json', '/harga-sulsel-2026.json'].includes(jalur)) return readFile(join(akar, 'data', jalur));
    const berkas = normalize(join(umum, jalur));
    return berkas.startsWith(umum) ? readFile(berkas) : Promise.reject(new Error('luar public'));
  };
  const ASSETS = { async fetch(permintaan) {
    const jalur = decodeURIComponent(new URL(permintaan.url).pathname), tipe = TIPE[extname(jalur)] || 'application/octet-stream';
    try { return new Response(await ambil(jalur), { headers: { 'Content-Type': tipe.startsWith('image/') ? tipe : `${tipe}; charset=utf-8`, 'Cache-Control': 'no-store' } }); } catch (e) {
      return new Response(e.errors ? String(e.message) : 'Tidak ditemukan', { status: e.errors ? 500 : 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  } };
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === LAMA || pathname.startsWith(`${LAMA}/`)) return res.writeHead(302, { Location: '/estimate/app' }).end();
    if (pathname === '/') return res.writeHead(302, { Location: '/estimate/' }).end();
    const r = await worker.fetch(new Request(`http://${req.headers.host}${req.url}`, { method: req.method }), { ASSETS });
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise((ok, gagal) => { server.once('error', gagal); server.listen(port, '127.0.0.1', ok); });
  return { port: server.address().port, tutup: async () => { await new Promise((ok) => { server.close(ok); server.closeAllConnections(); }); await ctx.dispose(); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { port } = await jalankan(Number(process.env.PORT) || 8791);
  console.log(`Laporan-Estimasi: http://localhost:${port}/estimate/  (Ctrl+C untuk berhenti)`);
}
