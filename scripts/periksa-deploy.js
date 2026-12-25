/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Dijalankan sebelum deploy: yang terpasang harus sama dengan commit yang sudah ada di GitHub, dari development atau main.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** @returns alasan deploy ditolak, atau null. */
export function alasanTolak({ cabang, berubah, lokal, jauh }) {
  if (!['development', 'main'].includes(cabang)) return `Cabang "${cabang}" tidak dipakai untuk deploy. Pindah dulu ke development.`;
  if (berubah) return 'Ada perubahan yang belum di-commit. Commit dan push dulu.';
  if (lokal !== jauh) return `${cabang} tidak sama dengan yang di GitHub. Jalankan git pull atau git push dulu.`;
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const git = (...a) => execFileSync('git', a, { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' }).trim();
  const cabang = git('rev-parse', '--abbrev-ref', 'HEAD');
  const alasan = alasanTolak({ cabang, berubah: git('status', '--porcelain'), lokal: git('rev-parse', 'HEAD'), jauh: git('ls-remote', 'origin', `refs/heads/${cabang}`).split(/\s/)[0] });
  if (alasan) { console.error(alasan); process.exit(1); }
  console.log(`Deploy dari ${cabang}, commit ${git('log', '-1', '--format=%h %s')}`);
}
