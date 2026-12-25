/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Menyalin baris RAB utuh lewat papan klip: isi lengkap untuk aplikasi ini, tabel biasa untuk Excel dan Google Sheets.
import { salinBaris } from './pindah.js';
import { bacaBerkas, buatBerkas } from './proyek.js';
import { hitungRab, hitungVolume } from './rab.js';

const HILANG = -1; // acuan yang tidak bisa dibawa: tampil sebagai "Item acuan sudah dihapus"
const angka = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));

/**
 * @param pilih Set id; hanya baris itu yang disalin
 * @param asal penanda proyek yang terbuka, supaya acuan volume bisa dibedakan dari proyek lain
 * @returns { teks: tabel No, Uraian, Satuan, Volume, Harga Satuan, Jumlah; isi: JSON untuk aplikasi ini }
 */
export function buatPapan(proyek, pilih, asal) {
  const rab = proyek.rab.filter((b) => pilih.has(b.id)), volume = hitungVolume(proyek.rab), luar = {};
  for (const b of rab) for (const h of b.hitung ?? []) if (h.dari !== null && !pilih.has(h.dari)) luar[h.dari] = { nilai: volume.get(h.dari)?.nilai ?? null, uraian: proyek.rab.find((x) => x.id === h.dari)?.uraian ?? null };
  const teks = hitungRab(proyek).baris.filter((b) => pilih.has(b.id)).map((b) => (b.jenis === 'judul' ? [b.no, b.uraian, '', '', '', ''] : [b.no, b.uraian, b.satuan, angka(b.vol.nilai), angka(b.hargaSatuan), angka(b.jumlah)]).join('\t')).join('\n');
  return { teks, isi: JSON.stringify({ asal, luar, berkas: buatBerkas({ ...proyek, harga: {}, rab }, new Date().toISOString()) }) };
}

/** Volume acuan dari proyek lain menjadi angka biasa di kolom yang masih kosong. */
function jadiAngka(h, nilai) {
  if (nilai === null) return { ...h, dari: HILANG };
  const kosong = ['p', 'l', 't', 'jumlah'].find((k) => h[k] === null);
  return kosong ? { ...h, dari: null, [kosong]: nilai } : { ...h, dari: null, jumlah: h.jumlah * nilai };
}

/** @returns { baris: ber-id baru, ahsp: analisis yang belum ada di proyek }; melempar bila isinya bukan dari aplikasi ini */
export function bacaPapan(isi, proyek, asal, mulai) {
  const { asal: dari, luar, berkas } = JSON.parse(isi), { rab, ahsp } = bacaBerkas(berkas).proyek, dalam = new Set(rab.map((b) => b.id));
  const masih = (id) => dari === asal && proyek.rab.some((b) => b.id === id && b.jenis === 'item' && b.uraian === luar[id]?.uraian);
  const nilai = (id) => { const n = luar?.[id]?.nilai; return Number.isFinite(n) && n >= 0 ? n : null; };
  const lepas = rab.map((b) => (b.hitung ? { ...b, hitung: b.hitung.map((h) => (h.dari === null || dalam.has(h.dari) || masih(h.dari) ? h : jadiAngka(h, nilai(h.dari)))) } : b));
  return { baris: salinBaris(lepas, mulai), ahsp: Object.fromEntries(Object.entries(ahsp).filter(([k]) => !Object.hasOwn(proyek.ahsp, k))) };
}
