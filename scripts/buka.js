/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Dijalankan "Buka Laporan-Estimasi.cmd": ambil versi terbaru, pasang yang kurang, jalankan server lokal, buka browser.
// Hanya modul bawaan Node di bagian atas, karena paket mungkin belum terpasang.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const akar = fileURLToPath(new URL('..', import.meta.url)), PORT = 8791, ALAMAT = `http://localhost:${PORT}/estimate/app`;
const jalan = (perintah, opsi = {}) => spawnSync(perintah, { cwd: akar, shell: true, stdio: 'inherit', ...opsi }).status === 0;
const baca = (berkas) => JSON.parse(readFileSync(new URL(berkas, import.meta.url), 'utf8'));
const gagal = (pesan) => { console.error(`\n${pesan}`); process.exit(1); };

function bukaBrowser() {
  if (process.env.TANPA_BROWSER) return;
  const p = { win32: `start "" "${ALAMAT}"`, darwin: `open "${ALAMAT}"` }[process.platform] || `xdg-open "${ALAMAT}"`;
  if (!jalan(p, { stdio: 'ignore' })) console.log(`Buka sendiri alamat ini di browser: ${ALAMAT}`);
}
const sudahJalan = async () => { try { return (await (await fetch(ALAMAT, { signal: AbortSignal.timeout(2000) })).text()).includes('<title>Laporan-Estimasi</title>'); } catch { return false; } };
const esbuildCocok = () => { try { return baca('../node_modules/esbuild/package.json').version === baca('../package.json').dependencies.esbuild; } catch { return false; } };

if (Number(process.versions.node.split('.')[0]) < 22) gagal(`Node.js di komputer ini versi ${process.versions.node}. Perlu versi 22 atau lebih baru: unduh LTS dari https://nodejs.org.`);
if (await sudahJalan()) { console.log('Laporan-Estimasi sudah berjalan.'); bukaBrowser(); process.exit(0); }

console.log('Memeriksa versi terbaru...');
if (!jalan('git pull --ff-only --quiet', { stdio: 'ignore', timeout: 20000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' } })) console.log('Tidak bisa mengambil versi terbaru. Memakai versi yang ada di komputer ini.');
if (!esbuildCocok()) {
  console.log('Memasang yang diperlukan (sekali saja, perlu internet)...');
  if (!jalan('npm install --omit=dev --no-audit --no-fund --no-package-lock') || !esbuildCocok()) gagal('Pemasangan gagal. Periksa internet, lalu coba lagi.');
}
const { jalankan } = await import('./dev.js');
try { await jalankan(PORT); } catch (e) { gagal(e.code === 'EADDRINUSE' ? `Port ${PORT} sedang dipakai program lain. Tutup program itu, lalu coba lagi.` : `Gagal menjalankan aplikasi: ${e.message}`); }
console.log(`\nLaporan-Estimasi berjalan di ${ALAMAT}\nBiarkan jendela ini terbuka. Menutupnya menghentikan aplikasi; isian Anda tetap tersimpan di browser.`);
bukaBrowser();
