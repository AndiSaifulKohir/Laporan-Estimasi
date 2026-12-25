/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Pembaca .xlsx kecil: nilai sel saja (teks, angka, hasil rumus yang tersimpan). Tanpa pustaka luar; berkas tidak keluar dari browser.
const BERKAS_MAKS = 30e6, ISI_MAKS = 200e6, BARIS_MAKS = 20000, KOLOM_MAKS = 60;
const galat = (k) => { throw new Error(k); };

async function kembangkan(potongan, sisa) {
  const baca = new Blob([potongan]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), isi = [];
  let n = 0;
  for (;;) {
    const { done, value } = await baca.read();
    if (done) break;
    n += value.length;
    if (n > sisa) { await baca.cancel(); galat('xlsx-besar'); }
    isi.push(value);
  }
  return new Uint8Array(await new Blob(isi).arrayBuffer());
}

/** Pembuka berkas zip: nama → isi teks, dikembangkan hanya bila diminta. */
function bukaZip(data) {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let ekor = data.length - 22, sisa = ISI_MAKS;
  while (ekor >= 0 && v.getUint32(ekor, true) !== 0x06054b50) ekor -= 1;
  if (ekor < 0) galat('xlsx-rusak');
  const daftar = new Map();
  let o = v.getUint32(ekor + 16, true);
  for (let i = v.getUint16(ekor + 10, true); i > 0; i -= 1) {
    if (v.getUint32(o, true) !== 0x02014b50) galat('xlsx-rusak');
    const n = v.getUint16(o + 28, true);
    daftar.set(new TextDecoder().decode(data.subarray(o + 46, o + 46 + n)).replace(/\\/g, '/').toLowerCase(), { cara: v.getUint16(o + 10, true), panjang: v.getUint32(o + 20, true), letak: v.getUint32(o + 42, true) });
    o += 46 + n + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
  }
  return async (nama) => {
    const b = daftar.get(nama.toLowerCase());
    if (!b) return null;
    const awal = b.letak + 30 + v.getUint16(b.letak + 26, true) + v.getUint16(b.letak + 28, true), mentah = data.subarray(awal, awal + b.panjang);
    if (b.cara !== 0 && b.cara !== 8) galat('xlsx-rusak');
    const isi = b.cara ? await kembangkan(mentah, sisa) : mentah;
    sisa -= isi.length;
    return new TextDecoder().decode(isi);
  };
}

const ENTITAS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const huruf = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, x, d, n) => { const k = x ? parseInt(x, 16) : Number(d); return n ? ENTITAS[n] ?? m : k > 0 && k <= 0x10ffff ? String.fromCodePoint(k) : ''; });
const sifat = (tag, nama) => { const m = new RegExp(`\\s${nama}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag); return m ? huruf(m[1] ?? m[2]) : null; };
/** Gabungan semua <t>, tanpa petunjuk lafal. */
const teksDalam = (s) => [...s.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => huruf(m[1])).join('').replace(/_x000D_/g, '');
const nomorKolom = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function isiLembar(xml, bersama) {
  const baris = [];
  let r = -1;
  for (const [, tag, isi] of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
    r = Number(sifat(tag, 'r') || r + 2) - 1;
    if (r >= BARIS_MAKS) break;
    const b = [];
    let c = -1;
    for (const [, st, d] of (isi || '').matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const alamat = /^[A-Z]+/.exec(sifat(st, 'r') || '');
      c = alamat ? nomorKolom(alamat[0]) : c + 1;
      if (c >= KOLOM_MAKS || !d) continue;
      const jenis = sifat(st, 't'), v = /<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(d)?.[1];
      if (jenis === 'inlineStr') b[c] = teksDalam(d);
      else if (v === undefined || jenis === 'e' || jenis === 'b') continue;
      else if (jenis === 's') b[c] = bersama[Number(v)] ?? '';
      else if (jenis === 'str' || jenis === 'd') b[c] = huruf(v);
      else { const n = Number(v); if (Number.isFinite(n)) b[c] = n; }
    }
    baris[r] = Array.from(b, (s) => s ?? '');
  }
  return Array.from(baris, (b) => b || []);
}

/**
 * @param isi ArrayBuffer atau Uint8Array
 * @returns [{ nama, tersembunyi, baris: [[teks|angka|'']] }]
 * Melempar Error 'xls-lama' (juga untuk berkas bersandi), 'xlsx-rusak', atau 'xlsx-besar'.
 */
export async function bacaXlsx(isi) {
  const data = isi instanceof Uint8Array ? isi : new Uint8Array(isi);
  if (data.length > BERKAS_MAKS) galat('xlsx-besar');
  if (data[0] === 0xd0 && data[1] === 0xcf) galat('xls-lama');
  if (data[0] !== 0x50 || data[1] !== 0x4b) galat('xlsx-rusak');
  try {
    const ambil = bukaZip(data), buku = await ambil('xl/workbook.xml');
    if (!buku) galat('xlsx-rusak');
    const tujuan = new Map([...(await ambil('xl/_rels/workbook.xml.rels') || '').matchAll(/<(?:\w+:)?Relationship\b([^>]*)>/g)].map(([, s]) => [sifat(s, 'Id'), sifat(s, 'Target') || '']));
    const bersama = [...(await ambil('xl/sharedStrings.xml') || '').matchAll(/<(?:\w+:)?si\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => teksDalam(m[1] || ''));
    const lembar = [];
    for (const [, s] of buku.matchAll(/<(?:\w+:)?sheet\b([^>]*)>/g)) {
      const t = tujuan.get(sifat(s, '\\w+:id')) || '', xml = await ambil(t.startsWith('/') ? t.slice(1) : `xl/${t}`);
      if (xml && /<(?:\w+:)?worksheet\b/.test(xml)) lembar.push({ nama: sifat(s, 'name') || '', tersembunyi: Boolean(sifat(s, 'state')) && sifat(s, 'state') !== 'visible', baris: isiLembar(xml, bersama) });
    }
    return lembar.length ? lembar : galat('xlsx-rusak');
  } catch (e) { throw e.message.startsWith('xlsx-') ? e : new Error('xlsx-rusak'); }
}
