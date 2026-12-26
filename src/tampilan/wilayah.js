/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Isian harga dasar yang sama di layar RAB dan layar Harga dasar: bilah pengisi, sel harga, usulan harga wilayah, dan asalnya.
import { bacaHarga, JAM_AWAL, tanpaPpn } from '../inti/harga.js';
import { hargaPerlu } from '../inti/rab.js';
import { bedaSetelan, jadikanHarga, kenaPpn, siapkanWilayah, usulkanHarga, ZONA, ZONA_AWAL } from '../inti/wilayah.js';
import { el } from './elemen.js';
import { angka, jumlah, rupiah, t, tanggal } from './teks.js';

const KUNCI_ZONA = 'estimasi:zona';
const bacaZona = () => { try { const z = Number(localStorage.getItem(KUNCI_ZONA)); return ZONA.includes(z) ? z : ZONA_AWAL; } catch { return ZONA_AWAL; } };
let wilayah = null, gagal = false, meminta = null, zona = bacaZona(), ingatan = new Map();

export const asalHarga = (d) => (d.sumber ? [d.sumber, d.tanggal && tanggal(d.tanggal), d.wilayah].filter(Boolean).join(' · ') : t('belum-sumber'));
export const asalKetikan = ({ sumber, tanggal: tgl, wilayah: daerah }) => ({ sumber: sumber.trim(), tanggal: tgl, wilayah: daerah.trim() });

