/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Item yang belum pasti ditanyakan singkat: mutu, cara, ukuran, dan sebagainya, sampai tinggal satu analisis.
// Pertanyaannya dibaca dari nama analisis yang masih mungkin; jawaban hanya menyaring, tidak pernah menebak.
import { kataKunci, METER, usulkan } from './daftar.js';
import { satuanSama } from './rab.js';
import { rapikan } from './teks.js';

const angka = (s) => Number(s.replace(',', '.'));
const satu = (p, nilai = (m) => m[1]) => (s) => { const m = p.exec(s); return m ? [nilai(m)] : []; };
const bila = (...d) => (s) => { const x = d.find(([p]) => p.test(s)); return x ? [x[1]] : []; };
const unsur = (s) => [['telapak', /telapak|foot\s*plat/], ['sloof', /sloof/], ['kolom', /kolom/], ['balok', /(?<!ring\s?)balok/], ['ringbalk', /ring\s*bal[ko]/], ['pelat', /\b(slab|plat|pelat|dak)\b/], ['dinding', /shear\s*wall|\bdinding\b/], ['tangga', /tangga/]].filter(([, p]) => p.test(s)).map(([k]) => k);
const ukuranDua = (s) => [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*[x×/]\s*(\d+(?:[.,]\d+)?)(?:\s*(cm|mm))?/g)].map((m) => [angka(m[1]), angka(m[2])].sort((a, b) => a - b).join(' x '));

/**
 * Ciri yang bisa ditanyakan, menurut urutan bertanya.
 * nilai(teks): semua nilai ciri itu dalam teks; tetap: jawabannya biasanya sama untuk seluruh proyek; angka: nilainya tampil apa adanya dengan awalan dan akhiran.
 */
export const CIRI = [
  { kunci: 'tempat', nilai: bila([/interior/, 'interior'], [/eksterior/, 'eksterior']) },
  { kunci: 'tanah', nilai: (s) => (/penggalian/.test(s) ? bila([/berbatu/, 'berbatu'], [/cadas|keras/, 'keras'], [/lumpur/, 'lumpur'], [/tanah/, 'biasa'], [/pasir/, 'pasir'])(s) : []), item: bila([/berbatu/, 'berbatu'], [/cadas|keras/, 'keras'], [/lumpur/, 'lumpur'], [/tanah biasa/, 'biasa'], [/pasir/, 'pasir']) },
  { kunci: 'baja', tetap: true, nilai: bila([/wire\s*mesh/, 'wiremesh'], [/bjts|ulir|deform/, 'ulir'], [/bjtp|polos/, 'polos']) },
  { kunci: 'unsur', nilai: unsur },
  { kunci: 'diameter', nilai: (s) => { const m = /diameter\s*([<≥>])\s*12/.exec(s); return m ? [m[1] === '<' ? 'kecil' : 'besar'] : []; }, item: (s) => [...s.matchAll(/(?:\bd|ø|φ|diameter)\s*-?\s*(\d{1,2})\b/g)].map((m) => (Number(m[1]) < 12 ? 'kecil' : 'besar')) },
  { kunci: 'mutu', tetap: true, angka: ["f'c ", ' MPa'], nilai: (s) => (/mortar/.test(s) ? [] : satu(/f'?\s?c'?\s*(\d+(?:[.,]\d+)?)\s*mpa/, (m) => angka(m[1]))(s)) },
  { kunci: 'tebalBata', tetap: true, nilai: bila([/(½|1\/2)\s*(bata|batu)/, 'setengah'], [/tebal\s*1\s*(bata|batu)/, 'penuh']) },
  { kunci: 'campuran', tetap: true, angka: ['', ''], nilai: satu(/1\s*(?:sp|pc|semen)?\s*:\s*(\d+)/, (m) => `1 : ${m[1]}`) },
  { kunci: 'polish', nilai: bila([/unpolished|doff|matt/, 'unpolished'], [/polished|glossy/, 'polished']) },
  { kunci: 'ukuran', angka: ['', ''], nilai: ukuranDua },
  { kunci: 'inci', angka: ['', '"'], nilai: satu(/dn\.?\s*([\d./ -]+?)\s*"/, (m) => m[1].trim()), item: satu(/(\d+(?:\s*[-\s]\s*\d+\/\d+|\/\d+)?)\s*(?:"|inch|inci)/, (m) => m[1].trim()) },
  { kunci: 'dalam', nilai: bila([/>\s*3\s*m\b/, 'lebih'], [/s\.?d\.?\s*3\s*m\b/, 'tiga'], [/s\.?d\.?\s*2\s*m\b/, 'dua'], [/s\.?d\.?\s*1\s*m\b/, 'satu']), item: (s) => { const m = /(?:sedalam|kedalaman|dalam)\s*(\d+(?:[.,]\d+)?)\s*m\b/.exec(s), n = m && angka(m[1]); return m ? [n <= 1 ? 'satu' : n <= 2 ? 'dua' : n <= 3 ? 'tiga' : 'lebih'] : []; } },
  { kunci: 'tebal', angka: ['', ' mm'], nilai: satu(/tebal\s*(\d+(?:[.,]\d+)?)\s*mm/, (m) => angka(m[1])) },
  { kunci: 'cat', nilai: bila([/tembok baru|kayu baru/, 'baru'], [/tembok lama|kayu lama/, 'lama']) },
  { kunci: 'cara', tetap: true, nilai: bila([/ready\s*mix/, 'siap'], [/semi[\s-]*mekanis|molen/, 'semi'], [/mekanis/, 'mekanis'], [/manual/, 'manual']) },
  { kunci: 'banyak', tetap: true, nilai: bila([/>\s*2\.000 m3/, 'raksasa'], [/>\s*200 m3|200 m3 s\.d/, 'banyak'], [/s\.d\.?\s*200 m3/, 'sedikit']) },
];
const PETA = new Map(CIRI.map((c) => [c.kunci, c]));

