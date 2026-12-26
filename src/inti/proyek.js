/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Berkas proyek (.json): disimpan pengguna, lalu dibuka lagi untuk melanjutkan pekerjaan di perangkat mana pun.
import { BIDANG } from './bidang.js';
import { pisahRujukan } from './rujukan.js';
import { JAM_AWAL, JAM_MAKS, JAM_MIN, kunciHarga, PERSEN_MAKS, PERSEN_MIN } from './harga.js';
import { barisHitung, itemBaru, judulBaru, TINGKAT_MAKS, UKURAN } from './rab.js';

const JENIS = 'laporan-estimasi/proyek', VERSI = 7; // 1: tanpa RAB; 2: tanpa tanda PPN di harga dasar; 3: tanpa tanda AHSP otomatis; 4: Cipta Karya saja; 5: jam kerja selalu 7; 6: tanpa setelan PPN harga daftar
const BARIS_MAKS = 3000, HITUNG_MAKS = 500, PAJAK_AWAL = 11;
// Harga daftar Sulawesi Selatan menyebut "pajak" tanpa jenisnya (Pergub 10/2025 Pasal 3 ayat 2). Keputusan pemilik (26-12-2026): awalnya dianggap belum termasuk PPN.
const DAFTAR_PPN_AWAL = false;
// ppn: harga sudah termasuk PPN (tidak ada: belum ditentukan); ketik: diketik pengguna; tertinggal: tidak ada di sumber harga yang baru
const TANDA = ['ppn', 'ketik', 'tertinggal'];
const teks = (v, maks) => { if (v === undefined) return ''; if (typeof v !== 'string' || v.length > maks) throw new Error('berkas-rusak'); return v; };
const tanggal = (v) => { if (!/^(\d{4}-\d{2}-\d{2})?$/.test(teks(v, 10))) throw new Error('berkas-rusak'); return v || ''; };

export const proyekBaru = (hariIni) => ({ nama: '', persen: PERSEN_MIN, sumber: '', tanggal: hariIni, wilayah: 'Sulawesi Selatan', harga: {}, pajak: PAJAK_AWAL, daftarPpn: DAFTAR_PPN_AWAL, jam: JAM_AWAL, rab: [], ahsp: {} });

/** @param disimpan waktu ISO saat berkas dibuat, supaya berkas lama dan baru bisa dibedakan */
export function buatBerkas(p, disimpan) {
  const dipakai = new Set(p.rab.map((b) => b.ahsp).filter(Boolean));
  return { jenis: JENIS, versi: VERSI, disimpan, ...p, harga: Object.values(p.harga), ahsp: Object.values(p.ahsp).filter((a) => dipakai.has(a.kode)) };
}

/** Salinan analisis yang disimpan bersama proyek, supaya data AHSP yang diperbarui tidak mengubah RAB lama. */
export const salinAhsp = ({ kode, nama, satuan, hal, pdf, baris, bidang }) => ({ kode, ...(bidang ? { bidang } : {}), nama, satuan, hal: Number(hal) || null, pdf: pdf ?? null, baris: baris.filter((b) => b[0]).map(([bagian, n, kd, s, koef, tertulis, sub, ket]) => [bagian, n, kd ?? '', s ?? '', koef, tertulis ?? '', sub ? 1 : 0, ket ?? '']) });

const rusak = () => { throw new Error('berkas-rusak'); };
const angka = (v, maks = 1e12) => (v === null || v === undefined ? null : Number.isFinite(v) && v >= 0 && v < maks ? v : rusak());
const larik = (v, maks) => (Array.isArray(v) && v.length <= maks ? v : rusak());

function bacaAhsp(daftar) {
  const ahsp = {};
  for (const a of larik(daftar, BARIS_MAKS)) {
    if (!a || !/^[\w.]{1,40}$/.test(a.kode) || a.ragu || (a.bidang !== undefined && !Object.hasOwn(BIDANG, a.bidang))) rusak();
    const baris = larik(a.baris, 300).map((b) => {
      const [bagian, nama, kode, satuan, koef, tertulis, sub, ket] = larik(b, 8);
      if (!['T', 'B', 'P'].includes(bagian)) rusak();
      return [bagian, teks(nama, 600), teks(kode ?? '', 60), teks(satuan ?? '', 40), angka(koef), teks(tertulis ?? '', 40), sub ? 1 : 0, teks(ket ?? '', 600)];
    });
    ahsp[a.kode] = { kode: a.kode, ...(a.bidang ? { bidang: a.bidang } : {}), nama: teks(a.nama, 1000), satuan: teks(a.satuan, 40), hal: angka(a.hal), pdf: angka(a.pdf), baris };
  }
  return ahsp;
}

