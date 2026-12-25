/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Mengelompokkan daftar item ke bagian pekerjaan menurut urutan membangun. Bagiannya dibaca dari kode AHSP yang paling mungkin.
import { itemBaru, judulBaru } from './rab.js';
import { keluarga } from './tanya.js';

const BAGIAN = [
  ['Pekerjaan persiapan', /^1\.(1|6)\./], ['Pekerjaan tanah', /^1\.[2-5]\./], ['Pekerjaan pondasi', /^2\.(2\.2|7)\./], ['Pekerjaan struktur', /^(2\.(2\.1|3|4|5|6)|10)\./],
  ['Pekerjaan dinding dan plesteran', /^3\.[67]\./], ['Pekerjaan atap', /^(2\.1|3\.[123])\./], ['Pekerjaan plafon', /^3\.5\./], ['Pekerjaan lantai dan pelapis dinding', /^3\.(4|9|10)\./],
  ['Pekerjaan pintu dan jendela', /^3\.1[1-4]\./], ['Pekerjaan pengecatan', /^3\.8\./], ['Pekerjaan sanitair dan plambing', /^(3\.18|6)\./], ['Pekerjaan listrik dan mekanikal', /^5\./], ['Pekerjaan halaman dan luar gedung', /^(3\.1[56]|4|7|8|9)\./],
];
// Kata yang bagiannya jelas walaupun analisisnya tidak ada atau berada di bab lain lampiran.
const PASTI = [['Pekerjaan persiapan', /pembersihan (lapangan|lahan|lokasi)|bouwplank|bowplank|mobilisasi|direksi\s?keet|papan nama|pagar sementara/]];
const KATA = [['Pekerjaan tanah', /galian|urug|timbun/], ['Pekerjaan pondasi', /pondasi|fondasi|foundation|pancang/], ['Pekerjaan atap', /atap|genteng|nok|roof/], ['Pekerjaan plafon', /plafon|ceiling/], ['Pekerjaan pintu dan jendela', /pintu|jendela|kusen|door|window/], ['Pekerjaan pengecatan', /\bcat\b|pengecatan|paint/], ['Pekerjaan lantai dan pelapis dinding', /lantai|keramik|granit|floor|tile/],
  ['Pekerjaan sanitair dan plambing', /pipa|kloset|closet|wastafel|kran|keran|septic|pipe|toilet/], ['Pekerjaan listrik dan mekanikal', /lampu|listrik|kabel|saklar|panel|lamp|cable/], ['Pekerjaan struktur', /beton|besi|tulangan|bekisting|concrete|rebar|formwork/], ['Pekerjaan dinding dan plesteran', /dinding|\bbata\b|plester|acian|wall|brick/]];
export const LAINNYA = 'Pekerjaan lain-lain';

/** Nama bagian untuk satu item; item yang tidak dikenali masuk "Pekerjaan lain-lain". */
export function bagianItem(padanan, item, judul = '') {
  const s = item.uraian.toLowerCase(), pasti = PASTI.find(([, p]) => p.test(s));
  if (pasti) return pasti[0];
  const k = keluarga(padanan, item, judul), calon = k.usulan.status === 'cocok' ? [k.usulan.calon[0].a] : k.calon, suara = new Map();
  for (const a of calon) { const n = BAGIAN.find(([, p]) => p.test(a.kode))?.[0] ?? LAINNYA; suara.set(n, (suara.get(n) || 0) + 1); }
  // Suara terbanyak dari analisis yang masih mungkin; bila sama banyak, yang usulannya lebih atas.
  return [...suara].sort((a, b) => b[1] - a[1])[0]?.[0] ?? KATA.find(([, p]) => p.test(s))?.[0] ?? LAINNYA;
}

/**
 * @param baris hasil bacaDaftar; judul lamanya diganti
 * @returns [{ nama, item: [item] }] menurut urutan membangun; urutan item di dalamnya tetap
 */
export function kelompokkan(padanan, baris) {
  const isi = new Map([...BAGIAN.map(([n]) => n), LAINNYA].map((n) => [n, []]));
  let judul = '';
  for (const b of baris) { if (b.jenis === 'judul') judul = b.uraian; else isi.get(bagianItem(padanan, b, judul)).push(b); }
  return [...isi].filter(([, d]) => d.length).map(([nama, item]) => ({ nama, item }));
}

/** Masukkan hasil kelompokkan ke RAB; bagian yang judul utamanya sudah ada diteruskan. @returns { rab, id: [id item baru] } */
export function masukkanBagian(rab, bagian, mulai) {
  let hasil = [...rab], n = mulai;
  const id = [];
  for (const { nama, item } of bagian) {
    const baru = item.map((b) => itemBaru(n, { ...b, id: n++ })), i = hasil.findIndex((b) => b.jenis === 'judul' && b.tingkat === 0 && b.uraian === nama);
    id.push(...baru.map((b) => b.id));
    if (i < 0) { hasil.push(judulBaru(n++, nama), ...baru); continue; }
    let di = i + 1;
    while (hasil[di]?.jenis === 'item') di += 1;
    hasil = [...hasil.slice(0, di), ...baru, ...hasil.slice(di)];
  }
  return { rab: hasil, id };
}
