/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Sheet terakhir di setiap .xlsx: asal berkas, larangan jual beli, dan hal yang harus diperiksa pemakainya. Tidak diacu rumus mana pun.
import { BIDANG, bidangAnalisis, EDARAN } from './bidang.js';

export const NAMA_SHEET = 'Disclaimer';
const SUMBER_MAKS = 8;
const PASAL = [
  ['Tidak boleh diperjualbelikan', 'Berkas ini dan susunan templatnya tidak boleh dijual atau dibeli sebagai produk. Memakainya untuk penawaran, kontrak, dan pekerjaan dengan klien diperbolehkan.'],
  ['Alat bantu, bukan dokumen resmi', 'Aplikasi pembuat berkas ini bukan produk Kementerian Pekerjaan Umum atau pemerintah daerah, dan tidak diperiksa atau disahkan oleh mereka.'],
  ['Dokumen resmi yang berlaku', 'AHSP dan harga disalin dari PDF resmi dengan bantuan program, jadi bisa ada yang salah baca. Bila berbeda, ikuti surat edaran atau peraturan aslinya. Nomor halamannya tercantum supaya mudah dicocokkan.'],
  ['Harga wilayah bukan harga pasar', 'Harga dari peraturan daerah adalah harga tertinggi, bukan harga toko. Harga itu dianggap belum termasuk PPN kecuali ditandai "Termasuk PPN"; pastikan sesuai dengan proyek Anda.'],
  ['Keputusan akhir di tangan pemakai', 'Pasangan AHSP, termasuk yang otomatis, adalah usulan. Periksa lingkup pekerjaan, satuan, volume, dan harga sebelum berkas dipakai untuk penawaran, kontrak, atau pembayaran.'],
  ['Tanpa jaminan', 'Berkas disediakan apa adanya. Sejauh diizinkan hukum, pembuat aplikasi tidak menanggung kerugian yang timbul dari pemakaian aplikasi atau berkas ini.'],
];

/** Sumber tanpa rincian barisnya: "Pergub ..., hal. PDF 12: Semen, ..." menjadi "Pergub ...". */
const sumberHarga = (harga) => {
  const s = [...new Set(harga.map((h) => (h.sumber ? h.sumber.replace(/, hal\. PDF .*$/s, '') : 'Harga tanpa sumber')))];
  return s.length > SUMBER_MAKS ? [...s.slice(0, SUMBER_MAKS), `dan ${s.length - SUMBER_MAKS} sumber lain di sheet Harga Dasar`] : s;
};

/**
 * @param analisis analisis yang ada di berkas
 * @param harga harga dasar yang dipakai analisis itu
 * @param info { versi, tanggal } saat diunduh
 */
export function lembarPenafian(analisis, harga, { versi, tanggal } = {}) {
  const baris = (nama, isi) => [{ g: 'grup', v: nama }, { g: 'teks', v: isi }], lampiran = [...new Set(analisis.map(bidangAnalisis))].map((b) => `Lampiran ${BIDANG[b].lampiran} (${BIDANG[b].nama})`);
  return { nama: NAMA_SHEET, kolom: [32, 88], baris: [
    [{ g: 'judul', v: 'DISCLAIMER' }], [{ g: 'ket', v: 'Bacalah sebelum memakai atau membagikan berkas ini.' }],
    baris('Dibuat dengan', `Laporan-Estimasi${versi ? ` v${versi}` : ''} dari asaiko.work (app.asaiko.work/estimate)`),
    ...(tanggal ? [baris('Tanggal diunduh', tanggal)] : []),
    baris('AHSP', lampiran.length ? `${EDARAN}, ${lampiran.join(' dan ')}` : 'Tidak ada analisis di berkas ini'),
    baris('Sumber harga', harga.length ? sumberHarga(harga).join('; ') : 'Belum ada harga dasar'),
    ...PASAL.map(([nama, isi]) => baris(nama, isi)),
  ] };
}
