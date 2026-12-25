/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// RAB sebagai deretan baris seperti lembar kerja: baris judul (tingkat 0 sampai 2) dan baris item.
import { bacaAngka, tebakFormat } from './angka.js';
import { bulat, nomorJudul } from './ekspor.js';
import { BAGIAN, hitung, kunciHarga, sesuaikanJam } from './harga.js';
import { rapikan } from './teks.js';

export const TINGKAT_MAKS = 2;
export const UKURAN = ['jumlah', 'p', 'l', 't'];

export const judulBaru = (id, uraian = '', tingkat = 0) => ({ id, jenis: 'judul', tingkat, uraian });
export const itemBaru = (id, isi = {}) => ({ id, jenis: 'item', uraian: '', satuan: '', volume: null, harga: null, ahsp: null, sendiri: false, hitung: [], ...isi });
export const barisHitung = (isi = {}) => ({ uraian: '', tanda: 1, jumlah: null, p: null, l: null, t: null, dari: null, ...isi });
/** Id yang sudah dihapus tetapi masih diacu tidak dipakai lagi, supaya volumenya tidak diam-diam mengacu ke item baru. */
export const idBaru = (rab) => rab.reduce((m, b) => Math.max(m, b.id, ...(b.hitung ?? []).map((h) => h.dari ?? 0)), 0) + 1;

/** m1, m’, dan m' sama, begitu pula buah, bh, dan unit; m sengaja dibedakan karena lampiran memakai keduanya. */
export const satuanSama = (a, b) => { const r = (s) => rapikan(s).replace(/^m1$/, "m'").replace(/^(bh\.?|unit)$/, 'buah').replace(/²/g, '2').replace(/³/g, '3'); return r(a) === r(b); };

/**
 * Volume semua item. Baris hitungan: tanda × jumlah × p × l × t, kolom kosong tidak ikut dikali;
 * `dari` mengambil volume item lain (urugan kembali = galian × faktor di kolom jumlah).
 * @returns Map id → { nilai, baris: [nilai|null], galat: null|'putar'|'hilang'|'negatif' }
 */
export function hitungVolume(rab) {
  const item = new Map(rab.filter((b) => b.jenis === 'item').map((b) => [b.id, b])), hasil = new Map(), jalan = new Set();
  const satu = (id) => {
    if (hasil.has(id)) return hasil.get(id);
    const b = item.get(id);
    if (!b.hitung.length) { const r = { nilai: b.volume, baris: [], galat: null }; hasil.set(id, r); return r; }
    jalan.add(id);
    let total = 0, galat = null, ada = false, tunggu = false;
    const baris = b.hitung.map((h) => {
      let kali = h.tanda, isi = false;
      for (const k of UKURAN) if (h[k] !== null) { kali *= h[k]; isi = true; }
      if (h.dari !== null) {
        if (jalan.has(h.dari)) { galat = 'putar'; return null; }
        if (!item.has(h.dari)) { galat = 'hilang'; return null; }
        const s = satu(h.dari);
        if (s.galat) galat = s.galat;
        if (s.galat || s.nilai === null) { tunggu = true; return null; } // jangan menjumlah sebagian
        kali *= s.nilai;
        isi = true;
      }
      if (!isi) return null;
      ada = true;
      total += kali;
      return bulat(kali, 6);
    });
    jalan.delete(id);
    if (!galat && total < -1e-9) galat = 'negatif';
    const r = { nilai: ada && !galat && !tunggu ? bulat(Math.max(total, 0), 3) : null, baris, galat };
    hasil.set(id, r);
    return r;
  };
  for (const id of item.keys()) satu(id);
  return hasil;
}

/** Harga satuan sebuah item: dari AHSP bila dipilih, kalau tidak dari harga yang diketik. `sudah` menyimpan analisis yang dipakai berulang. */
function hargaItem(b, proyek, sudah) {
  if (!b.ahsp) return { harga: b.harga, kurang: 0 };
  if (!sudah.has(b.ahsp)) { const h = hitung(proyek.ahsp[b.ahsp], proyek.harga, proyek.persen, proyek.pajak); sudah.set(b.ahsp, { harga: h.total, kurang: h.kurang }); }
  return sudah.get(b.ahsp);
}

