/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// RAB rekaan untuk tes. Bukan data proyek asli.
export const CONTOH = {
  nama: 'RENCANA ANGGARAN BIAYA - CONTOH',
  grup: [
    { uraian: 'PEKERJAAN PERSIAPAN', item: [
      { uraian: 'Pembersihan lapangan', satuan: 'm2', volume: 240, harga: 12100 },
      { uraian: 'Pengukuran dan pemasangan bowplank', satuan: "m'", volume: 64.5, harga: 87450.75 },
      { uraian: 'Total station, sewa', satuan: 'hari', volume: 2, harga: 750000 },
    ] },
    { uraian: 'PEKERJAAN STRUKTUR', grup: [
      { uraian: 'Pekerjaan Tanah', item: [
        { uraian: 'Galian tanah biasa kedalaman 1 m', satuan: 'm3', volume: 33.605, harga: 98765.43 },
        { uraian: 'Urugan pasir t = 10 cm', satuan: 'm3', volume: 0.333, harga: 352300 },
      ] },
      { uraian: 'Pekerjaan Beton', grup: [
        { uraian: 'Lantai 1', item: [
          { uraian: "Kolom K1 30/30, f'c 25 MPa", satuan: 'm3', volume: 4.86, harga: 1456789.01 },
          { uraian: 'Penulangan BjTS dia. ≥ 12 mm', satuan: 'kg', volume: 1247.518, harga: 18473.95 },
        ] },
        { uraian: 'Lantai 2', item: [{ uraian: "Kolom K1 30/30, f'c 25 MPa", satuan: 'm3', volume: 4.32, harga: 1456789.01 }] },
      ] },
    ] },
    { uraian: 'PEKERJAAN AKHIR', item: [{ uraian: 'Pembersihan akhir', satuan: 'ls', volume: 1, harga: 2500000 }, { uraian: '- Pekerjaan tambah, belum ada volume', satuan: 'm2', volume: 0, harga: 45000 }] },
  ],
};

/** RAB besar: 20 kategori (A sampai T), 12 subjudul per kategori, 5 item per subjudul, angka desimal acak tetap. */
export function rabBesar() {
  let s = 47; const acak = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return { nama: 'RAB BESAR', grup: Array.from({ length: 20 }, (_, a) => ({ uraian: `KATEGORI ${a + 1}`,
    grup: Array.from({ length: 12 }, (_, b) => ({ uraian: `Subjudul ${b + 1}`,
      item: Array.from({ length: 5 }, (_, c) => ({ uraian: `Pekerjaan nomor ${c + 1}`, satuan: 'm3', volume: 0.001 + acak() * 2000, harga: 1 + acak() * 3e6 })) })) })) };
}