/** Kata umum dan analisis yang dimaksud orang lapangan, supaya "beton" tidak berarti genteng beton. */
const UMUM = [
  { kata: 'beton', satuan: 'm3', kode: /^2\.2\.1\.[456]\./ }, { kata: 'tulangan', satuan: 'kg', kode: /^2\.2\.1\.1\.[1-6][a-z]?$/ }, { kata: 'bekisting', satuan: 'm2', kode: /^2\.2\.1\.3\.[1-7]$/ },
  { kata: 'galian', satuan: 'm3', kode: /^1\.2\./ }, { kata: 'bata', satuan: 'm2', kode: /^3\.6\.1\./ },
];
const IKUT = new Set('beton mutu tulangan bekisting galian bata bjtp bjts merah setengah dinding tanah kolom balok sloof pelat telapak ringbalk tangga pondasi struktur bertulang'.split(' '));

const bersih = (s) => rapikan(s).replace(/\((?:lihat )?permen.*$/, '');
const sifat = (padanan, a) => { padanan.sifat ??= new Map(); if (!padanan.sifat.has(a)) { const s = bersih(a.nama); padanan.sifat.set(a, Object.fromEntries(CIRI.map((c) => [c.kunci, c.nilai(s)]))); } return padanan.sifat.get(a); };

/** Analisis yang masih mungkin untuk sebuah item, sebelum ada jawaban. `umum`: dikenali dari kata umumnya. */
export function keluarga(padanan, item, judul = '') {
  const u = usulkan(padanan, item, judul, 400), kata = new Set([...kataKunci(item.uraian)].filter((k) => !/\d/.test(k))), s = bersih(item.uraian);
  const sesuai = (c) => c.satuanCocok !== false || (METER.test(rapikan(item.satuan)) && METER.test(rapikan(c.a.satuan)));
  const bongkar = kata.has('bongkar'), umum = u.beton ? UMUM[0] : !bongkar && UMUM.find((x) => kata.has(x.kata) && (!item.satuan || satuanSama(item.satuan, x.satuan)) && [...kata].every((k) => IKUT.has(k)) && !(x.kata === 'beton' && ['bekisting', 'tulangan'].some((k) => kata.has(k))) && !(x.kata === 'bata' && kata.has('ringan')));
  let calon;
  if (umum) calon = padanan.daftar.map((x) => x.a).filter((a) => umum.kode.test(a.kode));
  else {
    // Meter lari ditulis m atau m'; keduanya tetap ditawarkan, dan bedanya disebut di RAB.
    const nilai = (c) => c.nilai + (c.satuanCocok === false ? 0.3 : 0), utuh = u.calon.filter((c) => c.semua && sesuai(c) && !c.beda), atas = Math.max(...utuh.map(nilai));
    const dekat = utuh.filter((c) => atas - nilai(c) < 0.3);
    calon = (u.status === 'tidak' ? [] : dekat.includes(u.calon[0]) || dekat.length > 6 ? dekat : u.calon.slice(0, 6)).map((c) => c.a);
  }
  // Ciri yang sudah tertulis di item tidak ditanyakan lagi.
  const tahu = {};
  for (const c of CIRI) { const v = (c.item ?? c.nilai)(s); if (v.length && calon.some((a) => sifat(padanan, a)[c.kunci].some((x) => v.includes(x)))) tahu[c.kunci] = v; }
  const mpa = usulkanMutu(s);
  if (mpa) { const ada = [...new Set(calon.flatMap((a) => sifat(padanan, a).mutu))], bawah = Math.max(...ada.filter((n) => n <= mpa)), atas = Math.min(...ada.filter((n) => n >= mpa)), dekat = ada.filter((n) => n === bawah || n === atas); if (dekat.length) tahu.mutu = dekat; }
  return { calon: saring(padanan, calon, tahu), umum: umum?.kata ?? null, usulan: u, tahu };
}
/** K-250 adalah 0,083 × 250 = 20,75 MPa, di antara dua mutu lampiran: yang tepat di bawah dan di atasnya ditawarkan. */
const usulkanMutu = (s) => { const k = /\bk\s*[-.]?\s*(\d{3})\b/.exec(s); return k ? Number(k[1]) * 0.083 : null; };

function saring(padanan, calon, jawab) {
  return Object.entries(jawab).reduce((d, [k, v]) => { const sisa = d.filter((a) => sifat(padanan, a)[k].some((x) => [v].flat().includes(x))); return sisa.length ? sisa : d; }, calon);
}

/**
 * Pertanyaan berikutnya untuk sebuah keluarga analisis.
 * @param jawab { kunci ciri: nilai } yang sudah dijawab
 * @returns { selesai: analisis } bila tinggal satu; { ciri, pilihan: [{ nilai, n }], calon }; atau { ciri: null, calon } bila harus dipilih dari namanya
 */
export function tanya(padanan, k, jawab = {}) {
  const calon = saring(padanan, k.calon, jawab);
  if (calon.length === 1 && Object.keys(jawab).length) return { selesai: calon[0], calon };
  for (const c of CIRI) {
    if (jawab[c.kunci] !== undefined || calon.length < 2) continue;
    const isi = calon.map((a) => sifat(padanan, a)[c.kunci]), nilai = new Map();
    for (const v of isi.flat()) nilai.set(v, (nilai.get(v) || 0) + 1);
    if (nilai.size < 2 || isi.filter((v) => v.length).length < calon.length * 0.6) continue;
    const urut = [...nilai].map(([v, n]) => ({ nilai: v, n }));
    if (c.angka) urut.sort((p, q) => String(p.nilai).localeCompare(String(q.nilai), 'id', { numeric: true }));
    return { ciri: c.kunci, tetap: Boolean(c.tetap), pilihan: urut, calon };
  }
  return { ciri: null, calon };
}
/** Apakah jawaban ini juga berarti untuk item lain: cirinya belum diketahui di sana, dan menyaring sebagian calonnya. */
export function bisaDijawab(padanan, k, jawab, ciri, nilai) {
  if (k.tahu[ciri] || jawab[ciri] !== undefined) return false;
  const kena = saring(padanan, k.calon, jawab).map((a) => sifat(padanan, a)[ciri].includes(nilai));
  return kena.includes(true) && kena.includes(false);
}
export const tulisNilai = (kunci, v) => { const c = PETA.get(kunci); return c.angka ? `${c.angka[0]}${String(v).replace('.', ',')}${c.angka[1]}` : null; };
