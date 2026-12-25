/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Menyeret baris lembar lewat pegangannya, dengan tetikus, pena, atau jari. Lembar menggulung sendiri di tepinya.
import { celahPilihan, luaskan } from '../inti/pindah.js';
import { el } from './elemen.js';

const MULAI = 5, TEPI = 70, LAJU_MAKS = 3000; // piksel; laju per detik, supaya sama cepat di perangkat lambat

/**
 * @param lembar wadah yang menggulung, berisi tr[data-baris]
 * @param rab () => baris RAB
 * @param pilihan (id) => Set baris yang ikut terseret
 * @param selesai (id, celah) dipanggil sesudah dilepas di letak baru
 */
export function siapkanSeret(lembar, rab, pilihan, selesai) {
  let s = null;
  const tr = (id) => lembar.querySelector(`tr[data-baris="${id}"]`);

  function mulai() {
    const isi = rab(), i = isi.findIndex((b) => b.id === s.id);
    if (i < 0) { akhiri(); return; }
    const nol = lembar.getBoundingClientRect().top - lembar.scrollTop, baris = [...lembar.querySelectorAll('tr[data-baris]')].map((e) => e.getBoundingClientRect().top - nol);
    baris.push(lembar.querySelector('table.grid').getBoundingClientRect().bottom - nol);
    const ikut = luaskan(isi, pilihan(s.id)), urut = isi.map((b, k) => (ikut.has(b.id) ? k : -1)).filter((k) => k >= 0), rapat = urut.at(-1) - urut[0] + 1 === urut.length;
    // Celah di atas dan di bawah kumpulan yang rapat berarti tidak berpindah.
    s.celah = celahPilihan(isi, ikut).map((k) => ({ k, y: baris[k], diam: rapat && (k === urut[0] || k === urut.at(-1) + 1) }));
    for (const id of ikut) tr(id).classList.add('diseret');
    s.bayang = el('div', { class: 'bayang-seret', 'aria-hidden': 'true' }, `${tr(s.id).querySelector('.l-no').textContent}. ${isi[i].uraian.slice(0, 60)}${ikut.size > 1 ? ` (+${ikut.size - 1})` : ''}`);
    document.body.append(s.bayang);
    document.body.classList.add('sedang-seret');
    s.jalan = true;
    s.bingkai = requestAnimationFrame(gulung);
  }
  function tandai() {
    const y = s.y - lembar.getBoundingClientRect().top + lembar.scrollTop;
    const lama = s.pilih;
    s.pilih = s.celah.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
    s.bayang.style.setProperty('transform', `translate(${s.x + 14}px, ${s.y + 10}px)`);
    if (s.pilih === lama) return;
    lembar.querySelectorAll('.sisip-atas, .sisip-bawah').forEach((e) => e.classList.remove('sisip-atas', 'sisip-bawah'));
    if (s.pilih.diam) return;
    const isi = rab(), { k } = s.pilih;
    if (k < isi.length) tr(isi[k].id).classList.add('sisip-atas'); else tr(isi.at(-1).id).classList.add('sisip-bawah');
  }
  /** Gulung lembarnya dulu; bila sudah habis, halamannya. */
  function geser(d) {
    const lama = lembar.scrollTop;
    lembar.scrollTop += d;
    if (lembar.scrollTop === lama) scrollBy(0, d);
  }
  function gulung(kini) {
    if (!s?.jalan) return;
    const lewat = Math.min(100, kini - (s.kini ?? kini)) / 1000;
    s.kini = kini;
    const r = lembar.getBoundingClientRect(), atas = Math.max(r.top, 0) + 40, bawah = Math.min(r.bottom, innerHeight), laju = (d) => Math.min(1, d / TEPI) * LAJU_MAKS * lewat;
    if (s.y < atas + TEPI) geser(-laju(atas + TEPI - s.y)); else if (s.y > bawah - TEPI) geser(laju(s.y - bawah + TEPI));
    tandai();
    s.bingkai = requestAnimationFrame(gulung);
  }
  function akhiri(pakai = false) {
    const x = s;
    s = null;
    if (!x?.jalan) return;
    // Klik sesudah melepas bukan klik untuk memilih baris.
    const telan = (e) => { e.stopPropagation(); e.preventDefault(); };
    lembar.addEventListener('click', telan, true);
    setTimeout(() => lembar.removeEventListener('click', telan, true));
    cancelAnimationFrame(x.bingkai);
    x.bayang.remove();
    document.body.classList.remove('sedang-seret');
    lembar.querySelectorAll('.diseret, .sisip-atas, .sisip-bawah').forEach((e) => e.classList.remove('diseret', 'sisip-atas', 'sisip-bawah'));
    if (pakai && x.pilih && !x.pilih.diam) selesai(x.id, x.pilih.k);
  }

  lembar.addEventListener('pointerdown', (e) => {
    const p = e.target.closest('.pegangan');
    if (!p || e.button || s) return;
    s = { id: Number(p.dataset.id), penunjuk: e.pointerId, x: e.clientX, y: e.clientY, y0: e.clientY, jalan: false };
    p.setPointerCapture(e.pointerId);
  });
  lembar.addEventListener('pointermove', (e) => {
    if (e.pointerId !== s?.penunjuk) return;
    s.x = e.clientX;
    s.y = e.clientY;
    if (!s.jalan && Math.abs(s.y - s.y0) >= MULAI) mulai();
  });
  lembar.addEventListener('pointerup', (e) => { if (e.pointerId === s?.penunjuk) { s.x = e.clientX; s.y = e.clientY; if (s.jalan) tandai(); akhiri(true); } });
  lembar.addEventListener('pointercancel', () => akhiri());
  addEventListener('blur', () => akhiri());
  addEventListener('keydown', (e) => { if (s?.jalan) { e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') akhiri(); } }, true);
}
