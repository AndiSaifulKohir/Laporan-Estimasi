/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Simpan otomatis di browser ini saja; tidak ada yang dikirim ke server. Isi yang rusak dianggap kosong.
import { BIDANG, BIDANG_AWAL } from '../inti/bidang.js';
import { bacaBerkas, buatBerkas, proyekBaru } from '../inti/proyek.js';

const KUNCI = 'estimasi:proyek', PILIHAN = 'estimasi:pilihan', BIDANG_KINI = 'estimasi:bidang', PILIHAN_MAKS = 3000;
const hariIni = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** `berubah`: ada isian yang belum masuk berkas. `berkas`: waktu berkas terakhir disimpan atau dibuka. `terunduh`: .xlsx sudah diunduh sesudah perubahan terakhir. */
export function bacaSimpanan() {
  try {
    const s = JSON.parse(localStorage.getItem(KUNCI));
    return { proyek: bacaBerkas(s.isi).proyek, berubah: s.berubah === true, berkas: typeof s.berkas === 'string' ? s.berkas : null, terunduh: s.terunduh === true };
  } catch { return { proyek: proyekBaru(hariIni()), berubah: false, berkas: null, terunduh: false }; }
}
export function simpan({ proyek, berubah, berkas, terunduh }) {
  try { localStorage.setItem(KUNCI, JSON.stringify({ isi: buatBerkas(proyek, new Date().toISOString()), berubah, berkas, terunduh })); return true; } catch { return false; }
}
/** Pilihan AHSP dari proyek yang pernah disimpan atau dibuka di browser ini: tanda item → kode. Hanya untuk diusulkan lagi. */
export function bacaPilihan() {
  try { return new Map(JSON.parse(localStorage.getItem(PILIHAN)).filter((p) => Array.isArray(p) && p.length === 2 && p.every((x) => typeof x === 'string'))); } catch { return new Map(); }
}
export function tambahPilihan(baru) {
  const semua = bacaPilihan();
  for (const [k, v] of baru) { semua.delete(k); semua.set(k, v); } // yang terbaru di akhir
  try { localStorage.setItem(PILIHAN, JSON.stringify([...semua].slice(-PILIHAN_MAKS))); } catch { /* penyimpanan penuh: usulan ini saja yang tidak diingat */ }
}
/** Bidang AHSP yang terakhir dicari. */
export function bacaBidang() { try { const k = localStorage.getItem(BIDANG_KINI); return Object.hasOwn(BIDANG, k ?? '') ? k : BIDANG_AWAL; } catch { return BIDANG_AWAL; } }
export function catatBidang(k) { try { localStorage.setItem(BIDANG_KINI, k); } catch { /* tidak diingat */ } }
export const bilaBerubah = (fn) => window.addEventListener('storage', (e) => { if (e.key === KUNCI) fn(); });