export function hitungRab(proyek) {
  const { rab } = proyek, volume = hitungVolume(rab), jumlahJudul = new Map(), sudah = new Map(), nomor = [0, 0, 0], induk = [null, null, null];
  let nItem = 0, total = 0, belum = 0, kini = null;
  const baris = rab.map((b) => {
    if (b.jenis === 'judul') {
      nomor[b.tingkat] += 1;
      for (let i = b.tingkat + 1; i <= TINGKAT_MAKS; i += 1) { nomor[i] = 0; induk[i] = null; }
      induk[b.tingkat] = b.id;
      kini = b.tingkat;
      nItem = 0;
      jumlahJudul.set(b.id, 0);
      return { ...b, no: nomorJudul(b.tingkat, nomor[b.tingkat] - 1) };
    }
    nItem += 1;
    const v = volume.get(b.id), { harga, kurang } = hargaItem(b, proyek, sudah), a = b.ahsp ? proyek.ahsp[b.ahsp] : null;
    const jumlah = v.nilai === null || harga === null ? null : bulat(v.nilai * harga, 2);
    if (jumlah === null) belum += 1;
    else {
      total = bulat(total + jumlah, 2);
      if (kini !== null) for (let i = 0; i <= kini; i += 1) if (induk[i] !== null) jumlahJudul.set(induk[i], bulat(jumlahJudul.get(induk[i]) + jumlah, 2));
    }
    return { ...b, no: String(nItem), vol: v, hargaSatuan: harga, jumlah, kurang, bedaSatuan: a && b.satuan && !satuanSama(a.satuan, b.satuan) ? a.satuan : null };
  });
  for (const b of baris) if (b.jenis === 'judul') b.jumlah = jumlahJudul.get(b.id);
  const ppn = bulat((total * proyek.pajak) / 100, 2);
  return { baris, total, ppn, akhir: bulat(total + ppn, 2), belum };
}

/** Yang akan salah dibaca Impor RAB Laporan-Proyek: kunci teks dan nama judulnya, atau null. Item yang belum lengkap dilaporkan lewat `belum`. */
export function halanganImpor(hasil) {
  const judul = hasil.baris.filter((b) => b.jenis === 'judul'), total = judul.find((b) => /^(sub\s*-?\s*total|total|jumlah|grand\s*total|ppn\b|pembulatan|dibulatkan|terbilang)/i.test(b.uraian));
  if (total) return { kunci: 'impor-total', nama: total.uraian };
  return judul.filter((b) => b.tingkat === 0).length > 20 ? { kunci: 'impor-banyak', nama: '' } : null;
}

/* Tempelan dari lembar kerja */

/** Teks papan klip menjadi larik sel; sel berkutip boleh berisi baris baru. */
export function pecahTempelan(teks) {
  const baris = [[]];
  let sel = '', kutip = false, i = 0;
  const s = teks.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  const tutup = () => { baris[baris.length - 1].push(sel.replace(/\s+/g, ' ').trim()); sel = ''; };
  for (; i < s.length; i += 1) {
    const c = s[i];
    if (kutip) { if (c === '"') { if (s[i + 1] === '"') { sel += '"'; i += 1; } else kutip = false; } else sel += c; }
    else if (c === '"' && sel === '' && /"(\t|\n|$)/.test(s.slice(i + 1))) kutip = true;
    else if (c === '\t') tutup();
    else if (c === '\n') { tutup(); baris.push([]); }
    else sel += c;
  }
  tutup();
  return baris.filter((b) => b.some(Boolean));
}

const GAYA = [[/^[IVX]+$/, 'romawi'], [/^[A-Z]$/, 'huruf'], [/^\d+$/, 'angka'], [/^(\d+|[A-Z]|[IVX]+)(\.(\d+|[A-Z]|[IVX]+|[a-z]))+$/, 'titik']];
export const gaya = (s) => { const t = s.replace(/[.)]+$/, ''); return GAYA.find(([p]) => p.test(t))?.[1] || null; };

/**
 * Baris dari Excel: [No], Uraian, Satuan, Volume, [Harga Satuan], [Jumlah]. Kolom No dikenali dari isinya.
 * Baris yang hanya berisi uraian menjadi judul; tingkatnya mengikuti urutan munculnya gaya nomor.
 * @returns { baris, format, dilewati } dengan `baris` tanpa id
 */
export function bacaTempelanRab(sel) {
  const lebar = Math.max(...sel.map((b) => b.length)), berisi = sel.filter((b) => b[0]);
  const adaNo = lebar >= 3 && sel.some((b) => b[1]) && berisi.every((b) => gaya(b[0]) || /^(no\.?|nomor)$/i.test(b[0]));
  const data = sel.map((b) => ({ no: adaNo ? b[0] : '', isi: adaNo ? b.slice(1) : b }));
  const fmt = tebakFormat(data.flatMap((d) => d.isi.slice(2, 4))), urutan = [], baris = [];
  let dilewati = 0;
  for (const { no, isi } of data) {
    const [uraian = '', satuan = '', vol = '', hrg = ''] = isi;
    if (!uraian || /^(uraian|jenis pekerjaan)/i.test(uraian) || (!satuan && /^(sub\s*-?\s*total|total|jumlah|grand\s*total|ppn\b|pembulatan|dibulatkan|terbilang)/i.test(uraian))) { dilewati += 1; continue; }
    if (lebar >= 2 && !satuan && !vol) {
      const g = gaya(no) || 'tanpa';
      if (!urutan.includes(g)) urutan.push(g);
      baris.push(judulBaru(0, uraian, Math.min(urutan.indexOf(g), TINGKAT_MAKS)));
    } else baris.push(itemBaru(0, { uraian, satuan, volume: bacaAngka(vol, fmt), harga: bacaAngka(hrg, fmt) || null }));
  }
  return { baris, format: fmt, dilewati };
}

