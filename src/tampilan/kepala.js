/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Bagian kepala dan kaki yang sama di halaman depan dan aplikasi: tombol bahasa, tema, tahun, dan tautan kode sumber.
import { $ } from './elemen.js';

/** Tautan ke repositori dan pilihan GitHub di tombol masukan. false menyembunyikan semuanya, bila repositorinya ditutup. */
export const SUMBER_TERBUKA = true;

export function siapkanKepala() {
  document.querySelectorAll('[data-sumber]').forEach((a) => { a.hidden = !SUMBER_TERBUKA; });
  $('tahun').textContent = new Date().getFullYear();
  document.querySelectorAll('[data-bahasa]').forEach((b) => b.addEventListener('click', () => window.PortalBahasa.ganti(b.dataset.bahasa)));
  $('tema').addEventListener('click', () => {
    const gelap = document.documentElement.getAttribute('data-theme') !== 'dark';
    if (gelap) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('theme', gelap ? 'dark' : 'light'); } catch { /* tetap berlaku untuk halaman ini */ }
  });
}
