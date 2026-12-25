/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Daftar item dari teks: satu pekerjaan per baris, satuan dan volume dikenali bila ditulis. Juga pembaca .csv.
import { bacaAngka, tebakFormat } from './angka.js';
import { itemBaru, judulBaru, pecahTempelan } from './rab.js';

const SATUAN = "m[123²³']?|kg|bh|buah|bj|unit|ls|lot|set|titik|ttk|ltr|liter|batang|btg|lbr|lembar|zak|sak|hari|bln|bulan|oh|pcs|org|orang|ton|pasang|psg|rit";
const ANGKA = '\\d[\\d.,]*';
const DEPAN = new RegExp(`^(${ANGKA})\\s*(${SATUAN})(?![\\w²³'])\\.?\\s+(?=\\S)`, 'i');
const BELAKANG = new RegExp(`^(.*?)(?:\\s*[,;:=|–—-]\\s*|\\s+|\\s*\\(\\s*)(?:(?:vol(?:ume)?\\.?\\s*[:=]?\\s*)?(${ANGKA})\\s*(${SATUAN})|(?:(${SATUAN})(?:\\s*[:=,;]\\s*|\\s+)(${ANGKA})))\\.?\\s*\\)?$`, 'i');
const HANYA_SATUAN = new RegExp(`^(.*?)\\s*(?:[,;|]\\s*|\\(\\s*)(${SATUAN})\\s*\\)?$`, 'i');
// "sedalam 2 m" dan "tebal 10 m" adalah ukuran pekerjaannya, bukan volumenya.
const UKURAN = /(?:\b(?:sedalam|kedalaman|dalam|setinggi|tinggi|lebar|tebal|panjang|jarak|bentang|diameter|ukuran|uk\.?|s\.?d\.?|[tplh]\s*=)|[x×>/<≥])\s*$/i;

function satuBaris(mentah) {
  let s = mentah.replace(/\s+/g, ' ').trim().replace(/^(?:[-•*–●▪]+\s*|(?:\d{1,3}|[a-z])[.)]\s+)/i, '');
  if (!s) return null;
  if (/:$/.test(s)) return { judul: s.replace(/\s*:$/, '') };
  let m = BELAKANG.exec(s);
  if (m && m[1] && !UKURAN.test(m[1])) return { uraian: m[1], volume: m[2] ?? m[5], satuan: m[3] ?? m[4] };
  m = DEPAN.exec(s);
  if (m) { s = s.slice(m[0].length); return { uraian: s, volume: m[1], satuan: m[2] }; }
  m = HANYA_SATUAN.exec(s);
  return m && m[1] ? { uraian: m[1], volume: '', satuan: m[2] } : { uraian: s, volume: '', satuan: '' };
}

/** @returns bentuk yang sama dengan bacaDaftar: { baris tanpa id, item, judul, dilewati, format } */
export function bacaTeks(teks) {
  const semua = teks.split(/\r\n?|\n/).map(satuBaris).filter(Boolean), format = tebakFormat(semua.map((b) => b.volume ?? ''));
  const besar = (s) => /^pekerjaan\b/i.test(s) && s === s.toUpperCase();
  const baris = semua.map((b) => (b.judul || (!b.volume && !b.satuan && besar(b.uraian)) ? judulBaru(0, (b.judul ?? b.uraian).slice(0, 500), 0) : itemBaru(0, { uraian: b.uraian.slice(0, 500), satuan: b.satuan, volume: bacaAngka(b.volume, format) })));
  const item = baris.filter((b) => b.jenis === 'item').length;
  return { baris, item, judul: baris.length - item, dilewati: [], format };
}

/** Isi .csv menjadi larik sel. Pemisahnya titik koma, tab, atau koma: yang paling banyak dan paling ajek. Null bila bukan tabel. */
export function pecahCsv(teks) {
  const baris = teks.split(/\r\n?|\n/).filter((b) => b.trim()).slice(0, 50), kutip = (b) => b.replace(/"(?:[^"]|"")*"/g, '');
  const nilai = [';', '\t', ','].map((p) => { const n = baris.map((b) => kutip(b).split(p).length - 1); return { p, ada: n.filter(Boolean).length / (baris.length || 1), n: Math.max(0, ...n) }; }).filter((x) => x.ada >= 0.6);
  if (!nilai.length) return null;
  const { p } = nilai.sort((a, b) => b.ada - a.ada || b.n - a.n)[0];
  if (p === '\t') return pecahTempelan(teks);
  const hasil = [[]];
  let sel = '', dalam = false;
  for (let i = 0; i < teks.length; i += 1) {
    const c = teks[i];
    if (dalam) { if (c === '"' && teks[i + 1] === '"') { sel += '"'; i += 1; } else if (c === '"') dalam = false; else sel += c; }
    else if (c === '"' && !sel.trim()) { dalam = true; sel = ''; }
    else if (c === p || c === '\n') { hasil.at(-1).push(sel.replace(/\s+/g, ' ').trim()); sel = ''; if (c === '\n') hasil.push([]); }
    else sel += c;
  }
  hasil.at(-1).push(sel.replace(/\s+/g, ' ').trim());
  return hasil.filter((b) => b.some(Boolean));
}

/** Berkas teks dari Notepad atau Excel: UTF-8, UTF-16, atau Windows-1252. */
export function bacaHuruf(isi) {
  const b = new Uint8Array(isi);
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return new TextDecoder(b[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(b);
  if (b.subarray(0, 2000).includes(0)) throw new Error('teks-rusak');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
