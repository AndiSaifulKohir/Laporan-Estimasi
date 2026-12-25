/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Langkah kerja sebuah proyek, dibaca dari isinya. Centang berarti terisi, bukan berarti benar.
import { hargaPerlu, hitungVolume } from './rab.js';

/**
 * @param terunduh .xlsx sudah diunduh sesudah perubahan terakhir
 * @returns [{ kunci, sisa: jumlah yang belum, selesai, kini: langkah pertama yang belum selesai }]; `sisa` null bila belum bisa dihitung
 */
export function langkahProyek(proyek, terunduh) {
  const item = proyek.rab.filter((b) => b.jenis === 'item'), volume = hitungVolume(proyek.rab);
  const tanpaAhsp = item.filter((b) => !b.ahsp && !b.sendiri).length;
  const kosong = hargaPerlu(proyek).filter((h) => !h.data).length + item.filter((b) => b.sendiri && !b.ahsp && b.harga === null).length;
  const daftar = [
    { kunci: 'item', sisa: item.length ? 0 : null },
    { kunci: 'ahsp', sisa: item.length ? tanpaAhsp : null },
    { kunci: 'volume', sisa: item.length ? item.filter((b) => volume.get(b.id).nilai === null).length : null },
    { kunci: 'harga', sisa: kosong || (item.length && !tanpaAhsp ? 0 : null) }, // item tanpa AHSP masih bisa menambah harga
  ].map((l) => ({ ...l, selesai: l.sisa === 0 }));
  const siap = daftar.every((l) => l.selesai);
  daftar.push({ kunci: 'unduh', sisa: siap ? 0 : null, selesai: siap && terunduh });
  const kini = daftar.find((l) => !l.selesai);
  return daftar.map((l) => ({ ...l, kini: l === kini }));
}
