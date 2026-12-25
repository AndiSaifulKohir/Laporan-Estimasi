/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Menyalin public/ dan data, lalu membundel src/app.js dan src/halaman.js ke dist/. npm run build
import { build } from 'esbuild';
import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const akar = fileURLToPath(new URL('..', import.meta.url));
rmSync(`${akar}dist`, { recursive: true, force: true });
cpSync(`${akar}public`, `${akar}dist`, { recursive: true });
for (const data of ['ahsp-cipta-karya.json', 'ahsp-sda.json', 'ahsp-bina-marga.json', 'harga-sulsel-2026.json']) cpSync(`${akar}data/${data}`, `${akar}dist/${data}`);
await build({ entryPoints: [`${akar}src/app.js`, `${akar}src/halaman.js`], outdir: `${akar}dist`, bundle: true, format: 'esm', target: 'es2022', minify: true, banner: { js: '/* © 2026 Andi Saiful Kohir. AGPL-3.0-only */' }, logLevel: 'info' });
