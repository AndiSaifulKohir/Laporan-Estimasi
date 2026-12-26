/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Mengganti sumber harga dasar: bandingkan harga lama dan baru, lalu terapkan hanya yang dipilih.
import { jadikanHarga, usulkanHarga } from './wilayah.js';

const dariDaftar = (d) => /^Pergub Sulsel /.test(d.sumber);
/** Harga ketikan pengguna. Berkas lama tidak mencatatnya, jadi yang bukan dari daftar wilayah dianggap ketikan supaya tidak tertimpa. */
export const ketikan = (d) => d.ketik ?? !dariDaftar(d);

/** Harga baru dari berkas proyek atau tempelan: kunci → harga. */
export const dariHarga = (harga) => (h) => (Object.hasOwn(harga, h.kunci) ? { calon: [harga[h.kunci]], pasti: true } : { calon: [], pasti: false });
/** Harga baru dari daftar wilayah. Baris daftar yang dulu sudah dipilih pengguna dipakai lagi di zona yang baru. */
export const dariWilayah = (wilayah, zona, jam, daftarPpn = false) => (h) => {
  const u = usulkanHarga(wilayah, h, zona, jam), calon = u.calon.map((c) => jadikanHarga(wilayah, h, c, daftarPpn));
  const asal = (d) => /: (.+), Rp[^,]*(?:,\d+)?\/[^/]*$/.exec(d.sumber)?.[1], lama = h.data && dariDaftar(h.data) ? asal(h.data) : null, i = lama ? calon.findIndex((c) => asal(c) === lama) : -1;
  return i > 0 ? { calon: [calon[i], ...calon.filter((_, j) => j !== i)], pasti: true } : { calon, pasti: i === 0 || u.status === 'pasti' };
};

const sama = (a, b) => ['harga', 'sumber', 'tanggal', 'wilayah'].every((k) => (a[k] || '') === (b[k] || ''));
/**
 * @param perlu hasil hargaPerlu
 * @param cari harga → { calon: [harga], pasti }
 * @returns { ganti: [{ h, calon, pilih: bool, ke, ketik }], tetap: harga yang tidak ada di sumber baru, sama: jumlah yang sudah sama }
 */
export function bandingkan(perlu, cari) {
  const ganti = [], tetap = [];
  let nSama = 0;
  for (const h of perlu) {
    const { calon, pasti } = cari(h), ketik = Boolean(h.data && ketikan(h.data));
    if (!calon.length) { if (h.data) tetap.push(h); }
    else if (h.data && sama(h.data, calon[0]) && pasti) nSama += 1;
    else ganti.push({ h, calon, ke: 0, ketik, pilih: pasti && !ketik });
  }
  return { ganti, tetap, sama: nSama };
}
/** Harga yang tidak ada di sumber baru tetap dipakai dan ditandai sampai diganti. */
export function terapkanGanti(harga, { ganti, tetap }) {
  const baru = Object.fromEntries(Object.entries(harga).map(([k, { tertinggal: _, ...d }]) => [k, d]));
  for (const h of tetap) baru[h.kunci] = { ...h.data, tertinggal: true };
  for (const { h, calon, ke, pilih } of ganti) if (pilih) baru[h.kunci] = calon[ke];
  return baru;
}