function bacaRab(daftar, ahsp) {
  const id = new Set();
  return larik(daftar, BARIS_MAKS).map((b) => {
    if (!b || !Number.isSafeInteger(b.id) || b.id < 1 || id.has(b.id)) rusak();
    id.add(b.id);
    if (b.jenis === 'judul') return Number.isInteger(b.tingkat) && b.tingkat >= 0 && b.tingkat <= TINGKAT_MAKS ? judulBaru(b.id, teks(b.uraian, 500), b.tingkat) : rusak();
    if (b.jenis !== 'item' || (b.ahsp && !Object.hasOwn(ahsp, b.ahsp))) rusak();
    const hitung = larik(b.hitung, HITUNG_MAKS).map((h) => {
      if (!h || ![1, -1].includes(h.tanda) || !(h.dari === null || Number.isSafeInteger(h.dari))) rusak();
      return barisHitung({ uraian: teks(h.uraian, 500), tanda: h.tanda, dari: h.dari, ...Object.fromEntries(UKURAN.map((k) => [k, angka(h[k])])) });
    });
    // Berkas lama menyimpan nama AHSP beserta rujukannya; nama yang sudah disunting tidak disentuh.
    const resmi = b.ahsp && ahsp[b.ahsp].nama, uraian = teks(b.uraian, 500);
    return itemBaru(b.id, { uraian: resmi && uraian === resmi.slice(0, 500) ? pisahRujukan(resmi).nama.slice(0, 500) : uraian, satuan: teks(b.satuan, 40), volume: angka(b.volume), harga: angka(b.harga) || null, ahsp: b.ahsp || null, sendiri: b.sendiri === true, hitung, ...(b.ahsp && b.otomatis === true ? { otomatis: true } : {}) });
  });
}

/** Berkas versi 5 menulis upah per jam dari daftar wilayah sebagai "Rp150.000/Orang / Hari ÷ 7", tanpa mencatat upah hariannya. */
function harianLama(h) {
  const m = /, Rp([\d.]+(?:,\d+)?)\/[^÷]* ÷ 7$/.exec(h.sumber);
  if (!m || h.satuan !== 'OJ') return {};
  return { harian: Number(m[1].replace(/\./g, '').replace(',', '.')), sumber: `${h.sumber} jam` };
}

/** Baca berkas proyek; melempar Error 'bukan-proyek', 'versi-baru', atau 'berkas-rusak'. */
export function bacaBerkas(isi) {
  if (!isi || isi.jenis !== JENIS) throw new Error('bukan-proyek');
  if (isi.versi > VERSI) throw new Error('versi-baru');
  if (![1, 2, 3, 4, 5, 6, VERSI].includes(isi.versi) || !Array.isArray(isi.harga) || !(isi.persen >= PERSEN_MIN && isi.persen <= PERSEN_MAKS)) throw new Error('berkas-rusak');
  const harga = {};
  for (const h of isi.harga) {
    if (!h || !teks(h.nama, 600) || !(Number.isFinite(h.harga) && h.harga > 0 && h.harga < 1e12)) throw new Error('berkas-rusak');
    harga[kunciHarga(h.nama, teks(h.satuan, 40))] = { nama: h.nama, satuan: h.satuan ?? '', harga: h.harga, sumber: teks(h.sumber, 200), tanggal: tanggal(h.tanggal), wilayah: teks(h.wilayah, 200), ...(angka(h.harian) ? { harian: h.harian } : isi.versi === 5 ? harianLama(h) : {}), ...Object.fromEntries(TANDA.filter((k) => typeof h[k] === 'boolean').map((k) => [k, h[k]])) };
  }
  const ahsp = bacaAhsp(isi.ahsp ?? []), rab = bacaRab(isi.rab ?? [], ahsp), pajak = angka(isi.pajak ?? PAJAK_AWAL, 100.01), jam = angka(isi.jam ?? JAM_AWAL, JAM_MAKS + 0.01);
  const daftarPpn = isi.daftarPpn ?? DAFTAR_PPN_AWAL;
  if (!(jam >= JAM_MIN) || typeof daftarPpn !== 'boolean') rusak();
  const disimpan = typeof isi.disimpan === 'string' && !Number.isNaN(Date.parse(isi.disimpan)) ? isi.disimpan : null;
  return { proyek: { nama: teks(isi.nama, 200), persen: isi.persen, sumber: teks(isi.sumber, 200), tanggal: tanggal(isi.tanggal), wilayah: teks(isi.wilayah, 200), harga, pajak, daftarPpn, jam, rab, ahsp }, disimpan };
}

export function namaBerkas(p, disimpan) {
  const nama = p.nama.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'proyek';
  return `${nama}-${disimpan.slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}.json`;
}
