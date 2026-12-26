/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bacaHarga, hitung, kunciHarga } from '../src/inti/harga.js';
import { bacaBerkas, buatBerkas, namaBerkas, proyekBaru } from '../src/inti/proyek.js';

const analisis = { kode: '9', baris: [['T', 'Pekerja', 'L.01', 'OH', 0.75, '0,75'], ['T', 'Mandor', 'L.04', 'OH', 0.038, '0,038'], ['B', 'Tutup Beton', '', '', null, ''], ['B', 'Beton', '', 'm3', 0.05, '0,05', 1], ['P', 'Molen', '', 'hari', 0.1, '0,1']] };
const h = (nama, satuan, harga, sumber = 'Contoh', tanggal = '2026-01-01') => [kunciHarga(nama, satuan), { nama, satuan, harga, sumber, tanggal, wilayah: '' }];
const lengkap = Object.fromEntries([h('Pekerja', 'OH', 100000), h('Mandor', 'OH', 200000), h('Tutup Beton: Beton', 'm3', 1000000), h('Molen', 'hari', 300000)]);

test('hitung: jumlah per bagian, biaya umum, dan total', () => {
  const r = hitung(analisis, lengkap, 10);
  assert.deepEqual(r.jumlah, { T: 82600, B: 50000, P: 30000 });
  assert.equal(r.dasar, 162600);
  assert.equal(r.umum, 16260);
  assert.equal(r.total, 178860);
  assert.equal(hitung(analisis, lengkap, 12.5).total, 182925);
});
test('hitung: tidak ada total selama harga kurang, satuan beda, atau analisis ragu', () => {
  const r = hitung(analisis, Object.fromEntries([h('Pekerja', 'OJ', 1), h('Beton', 'm3', 1)]), 10);
  assert.equal(r.kurang, 4);
  assert.equal(r.total, null);
  assert.equal(hitung({ ...analisis, ragu: ['x'] }, lengkap, 10).total, null);
  assert.throws(() => hitung(analisis, lengkap, 9), RangeError);
});
test('kunci harga: nama dan satuan harus sama; penulisan boleh beda', () => {
  assert.equal(kunciHarga('Tukang batu/ tembok', 'OH'), kunciHarga('Tukang Batu / Tembok*)', 'oh'));
  assert.equal(kunciHarga('Pipa', 'm’'), kunciHarga('pipa', "m'"));
  assert.notEqual(kunciHarga('Kerikil', 'kg'), kunciHarga('Kerikil', 'm3'));
  assert.notEqual(kunciHarga('Pipa', 'm'), kunciHarga('Pipa', "m'"));
});
test('hitung: harga tanpa sumber dihitung tetapi dilaporkan', () => {
  const r = hitung(analisis, { ...lengkap, ...Object.fromEntries([h('Pekerja', 'OH', 100000, '')]) }, 10);
  assert.equal(r.total, 178860);
  assert.equal(r.tanpaSumber, 1);
});
test('baca harga: format Indonesia; yang meragukan ditolak', () => {
  assert.equal(bacaHarga('Rp 1.250.000,50'), 1250000.5);
  assert.equal(bacaHarga('125000'), 125000);
  for (const x of ['1.5', '1,250,000', '12.50', '0', '-5', 'abc', '']) assert.equal(bacaHarga(x), null, x);
});
test('berkas proyek: simpan lalu buka menghasilkan isi yang sama', () => {
  const p = { ...proyekBaru('2026-01-02'), nama: 'Rumah Tipe 45', persen: 12, harga: lengkap }, w = '2026-01-02T03:04:05.000Z';
  assert.deepEqual(bacaBerkas(JSON.parse(JSON.stringify(buatBerkas(p, w)))), { proyek: p, disimpan: w });
  assert.equal(namaBerkas(p, w), 'Rumah-Tipe-45-20260102-0304.json');
});
test('berkas proyek: berkas lain, rusak, atau versi baru ditolak', () => {
  const b = buatBerkas({ ...proyekBaru('2026-01-02'), harga: lengkap }, '2026-01-02T03:04:05.000Z');
  assert.throws(() => bacaBerkas({}), /bukan-proyek/);
  assert.throws(() => bacaBerkas(null), /bukan-proyek/);
  assert.throws(() => bacaBerkas({ ...b, versi: 8 }), /versi-baru/);
  for (const x of [{ persen: 50 }, { harga: [{ nama: 'a', satuan: 'kg', harga: -1 }] }, { harga: [null] }, { harga: 'x' }, { nama: 5 }]) assert.throws(() => bacaBerkas({ ...b, ...x }), /berkas-rusak/);
});
