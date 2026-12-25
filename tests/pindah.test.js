/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { celahSah, geserJudul, halanganTingkat, pindahBlok, statusJudul } from '../src/inti/pindah.js';
import { itemBaru, judulBaru } from '../src/inti/rab.js';

// A(1) a(2) A.I(3) b(4) B(5) c(6) B.I(7) d(8)
const rab = [judulBaru(1), itemBaru(2), judulBaru(3, '', 1), itemBaru(4), judulBaru(5), itemBaru(6), judulBaru(7, '', 1), itemBaru(8)];
const id = (r) => r?.map((b) => b.id).join('') ?? null;

test('item boleh di celah mana pun; letaknya sendiri bukan perubahan', () => {
  assert.equal(celahSah(rab, 1).length, 9);
  assert.equal(id(pindahBlok(rab, 1, 6)), '13456278');
  assert.equal(id(pindahBlok(rab, 7, 0)), '81234567');
  assert.deepEqual([pindahBlok(rab, 1, 1), pindahBlok(rab, 1, 2)], [null, null]);
});
test('judul pindah beserta isinya dan tidak mengambil isi judul lain', () => {
  assert.deepEqual(celahSah(rab, 0), [0, 4, 8]);
  assert.equal(id(pindahBlok(rab, 0, 8)), '56781234');
  assert.equal(pindahBlok(rab, 4, 1), null, 'di tengah isi A');
  assert.deepEqual(celahSah(rab, 2), [2, 4, 6, 8]); // subjudul A.I: tetap, sebelum B.I, atau di akhir B
  assert.equal(id(pindahBlok(rab, 2, 6)), '12563478');
  assert.equal(id(pindahBlok(rab, 6, 4)), '12347856');
  assert.deepEqual(rab.map((b) => b.id), [1, 2, 3, 4, 5, 6, 7, 8]);
});
test('tingkat judul: isinya ikut, dan yang tidak bisa punya alasan', () => {
  assert.deepEqual(geserJudul(rab, 4, 1).filter((b) => b.jenis === 'judul').map((b) => b.tingkat), [0, 1, 1, 2]);
  assert.deepEqual([[0, 1], [0, -1], [1, 1], [2, 1], [2, -1], [4, 1]].map(([i, n]) => halanganTingkat(rab, i, n)), ['tingkat-tanpa-induk', 'tingkat-atas', 'tingkat-pilih', 'tingkat-tanpa-induk', null, null]);
  assert.equal(halanganTingkat(geserJudul(rab, 4, 1), 4, 1), 'tingkat-penuh');
  assert.equal(halanganTingkat(rab, -1, 1), 'tingkat-pilih');
});

test('judul tahu apakah isinya terpilih semua, sebagian, atau tidak', () => {
  const j = (id, tingkat) => ({ id, jenis: 'judul', tingkat }), i = (id) => ({ id, jenis: 'item' });
  const rab = [j(1, 0), i(2), j(3, 1), i(4), i(5), j(6, 0), i(7)], st = (...x) => Object.fromEntries(statusJudul(rab, new Set(x)));
  assert.deepEqual(st(), { 1: '', 3: '', 6: '' });
  assert.deepEqual(st(4), { 1: 'sebagian', 3: 'sebagian', 6: '' });
  assert.deepEqual(st(3, 4, 5), { 1: 'sebagian', 3: 'semua', 6: '' });
  assert.deepEqual(st(1, 2, 3, 4, 5), { 1: 'semua', 3: 'semua', 6: '' });
});
