/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Halaman depan. Aplikasinya punya berkas sendiri (app.js) supaya halaman ini tetap ringan.
import { version } from '../package.json';
import { siapkanKepala } from './tampilan/kepala.js';
import { siapkanMasukan } from './tampilan/masukan.js';
import { TEKS_HALAMAN } from './tampilan/teks-halaman.js';

const t = (k) => TEKS_HALAMAN[k][window.PortalBahasa.aktif() === 'en' ? 1 : 0];
function tulis() {
  document.title = t('judul');
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-t-label]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.tLabel)));
  document.querySelectorAll('[data-t-alt]').forEach((e) => { e.alt = t(e.dataset.tAlt); });
  document.querySelectorAll('[data-bahasa]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bahasa === document.documentElement.lang)));
}
siapkanKepala();
document.getElementById('versi').textContent = `v${version}`;
siapkanMasukan();
document.addEventListener('bahasa:ganti', tulis);
tulis();
