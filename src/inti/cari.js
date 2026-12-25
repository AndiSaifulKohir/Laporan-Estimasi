/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Pencarian analisis AHSP: semua kata harus cocok, di nama pekerjaan atau di bahan dan alatnya.
import { rapikan } from './teks.js';

// Sebutan di lapangan yang berbeda dari istilah di lampiran. Kata aslinya tetap ikut dicari.
const PADANAN = {
  pondasi: ['fondasi'], cor: ['beton', 'pengecoran'], ngecor: ['pengecoran'], besi: ['penulangan', 'tulangan'], pembesian: ['penulangan'],
  urug: ['urukan', 'timbunan'], urugan: ['urukan', 'timbunan'], gali: ['galian', 'penggalian'], galian: ['penggalian'], bongkar: ['pembongkaran'],
  hebel: ['bata ringan'], batako: ['bata beton', 'conblock'], dak: ['pelat', 'plat', 'slab'], plat: ['pelat', 'slab'], pelat: ['plat', 'slab'],
  closet: ['kloset'], kloset: ['closet'], wc: ['kloset', 'closet'], keran: ['kran'], kran: ['keran'],
  gypsum: ['gipsum'], gipsum: ['gypsum'], gipsun: ['gypsum'], plafond: ['plafon'], sakelar: ['saklar'], stopkontak: ['stop kontak'],
  lisplang: ['lisplank'], listplank: ['lisplank'], cat: ['pengecatan'], mengecat: ['pengecatan'], acian: ['pengacian'], plester: ['plesteran'],
  aluminium: ['alumunium'], alumunium: ['aluminium'], ubin: ['tegel'], bekesting: ['bekisting'], wiremesh: ['wire mesh'], kali: ['belah'],
};
const SATUAN = /^(m'|m|m2|m3|kg|buah|unit)$/;
const kata = (s) => rapikan(s).split(/[^a-z0-9.,'/"]+/).map((k) => k.replace(/^[.,/]+|[.,/]+$/g, '')).filter(Boolean);
const lepas = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Kata pendek atau angka harus utuh; kata lain cukup cocok di awal kata. */
function pola(k) {
  const utuh = k.length < 3 || /^\d/.test(k) || SATUAN.test(k);
  return new RegExp(`(?:^|[^a-z0-9])${lepas(k)}${utuh ? '(?![a-z0-9]|[.,/]\\d)' : ''}`);
}

export function siapkan(data) {
  return data.analisis.map((a) => ({
    a,
    nama: rapikan(a.nama),
    isi: rapikan(a.baris.map((b) => b[1]).join(' | ')),
    bab: a.kode.split('.').slice(0, /^(\d|BM\.)/.test(a.kode) ? 2 : 3).join('.'), // Cipta Karya "2.2", Sumber Daya Air "A.3.05", Bina Marga "BM.G"
  }));
}

/** @returns analisis yang cocok, paling dekat dulu. `bab`: "2" atau "2.2"; kosong = semua. */
export function cari(indeks, tanya, bab = '') {
  const q = rapikan(tanya);
  const dalam = bab ? indeks.filter((x) => x.bab === bab || x.bab.startsWith(`${bab}.`)) : indeks;
  if (!q) return dalam.map((x) => x.a);
  if (/^\d{1,2}(\.\w+)+\.?$/.test(q)) {
    const k = q.replace(/\.$/, '').replace(/\.([a-z])$/, '$1');
    const hasil = dalam.filter((x) => x.a.kode === k || x.a.kode.startsWith(`${k}.`) || x.a.kodeDaftar === k).map((x) => x.a);
    if (hasil.length || !dalam[0]?.a.kode.startsWith('BM.')) return hasil; // di Bina Marga angka "6.3" adalah mata pembayaran, tertulis di nama
  }
  if (/^(a\.\d+(\.\w+)*|bm\.[a-k](\.\d+[a-z]?)?|[b-k]\.\d+[a-z]?)\.?$/.test(q)) {
    const k = q.replace(/\.$/, '').replace(/^(?=[b-k]\.)/, 'bm.').replace(/^bm\.bm\./, 'bm.'), sama = (x) => x && (x.toLowerCase() === k || x.toLowerCase().startsWith(`${k}.`));
    return dalam.filter((x) => sama(x.a.kode) || sama(x.a.kodeDaftar)).map((x) => x.a);
  }
  const syarat = kata(q).map((k) => ({ asli: pola(k), lain: (PADANAN[k] || []).map(pola) }));
  if (!syarat.length) return [];
  const mauBongkar = /bongkar/.test(q), hasil = [];
  for (const x of dalam) {
    let nilai = 0;
    for (const s of syarat) {
      const n = s.asli.test(x.nama) ? 10 : s.lain.some((p) => p.test(x.nama)) ? 8 : s.asli.test(x.isi) ? 2 : s.lain.some((p) => p.test(x.isi)) ? 1 : 0;
      if (!n) { nilai = -1; break; }
      nilai += n;
    }
    if (nilai < 0) continue;
    if (x.nama.includes(q)) nilai += 5;
    if (!mauBongkar && /^(pem)?bongkar/.test(x.nama)) nilai -= 6; // yang dicari biasanya pekerjaan baru
    hasil.push([nilai, x.a]);
  }
  return hasil.sort((p, r) => r[0] - p[0]).map((h) => h[1]); // urutan lampiran dipertahankan untuk nilai yang sama
}
