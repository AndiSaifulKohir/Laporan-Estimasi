/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Memindahkan baris RAB, satu blok atau banyak baris sekaligus. Judul selalu pindah beserta isinya dan tidak boleh mengambil isi judul lain.
import { TINGKAT_MAKS } from './rab.js';

/** Akhir blok mulai baris i: judul sampai judul berikutnya yang setingkat atau lebih tinggi; item hanya dirinya. */
export function akhirBlok(rab, i) {
  const b = rab[i];
  let j = i + 1;
  if (b.jenis === 'judul') while (j < rab.length && !(rab[j].jenis === 'judul' && rab[j].tingkat <= b.tingkat)) j += 1;
  return j;
}

/** Pilihan (Set id) ditambah isi setiap judul yang terpilih. */
export function luaskan(rab, pilih) {
  const s = new Set();
  rab.forEach((b, i) => { if (pilih.has(b.id)) for (const x of rab.slice(i, akhirBlok(rab, i))) s.add(x.id); });
  return s;
}

/** Bolehkah `blok` berada sesudah judul bertingkat `atas` (-1: tidak ada) dan sebelum baris `bawah`? */
function muat(blok, atas, bawah) {
  const judul = blok.filter((b) => b.jenis === 'judul');
  if (!judul.length) return true;
  return (!bawah || (bawah.jenis === 'judul' && bawah.tingkat <= Math.min(...judul.map((b) => b.tingkat)))) && atas >= judul[0].tingkat - 1;
}

/** Celah yang boleh ditempati baris terpilih, sebagai nomor baris sebelum dipindahkan (0 sampai panjang RAB). Letaknya sekarang ikut disebut. */
export function celahPilihan(rab, pilih) {
  const s = luaskan(rab, pilih), blok = rab.filter((b) => s.has(b.id)), sah = [];
  const bawah = []; // baris pertama di bawah tiap celah, tanpa yang dipindahkan
  for (let k = rab.length - 1; k >= 0; k -= 1) bawah[k] = s.has(rab[k].id) ? bawah[k + 1] : rab[k];
  let atas = -1; // tingkat judul terakhir di atas celah, tanpa yang dipindahkan
  for (let k = 0; k <= rab.length; k += 1) {
    const lalu = rab[k - 1];
    if (lalu && !s.has(lalu.id) && lalu.jenis === 'judul') atas = lalu.tingkat;
    if (lalu && rab[k] && s.has(lalu.id) && s.has(rab[k].id)) continue; // di tengah yang dipindahkan
    if (muat(blok, atas, bawah[k])) sah.push(k);
  }
  return sah;
}

/** @returns RAB baru dengan baris terpilih terkumpul di celah k; null bila urutannya tidak berubah atau letaknya tidak sah */
export function pindahPilihan(rab, pilih, k) {
  if (!celahPilihan(rab, pilih).includes(k)) return null;
  const s = luaskan(rab, pilih), lepas = (b) => !s.has(b.id);
  const baru = [...rab.slice(0, k).filter(lepas), ...rab.filter((b) => s.has(b.id)), ...rab.slice(k).filter(lepas)];
  return baru.some((b, i) => b !== rab[i]) ? baru : null;
}

const satu = (rab, i) => new Set([rab[i].id]);
export const celahSah = (rab, i) => celahPilihan(rab, satu(rab, i));
export const pindahBlok = (rab, i, k) => pindahPilihan(rab, satu(rab, i), k);

/** Baris terluar dari pilihan, menurut urutan: deretan item lepas, atau satu judul beserta isinya. */
function kelompok(rab, s) {
  const hasil = [];
  for (let i = 0; i < rab.length; i += 1) {
    if (!s.has(rab[i].id)) continue;
    if (rab[i].jenis === 'judul') { const j = akhirBlok(rab, i); hasil.push({ judul: true, baris: rab.slice(i, j) }); i = j - 1; }
    else if (i > 0 && s.has(rab[i - 1].id) && hasil.at(-1) && !hasil.at(-1).judul) hasil.at(-1).baris.push(rab[i]);
    else hasil.push({ judul: false, baris: [rab[i]] });
  }
  return hasil;
}

/**
 * Pindahkan baris terpilih ke judul `tujuan`: item sesudah item langsungnya, judul menjadi subjudul di akhir isinya.
 * @returns RAB baru; 'tingkat-penuh' bila judulnya menjadi terlalu dalam; null bila tujuannya ikut terpilih
 */