/** Baris backup volume dari Excel: Keterangan, Jumlah, Panjang, Lebar, Tinggi. */
export function bacaTempelanVolume(sel) {
  const fmt = tebakFormat(sel.flatMap((b) => b.slice(1, 5)));
  return { format: fmt, baris: sel.filter((b) => b[0] || b.slice(1, 5).some((x) => bacaAngka(x, fmt) !== null)).map((b) => {
    const kurang = b.slice(1, 5).some((x) => /^-\s*\d/.test(x || '')), n = (x) => bacaAngka((x || '').replace(/^-\s*/, ''), fmt);
    return barisHitung({ uraian: b[0], tanda: kurang ? -1 : 1, jumlah: n(b[1]), p: n(b[2]), l: n(b[3]), t: n(b[4]) });
  }) };
}

/* Harga dasar yang diperlukan semua item, masing-masing satu kali */

/** @returns [{ kunci, nama, satuan, bagian, data: harga tersimpan|null, dipakai: jumlah item RAB }], urut tenaga kerja, bahan, alat */
export function hargaPerlu(proyek) {
  const perlu = new Map(), item = new Map();
  for (const b of proyek.rab) if (b.ahsp) item.set(b.ahsp, (item.get(b.ahsp) || 0) + 1);
  for (const [kode, n] of item) {
    const sudah = new Set();
    for (const b of hitung(proyek.ahsp[kode], proyek.harga, proyek.persen, proyek.pajak).baris) {
      if (!b.kunci || sudah.has(b.kunci)) continue;
      sudah.add(b.kunci);
      if (!perlu.has(b.kunci)) perlu.set(b.kunci, { kunci: b.kunci, nama: b.namaHarga, satuan: b.satuan, bagian: b.bagian, data: b.data, dipakai: 0 });
      perlu.get(b.kunci).dipakai += n;
    }
  }
  return [...perlu.values()].sort((p, q) => BAGIAN.indexOf(p.bagian) - BAGIAN.indexOf(q.bagian) || p.nama.localeCompare(q.nama, 'id'));
}

/** Isi harga yang masih kosong dari proyek lain. Sumber dan tanggal lamanya ikut. */
export function ambilHarga(proyek, lain) {
  const kosong = hargaPerlu(proyek).filter((h) => !h.data), asal = sesuaikanJam(lain.harga, proyek.jam), isi = kosong.filter((h) => Object.hasOwn(asal, h.kunci));
  return { harga: Object.fromEntries(isi.map((h) => [h.kunci, { ...asal[h.kunci] }])), sisa: kosong.length - isi.length };
}

/**
 * Harga dari Excel: Uraian, Satuan, Harga, lalu boleh Sumber, Tanggal (2026-12-25), Wilayah, dan Termasuk PPN (Ya/Tidak), seperti sheet Harga Dasar.
 * @param termasukPpn dipakai untuk baris yang tidak menulis kolom Termasuk PPN
 * Hanya nama DAN satuan yang sama dengan harga yang diperlukan yang dipakai; sisanya dilaporkan.
 */
export function bacaTempelanHarga(sel, proyek, asal, termasukPpn = false) {
  const perlu = new Map(hargaPerlu(proyek).map((h) => [h.kunci, h])), fmt = tebakFormat(sel.map((b) => b[2] || '')), harga = {}, tidakCocok = [];
  for (const [nama = '', satuan = '', teks = '', sumber = '', tanggal = '', wilayah = '', ppn = ''] of sel) {
    const h = perlu.get(kunciHarga(nama, satuan)), n = bacaAngka(teks, fmt);
    if (!n) continue; // kepala tabel atau harga yang belum diisi
    if (!h) { tidakCocok.push(satuan ? `${nama} (${satuan})` : nama); continue; }
    const milik = sumber ? { sumber: sumber.slice(0, 200), tanggal: /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? tanggal : '', wilayah: wilayah.slice(0, 200) } : asal;
    const kena = /^ya$/i.test(ppn.trim()) || (!ppn.trim() && termasukPpn && h.bagian !== 'T');
    harga[h.kunci] = { nama: h.nama, satuan: h.satuan, harga: n, ...milik, ketik: false, ...(kena ? { ppn: true } : /^tidak$/i.test(ppn.trim()) ? { ppn: false } : {}) };
  }
  return { harga, format: fmt, tidakCocok };
}
