/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Pembulatan dan nomor judul RAB. Susunan sheet RAB dibaca Impor RAB Laporan-Proyek (tests/impor-laporan-proyek.test.js).
const ANGKA_ROMAWI = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];

/** Pembulatan tahan galat floating point: 33,605 → 33,61. 15 digit, supaya total di atas Rp10 miliar tidak ikut terbulatkan. */
export function bulat(x, d) { const p = 10 ** d; return Math.round(Number((x * p).toPrecision(15))) / p; }

function romawi(n) { let s = ''; for (const [v, t] of ANGKA_ROMAWI) while (n >= v) { s += t; n -= v; } return s; }
function huruf(i) { let s = ''; for (let n = i + 1; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s; return s; }

/** Nomor judul: tingkat 1 huruf (A sampai Z, lalu AA), tingkat 2 romawi (I), tingkat 3 angka (1). */
export const nomorJudul = (tingkat, i) => (tingkat === 0 ? huruf(i) : tingkat === 1 ? romawi(i + 1) : String(i + 1));