export function pindahKeJudul(rab, pilih, tujuan) {
  const s = luaskan(rab, pilih), kel = kelompok(rab, s), sisa = rab.filter((b) => !s.has(b.id)), i = sisa.findIndex((b) => b.id === tujuan);
  if (i < 0) return null;
  const judul = kel.filter((x) => x.judul).flatMap(({ baris }) => { const n = sisa[i].tingkat + 1 - baris[0].tingkat; return baris.map((b) => (b.jenis === 'judul' ? { ...b, tingkat: b.tingkat + n } : b)); });
  if (judul.some((b) => b.tingkat > TINGKAT_MAKS)) return 'tingkat-penuh';
  let di = i + 1;
  while (sisa[di]?.jenis === 'item') di += 1;
  const j = akhirBlok(sisa, i);
  return [...sisa.slice(0, di), ...kel.filter((x) => !x.judul).flatMap((x) => x.baris), ...sisa.slice(di, j), ...judul, ...sisa.slice(j)];
}

/** Salinan `baris` ber-id baru mulai `mulai`; volume yang mengacu ke sesama yang disalin mengikuti salinannya. */
export function salinBaris(baris, mulai) {
  const peta = new Map(baris.map((b, i) => [b.id, mulai + i]));
  return baris.map((b) => ({ ...structuredClone(b), id: peta.get(b.id), ...(b.hitung ? { hitung: b.hitung.map((h) => ({ ...h, dari: peta.get(h.dari) ?? h.dari })) } : {}) }));
}
/** Gandakan: salinan item tepat di bawah deretannya, salinan judul di bawah seluruh isinya. @returns { rab, id: Set id salinan } */
export function gandakan(rab, pilih, mulai) {
  const s = luaskan(rab, pilih), salin = new Map();
  const asal = rab.filter((b) => s.has(b.id));
  salinBaris(asal, mulai).forEach((b, i) => salin.set(asal[i].id, b));
  const sesudah = new Map(kelompok(rab, s).map(({ baris }) => [baris.at(-1).id, baris.map((b) => salin.get(b.id))]));
  return { rab: rab.flatMap((b) => [b, ...(sesudah.get(b.id) ?? [])]), id: new Set([...salin.values()].map((b) => b.id)) };
}

/**
 * Sisipkan `blok` pada celah k. Blok berjudul bergeser ke celah sah pertama sesudahnya, supaya tidak mengambil isi judul lain;
 * tingkat judulnya naik bila tidak ada induk yang bisa menampungnya.
 */
export function sisipkan(rab, blok, k) {
  let atas = rab.slice(0, k).findLast((b) => b.jenis === 'judul')?.tingkat ?? -1;
  for (let i = k; i <= rab.length; i += 1) {
    if (i > k && rab[i - 1].jenis === 'judul') atas = rab[i - 1].tingkat;
    if (muat(blok, atas, rab[i])) return [...rab.slice(0, i), ...blok, ...rab.slice(i)];
  }
  const n = blok.find((b) => b.jenis === 'judul').tingkat;
  return sisipkan(rab, blok.map((b) => (b.jenis === 'judul' ? { ...b, tingkat: Math.max(0, b.tingkat - n) } : b)), k);
}

/** Alasan judul i tidak bisa digeser n tingkat (1: jadi subbagian, -1: keluar satu tingkat); null bila bisa. */
export function halanganTingkat(rab, i, n) {
  const b = rab[i];
  if (b?.jenis !== 'judul') return 'tingkat-pilih';
  if (n < 0) return b.tingkat === 0 ? 'tingkat-atas' : null;
  const atas = rab.slice(0, i).findLast((x) => x.jenis === 'judul');
  if (!atas || atas.tingkat < b.tingkat) return 'tingkat-tanpa-induk';
  return Math.max(...rab.slice(i, akhirBlok(rab, i)).map((x) => x.tingkat ?? 0)) >= TINGKAT_MAKS ? 'tingkat-penuh' : null;
}
/** Subjudul di dalamnya ikut bergeser. */
export function geserJudul(rab, i, n) {
  const j = akhirBlok(rab, i);
  return rab.map((b, k) => (k >= i && k < j && b.jenis === 'judul' ? { ...b, tingkat: b.tingkat + n } : b));
}

/** Judul yang isinya terpilih semua atau sebagian. @returns Map id judul → 'semua' | 'sebagian' | '' */
export function statusJudul(rab, pilih) {
  const hasil = new Map(), buka = [], n = new Map();
  for (const b of rab) {
    if (b.jenis === 'judul') { while (buka.length && buka.at(-1).tingkat >= b.tingkat) buka.pop(); buka.push(b); n.set(b.id, [0, 0]); }
    for (const j of buka) { const x = n.get(j.id); x[0] += 1; if (pilih.has(b.id)) x[1] += 1; }
  }
  for (const [id, [semua, terpilih]] of n) hasil.set(id, terpilih === 0 ? '' : terpilih === semua ? 'semua' : 'sebagian');
  return hasil;
}
