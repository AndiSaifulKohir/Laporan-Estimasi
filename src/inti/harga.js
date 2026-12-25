/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Harga dasar dan harga satuan pekerjaan. Setiap harga membawa sumber, tanggal, dan wilayahnya.
import { bulat } from './ekspor.js';
import { rapikan } from './teks.js';

export const BAGIAN = ['T', 'B', 'P'];
export const PERSEN_MIN = 10, PERSEN_MAKS = 15; // biaya umum dan keuntungan menurut lampiran

/** Jam kerja per hari. SE 47/SE/Dk/2026 memakai 7 jam (Lampiran I hal. 111, Lampiran VI hal. 5134); tiap proyek boleh berbeda. */
export const JAM_AWAL = 7, JAM_MIN = 1, JAM_MAKS = 24;

/** Upah per jam yang berasal dari upah harian (`harian`) dihitung ulang; harga lain, termasuk yang diketik, tidak disentuh. */
export function sesuaikanJam(harga, jam) {
  return Object.fromEntries(Object.entries(harga).map(([k, d]) => [k, d.harian ? { ...d, harga: bulat(d.harian / jam, 2), sumber: d.sumber.replace(/ ÷ [\d,]+ jam$/, tulisJam(jam)) } : d]));
}
export const tulisJam = (jam) => ` ÷ ${String(jam).replace('.', ',')} jam`;

const rapikanNama = (s) => rapikan(s).replace(/\s*\/\s*/g, '/').replace(/\*+\)?$/, '').trim();

/** Harga yang masuk analisis: harga ÷ (1 + tarif) bila sudah termasuk PPN. */
export const tanpaPpn = (data, pajak) => (data.ppn ? bulat(data.harga / (1 + pajak / 100), 2) : data.harga);

/** Harga dipakai bersama hanya bila nama DAN satuannya sama; harga per kg tidak pernah dipakai untuk m3. */
export const kunciHarga = (nama, satuan) => `${rapikanNama(nama)}|${rapikan(satuan)}`;

export const bacaBaris = ([bagian, nama, kode, satuan, koef, tertulis, sub, ket]) => ({ bagian, nama, kode, satuan, koef, tertulis, sub: Boolean(sub), ket: ket || '' });

/**
 * @param analisis dari data AHSP
 * @param harga { [kunciHarga]: { harga, sumber, tanggal, wilayah } }
 * @param persen biaya umum dan keuntungan, 10 sampai 15
 * @param pajak tarif PPN proyek (%): dikeluarkan dari harga bertanda `ppn`. Pada 0% harganya dipakai utuh, karena PPN pembelian menjadi biaya.
 * @returns total null selama ada harga yang kosong atau analisisnya belum pasti
 */
export function hitung(analisis, harga, persen, pajak = 0) {
  if (!Number.isFinite(persen) || persen < PERSEN_MIN || persen > PERSEN_MAKS) throw new RangeError(`Biaya umum dan keuntungan harus ${PERSEN_MIN}% sampai ${PERSEN_MAKS}%.`);
  const jumlah = { T: 0, B: 0, P: 0 };
  let kurang = 0, tanpaSumber = 0, induk = '';
  const baris = analisis.baris.filter((b) => b[1] || b[4] !== null).map((mentah) => {
    const b = bacaBaris(mentah);
    if (b.koef === null) { induk = b.nama; return { ...b, kunci: null, data: null, jumlah: null }; }
    // "Beton" di bawah "Tutup Beton Bertulang" bukan "Beton" di analisis lain, jadi nama induknya ikut.
    b.namaHarga = b.sub ? `${induk}: ${b.nama}` : b.nama;
    const kunci = kunciHarga(b.namaHarga, b.satuan), data = Object.hasOwn(harga, kunci) ? harga[kunci] : null;
    if (!data) { kurang += 1; return { ...b, kunci, data: null, jumlah: null }; }
    if (!data.sumber || !data.tanggal) tanpaSumber += 1;
    const nilai = bulat(b.koef * tanpaPpn(data, pajak), 2);
    if (b.bagian in jumlah) jumlah[b.bagian] = bulat(jumlah[b.bagian] + nilai, 2);
    return { ...b, kunci, data, jumlah: nilai };
  });
  const lengkap = !kurang && !analisis.ragu && baris.some((b) => b.koef !== null);
  const dasar = lengkap ? bulat(jumlah.T + jumlah.B + jumlah.P, 2) : null;
  const umum = lengkap ? bulat((dasar * persen) / 100, 2) : null;
  return { baris, jumlah, kurang, tanpaSumber, dasar, umum, total: lengkap ? bulat(dasar + umum, 2) : null };
}

/** "1.250.000,50" atau "1250000" menjadi angka; null bila bukan harga yang sah. */
export function bacaHarga(teks) {
  const t = String(teks).replace(/rp\.?/i, '').replace(/\s/g, '');
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(t)) return null;
  const n = Number(t.replace(/\./g, '').replace(',', '.'));
  return n > 0 && n < 1e12 ? n : null;
}
