/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Sebaris langkah di atas layar proyek. Tidak mengunci apa pun; setiap langkah membuka bagian yang belum selesai.
import { langkahProyek } from '../inti/langkah.js';
import { $, el, samakan } from './elemen.js';
import { jumlah, t } from './teks.js';

const KUNCI = 'estimasi:langkah';
const baca = () => { try { return localStorage.getItem(KUNCI) === 'tutup'; } catch { return false; } };

/** @param buka dipanggil dengan kunci langkah yang ditekan; @returns fungsi menggambar */
export function siapkanLangkah(S, buka) {
  let tutup = baca(), bukaSelesai = false;
  const wadah = $('langkah');
  const ket = (l) => (l.kunci === 'item' ? (l.selesai ? jumlah(S.proyek.rab.filter((b) => b.jenis === 'item').length) : '')
    : l.selesai ? '' : l.kunci === 'unduh' ? (l.sisa === 0 ? t('langkah-siap') : '') : l.sisa ? t(`langkah-sisa-${l.kunci}`, { n: jumlah(l.sisa) }) : '');
  function gambar() {
    const semua = langkahProyek(S.proyek, S.terunduh), beres = semua.every((l) => l.selesai), ringkas = beres ? !bukaSelesai : tutup;
    const satu = (l, i) => el('li', { class: [l.selesai && 'selesai', l.kini && 'kini'].filter(Boolean).join(' ') || null },
      el('button', { type: 'button', 'data-langkah': l.kunci, 'aria-current': l.kini ? 'step' : null },
        el('span', { class: 'bulat', 'aria-hidden': 'true' }, l.selesai ? '✓' : String(i + 1)), el('span', { class: 'nama-langkah' }, t(`langkah-${l.kunci}`), l.selesai && el('span', { class: 'hanya-pembaca' }, ` (${t('langkah-terisi')})`)), el('small', {}, ket(l))));
    const n = semua.filter((l) => l.selesai).length;
    samakan(wadah, el('div', {},
      ringkas ? el('p', {}, beres ? t('langkah-beres') : t('langkah-ringkas', { n, m: semua.length })) : el('ol', {}, semua.map(satu)),
      el('button', { type: 'button', class: 'lipat', 'data-langkah': 'lipat', 'aria-expanded': String(!ringkas), 'aria-label': t(ringkas ? 'langkah-tampil' : 'langkah-sembunyi'), title: t(ringkas ? 'langkah-tampil' : 'langkah-sembunyi') })));
    if (!beres) bukaSelesai = false;
  }
  wadah.addEventListener('click', (e) => {
    const k = e.target.closest('[data-langkah]')?.dataset.langkah;
    if (!k) return;
    if (k !== 'lipat') { buka(k); return; }
    if (langkahProyek(S.proyek, S.terunduh).every((l) => l.selesai)) bukaSelesai = !bukaSelesai;
    else { tutup = !tutup; try { localStorage.setItem(KUNCI, tutup ? 'tutup' : 'buka'); } catch { /* berlaku untuk halaman ini */ } }
    gambar();
    wadah.querySelector('.lipat').focus();
  });
  return gambar;
}