/** Muat daftar harga wilayah sekali; `selesai` dipanggil bila layar perlu digambar ulang. */
export function muatWilayah(selesai) {
  if (wilayah) return;
  meminta ??= fetch('./harga-sulsel-2026.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => { wilayah = siapkanWilayah(d); gagal = false; }, () => { gagal = true; }).finally(() => { meminta = null; });
  meminta.then(selesai);
}
export const daftarWilayah = () => wilayah;
export const zonaKini = () => zona;
export function gantiZona(z) {
  zona = z;
  ingatan = new Map();
  try { localStorage.setItem(KUNCI_ZONA, String(z)); } catch { /* tetap berlaku sampai halaman ditutup */ }
}
function usulan(h, jam) {
  const kunci = `${jam}|${h.kunci}`;
  if (!ingatan.has(kunci)) ingatan.set(kunci, usulkanHarga(wilayah, h, zona, jam));
  return ingatan.get(kunci);
}

/* Perubahan harga. Objek harga selalu diganti, tidak pernah diubah di tempat, supaya bisa diurungkan. */

/** @returns harga proyek yang baru; null bila teksnya bukan harga yang sah. Teks kosong menghapus harganya. */
export function hargaDiketik(proyek, { kunci, nama, satuan }, teks) {
  if (!teks.trim()) { const { [kunci]: _, ...sisa } = proyek.harga; return sisa; }
  const n = bacaHarga(teks);
  if (n === null) return null;
  const lama = proyek.harga[kunci]; // membetulkan ketikan sendiri tidak melepas tanda PPN-nya
  return lama?.harga === n ? proyek.harga : { ...proyek.harga, [kunci]: { nama, satuan, harga: n, ...asalKetikan(proyek), ketik: true, ...(lama?.ketik && lama.ppn ? { ppn: true } : {}) } };
}
/** Sumber yang baru ditulis juga berlaku bagi harga ketikan yang belum punya sumber. */
export function hargaBersumber(proyek) {
  const asal = asalKetikan(proyek);
  return asal.sumber ? Object.fromEntries(Object.entries(proyek.harga).map(([k, d]) => [k, d.sumber ? d : { ...d, ...asal }])) : proyek.harga;
}
/** Tandai harga sudah termasuk PPN atau tidak. */
export const hargaBertanda = (proyek, kunci, ppn) => ({ ...proyek.harga, ...Object.fromEntries(kunci.map((k) => [k, { ...proyek.harga[k], ppn }])) });
/** Harga dari usulan ke-i untuk satu harga dasar. */
export const hargaUsulan = (proyek, h, i) => ({ ...proyek.harga, [h.kunci]: jadikanHarga(wilayah, h, usulan(h, proyek.jam).calon[i], proyek.daftarPpn) });
/** Semua harga kosong yang nama dan satuannya sama persis dengan daftar. */
export function hargaPasti(proyek) {
  const isi = wilayah ? hargaPerlu(proyek).filter((h) => !h.data && usulan(h, proyek.jam).status === 'pasti') : [];
  return { n: isi.length, harga: { ...proyek.harga, ...Object.fromEntries(isi.map((h) => [h.kunci, jadikanHarga(wilayah, h, usulan(h, proyek.jam).calon[0], proyek.daftarPpn)])) }, sumber: wilayah?.sumber };
}

/* Gambar. Kejadiannya ditangani di induk lewat atribut data-aksi dan data-k. */

/** Satuan orang-jam: upahnya bisa dihitung dari upah harian. */
const perJam = (h) => h.bagian === 'T' && /^(oj|jam)$/i.test(h.satuan);
/** Isian jam kerja per hari, hanya bila ada upah per jam di proyek ini. */
const isianJam = ({ jam }, layar) => el('p', {}, el('label', {}, `${t('jam-kerja')} `, el('input', { id: `${layar}-jam`, class: 'jam', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-aksi': 'jam', value: angka(jam) })), ` ${t('jam-ket')}`, jam === JAM_AWAL ? '' : ` ${t('jam-beda', { n: angka(jam) })}`);

/** Setelan proyek: apakah harga daftar wilayah sudah termasuk PPN. Harga yang tandanya berbeda disebutkan dan bisa disamakan. */
export function setelanPpn(proyek, layar, perlu = hargaPerlu(proyek)) {
  const beda = bedaSetelan(proyek, perlu).length;
  return el('div', { class: 'setelan-ppn' },
    el('label', { class: 'centang' }, el('input', { type: 'checkbox', id: `${layar}-daftar-ppn`, 'data-aksi': 'daftar-ppn', checked: proyek.daftarPpn }), ` ${t('daftar-ppn')}`),
    el('small', {}, t(!proyek.daftarPpn ? 'daftar-ppn-tidak' : proyek.pajak > 0 ? 'daftar-ppn-ya' : 'daftar-ppn-nol')),
    beda ? el('p', { class: 'beri-tahu perlu', id: `${layar}-beda-ppn` }, t('ppn-beda', { n: jumlah(beda) }), ' ', el('button', { type: 'button', class: 'tombol', 'data-aksi': 'samakan-ppn' }, t('ppn-samakan'))) : '');
}

/** Bilah di atas tabel: berapa yang kosong, isi sekaligus, lalu lengkapi sisanya. `layar` awalan id-nya. */
export function susunBilah(proyek, layar, perlu = hargaPerlu(proyek)) {
  const kosong = perlu.filter((h) => !h.data).length, { n } = hargaPasti(proyek);
  return el('div', {},
    el('div', { class: 'bilah-isi' },
      el('strong', { id: `${layar}-kemajuan` }, t('harga-kemajuan', { a: jumlah(perlu.length - kosong), b: jumlah(perlu.length) })),
      n ? el('button', { type: 'button', class: 'tombol utama', id: `${layar}-pasti`, 'data-aksi': 'harga-pasti' }, t('harga-pasti', { n: jumlah(n) })) : '',
      kosong > n ? el('button', { type: 'button', class: `tombol ${n ? '' : 'utama'}`, id: `${layar}-lengkapi`, 'data-aksi': 'harga-lengkapi' }, t(n ? 'harga-lengkapi' : 'harga-lengkapi-sisa', { n: jumlah(kosong - n) })) : ''),
    kosong && wilayah ? el('p', {}, `${wilayah.sumber}, `,
      el('select', { 'data-aksi': 'zona', 'aria-label': t('wilayah-zona') }, ZONA.map((z) => el('option', { value: String(z), selected: z === zona }, t('zona', { n: z })))), ` ${t(proyek.daftarPpn ? 'wilayah-ingat-ppn' : 'wilayah-ingat')}`) : '',
    perlu.some(perJam) ? isianJam(proyek, layar) : '',
    layar === 'harga' && perlu.length ? setelanPpn(proyek, layar, perlu) : '',
    kosong && gagal ? el('p', { class: 'perlu' }, t('wilayah-gagal')) : '');
}

const tulisan = (c) => `${[c.baris[1], c.baris[2]].filter(Boolean).join(', ')} · Rp${rupiah(c.asli)}/${c.baris[3]}`;
const alasan = (c) => (c.alasan.length ? c.alasan.map((k) => t(`w-${k}`)) : [t('w-pasti')]).join('. ');

/** Sel harga; `tambahan` menandai letaknya di layar yang memakainya. */
export const selHarga = (h, tambahan = {}) => el('td', { class: 'k-harga' }, el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-k': 'dasar', 'data-kunci': h.kunci, 'data-asal': h.data ? rupiah(h.data.harga) : '', 'aria-label': `${t('harga-satuan')}: ${h.nama}, ${h.satuan}`, value: h.data ? rupiah(h.data.harga) : '', ...tambahan }));

/** Usulan pertama boleh dipakai sekali tekan hanya bila bukan sekadar mirip namanya dan pilihan lainnya tidak jauh berbeda harganya. */
function bolehLangsung(calon) {
  const h = calon.map((c) => c.harga);
  return !calon[0].alasan.includes('mirip') && Math.max(...h) <= 1.5 * Math.min(...h);
}
/** Asal harga yang sudah terisi, atau usulan dari daftar wilayah yang tinggal ditekan. */
export function selAsal(h, { pajak, jam }) {
  if (h.data) return el('td', { class: 'k-asal' }, el('small', { class: h.data.sumber ? null : 'perlu' }, asalHarga(h.data)),
    h.data.tertinggal ? el('small', { class: 'perlu' }, t('tertinggal')) : '',
    kenaPpn(h.bagian) ? el('label', { class: 'centang' }, el('input', { type: 'checkbox', 'data-aksi': 'ppn', 'data-kunci': h.kunci, checked: Boolean(h.data.ppn), 'aria-label': `${t('termasuk-ppn')}: ${h.nama}` }), ` ${t('termasuk-ppn')}${h.data.ppn && pajak ? `, ${t('dihitung-tanpa', { h: rupiah(tanpaPpn(h.data, pajak)) })}` : ''}`) : '');
  if (!wilayah) return el('td', { class: 'k-asal' }, el('small', {}, '–'));
  const { calon } = usulan(h, jam), [satu, ...lain] = calon;
  if (!satu) return el('td', { class: 'k-asal' }, el('small', {}, t('wilayah-tidak')));
  if (!bolehLangsung(calon)) return el('td', { class: 'k-asal' }, el('div', { class: 'usul pilih-dulu' }, el('select', { 'data-aksi': 'pilih-usulan', 'data-kunci': h.kunci, 'aria-label': t('wilayah-untuk', { nama: h.nama }) }, el('option', { value: '' }, t('usulan-pilih', { n: calon.length })), calon.map((c, i) => el('option', { value: String(i) }, `Rp${rupiah(c.harga)} · ${tulisan(c)}`))), el('small', {}, `${alasan(satu)}.`)));
  return el('td', { class: 'k-asal' }, el('div', { class: 'usul' },
    el('button', { type: 'button', class: 'pakai', 'data-aksi': 'pakai-usulan', 'data-kunci': h.kunci, 'data-i': 0, 'aria-label': `${t('wilayah-pakai', { h: rupiah(satu.harga) })}: ${h.nama}` }, t('wilayah-pakai', { h: rupiah(satu.harga) })),
    el('small', { title: `PDF ${satu.hal}` }, `${tulisan(satu)}. ${alasan(satu)}.`),
    lain.length ? el('select', { 'data-aksi': 'pilih-usulan', 'data-kunci': h.kunci, 'aria-label': t('wilayah-untuk', { nama: h.nama }) }, el('option', { value: '' }, t('usulan-lain', { n: lain.length })),
      lain.map((c, i) => el('option', { value: String(i + 1) }, `Rp${rupiah(c.harga)} · ${tulisan(c)}`))) : ''));
}
