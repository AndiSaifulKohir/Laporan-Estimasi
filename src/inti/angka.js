/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Membaca angka yang diketik atau ditempel dari Excel dan Google Sheets.
const BERSIH = /^(rp\.?)?\s*/i;
const inti = (s) => String(s ?? '').replace(/\u00a0/g, ' ').trim().replace(BERSIH, '').replace(/\s+/g, '');

/** 'id' (1.250,5), 'en' (1,250.5), atau null bila tulisannya tidak menentukan. */
function format(s) {
  const t = inti(s);
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t) || /^\d{1,3}(\.\d{3}){2,}$/.test(t)) return 'id';
  if (/^\d{1,3}(,\d{3})+\.\d+$/.test(t) || /^\d{1,3}(,\d{3}){2,}$/.test(t)) return 'en';
  const m = /^(\d+)([.,])(\d+)$/.exec(t);
  if (!m || (m[3].length === 3 && m[1].length <= 3 && m[1] !== '0')) return null; // 1.250 dan 1,250 bisa berarti dua hal
  return m[2] === ',' ? 'id' : 'en';
}

/** Format satu tempelan: ditentukan oleh angka yang jelas; tanpa petunjuk dianggap format Indonesia. */
export function tebakFormat(daftar) {
  const f = daftar.map(format).filter(Boolean), en = f.filter((x) => x === 'en').length;
  return en > f.length - en ? 'en' : 'id';
}

/** Angka nol atau lebih; null bila kosong atau bukan angka. Tanpa `fmt`, angka yang jelas dibaca apa adanya dan sisanya format Indonesia. */
export function bacaAngka(teks, fmt) {
  const t = inti(teks), f = fmt || format(teks) || 'id';
  const pola = f === 'en' ? /^(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/ : /^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/;
  if (!pola.test(t)) return null;
  const n = Number(f === 'en' ? t.replace(/,/g, '') : t.replace(/\./g, '').replace(',', '.'));
  return n < 1e12 ? n : null;
}
