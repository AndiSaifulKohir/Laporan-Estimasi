/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bacaPapan, buatPapan } from '../src/inti/papan.js';
import { gandakan, luaskan, pindahKeJudul, pindahPilihan, sisipkan } from '../src/inti/pindah.js';
import { proyekBaru } from '../src/inti/proyek.js';
import { bacaTempelanRab, barisHitung, hitungVolume, idBaru, itemBaru, judulBaru, pecahTempelan } from '../src/inti/rab.js';

// A(1) a(2) A.I(3) b(4) B(5) c(6) B.I(7) d(8)
const rab = [judulBaru(1), itemBaru(2), judulBaru(3, '', 1), itemBaru(4), judulBaru(5), itemBaru(6), judulBaru(7, '', 1), itemBaru(8)];
const id = (r) => r?.map?.((b) => b.id).join(' ') ?? r;
const S = (...x) => new Set(x);

test('pindah banyak baris: terkumpul berurutan, judul beserta isinya', () => {
  assert.deepEqual([...luaskan(rab, S(3, 8))], [3, 4, 8]);
  assert.equal(id(pindahPilihan(rab, S(2, 8), 6)), '1 3 4 5 6 2 8 7');
  assert.equal(id(pindahPilihan(rab, S(3, 7), 8)), '1 2 5 6 3 4 7 8');
  assert.equal(id(pindahPilihan(rab, S(3, 6), 2)), '1 2 3 4 6 5 7 8');
  assert.equal(pindahPilihan(rab, S(7, 6), 1), null, 'subjudul tidak boleh mengambil item a');
  assert.equal(pindahPilihan(rab, S(2, 3), 1), null, 'tidak berubah');
});
test('pindah ke judul: item langsung, judul menjadi subjudul', () => {
  assert.equal(id(pindahKeJudul(rab, S(2, 4), 5)), '1 3 5 6 2 4 7 8');
  const r = pindahKeJudul(rab, S(5), 1);
  assert.equal(id(r), '1 2 3 4 5 6 7 8');
  assert.deepEqual(r.filter((b) => b.jenis === 'judul').map((b) => b.tingkat), [0, 1, 1, 2]);
  assert.equal(pindahKeJudul(rab, S(5), 3), 'tingkat-penuh');
  assert.equal(pindahKeJudul(rab, S(1), 3), null, 'tujuan ada di dalam pilihan');
});
test('gandakan: letak salinan dan acuan volume', () => {
  const r = [judulBaru(1), itemBaru(2, { volume: 5 }), itemBaru(3, { hitung: [barisHitung({ dari: 2, p: 2 })] }), itemBaru(4, { hitung: [barisHitung({ dari: 2 })] })];
  const satu = gandakan(r, S(2, 3), 10);
  assert.equal(id(satu.rab), '1 2 3 10 11 4');
  assert.deepEqual([satu.rab[4].hitung[0].dari, satu.rab[2].hitung[0].dari, r[2].hitung[0].dari], [10, 2, 2]);
  assert.equal(gandakan(r, S(4), 10).rab.at(-1).hitung[0].dari, 2, 'acuan ke luar tetap');
  assert.equal(id(gandakan(rab, S(2, 3), 10).rab), '1 2 10 3 4 11 12 5 6 7 8');
});
test('sisipkan: item di mana saja, blok judul tidak mengambil isi judul lain', () => {
  assert.equal(id(sisipkan(rab, [itemBaru(9)], 1)), '1 9 2 3 4 5 6 7 8');
  assert.equal(id(sisipkan(rab, [judulBaru(9), itemBaru(10)], 1)), '1 2 3 4 9 10 5 6 7 8');
  assert.equal(id(sisipkan(rab, [judulBaru(9, '', 1), itemBaru(10)], 1)), '1 2 9 10 3 4 5 6 7 8');
  assert.deepEqual(sisipkan([], [judulBaru(9, '', 1), judulBaru(10, '', 2)], 0).map((b) => b.tingkat), [0, 1]);
});
test('id item terhapus yang masih diacu tidak dipakai lagi', () => {
  assert.equal(idBaru([itemBaru(1, { hitung: [barisHitung({ dari: 7 })] })]), 8);
});

test('papan klip: rincian, harga, dan AHSP ikut; acuan ke proyek lain menjadi angka', () => {
  const p = proyekBaru('2026-12-25');
  p.ahsp['1.1'] = { kode: '1.1', nama: 'Galian', satuan: 'm3', hal: 1, pdf: 1, baris: [['T', 'Pekerja', '', 'OH', 0.5, '0,5', 0, '']] };
  p.rab = [judulBaru(1, 'Tanah'), itemBaru(2, { uraian: 'Galian', satuan: 'm3', volume: 12.5, ahsp: '1.1' }), itemBaru(3, { uraian: 'Urugan', satuan: 'm3', harga: 1000, sendiri: true, hitung: [barisHitung({ dari: 2, jumlah: 0.2 }), barisHitung({ uraian: 'Tambah', p: 2, l: 3 })] })];
  const semua = buatPapan(p, S(1, 2, 3), 'x'), hanya = buatPapan(p, S(3), 'x');
  assert.equal(hanya.teks, '2\tUrugan\tm3\t8,5\t1000\t8500');
  const kembali = bacaTempelanRab(pecahTempelan(semua.teks)).baris;
  assert.deepEqual(kembali.map((b) => [b.jenis, b.uraian, b.volume ?? null]), [['judul', 'Tanah', null], ['item', 'Galian', 12.5], ['item', 'Urugan', 8.5]], 'bolak-balik lewat Excel');

  const di = (papan, tujuan, asal) => { const r = bacaPapan(papan.isi, tujuan, asal, idBaru(tujuan.rab)); return { r, rab: [...tujuan.rab, ...r.baris] }; };
  const sama = di(hanya, p, 'x');
  assert.equal(sama.r.baris[0].hitung[0].dari, 2, 'proyek yang sama: acuan tetap hidup');
  assert.deepEqual(sama.r.ahsp, {});
  const lain = { ...proyekBaru('2026-12-25'), rab: [itemBaru(2, { uraian: 'Galian', volume: 99 })] };
  const asing = di(hanya, lain, 'y');
  assert.deepEqual([asing.r.baris[0].id, asing.r.baris[0].hitung[0].dari, asing.r.baris[0].harga, asing.r.baris[0].sendiri], [3, null, 1000, true]);
  assert.equal(hitungVolume(asing.rab).get(3).nilai, 8.5, 'volumenya tidak berubah');
  const penuh = di(semua, lain, 'y');
  assert.deepEqual(Object.keys(penuh.r.ahsp), ['1.1']);
  assert.equal(hitungVolume(penuh.rab).get(5).nilai, 8.5);
  p.rab[1].volume = null;
  assert.equal(hitungVolume(di(buatPapan(p, S(3), 'x'), lain, 'y').rab).get(3).galat, 'hilang', 'acuan tanpa volume ditandai, bukan dibuang');
  assert.throws(() => bacaPapan('{"berkas":{}}', lain, 'y', 1));
});
