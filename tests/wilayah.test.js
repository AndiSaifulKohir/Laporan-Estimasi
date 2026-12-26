/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { hitung } from '../src/inti/harga.js';
import { hargaZona, jadikanHarga, PADANAN, siapkanWilayah, usulkanHarga } from '../src/inti/wilayah.js';

const baca = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url)));
const wilayah = siapkanWilayah(baca('harga-sulsel-2026.json')), ahsp = baca('ahsp-cipta-karya.json');
const usul = (bagian, nama, satuan, zona = 1) => usulkanHarga(wilayah, { bagian, nama, satuan }, zona);

test('data: tiap baris punya harga, halaman, dan penunjuk yang unik', () => {
  assert.equal(wilayah.peta.size, wilayah.baris.length);
  assert.equal(wilayah.baris.filter((b) => b[0] === 'B').flatMap((b) => b.slice(4)).filter(Boolean).length, 1167);
  for (const b of wilayah.baris) for (const h of b.slice(4).filter(Boolean)) assert.ok(h[0] > 0 && h[1] >= 6 && h[1] <= 333, b[1]);
});
test('padanan: setiap tujuan tetap ada di daftar', () => {
  for (const [, , , tujuan] of PADANAN) for (const x of [tujuan].flat()) if (!x.includes('$')) assert.ok(wilayah.peta.has(x), x);
});
test('pasti hanya bila nama dan satuan sama', () => {
  const u = usul('T', 'Pekerja', 'OH');
  assert.equal(u.status, 'pasti');
  assert.equal(u.calon[0].harga, 162150);
  assert.equal(usul('B', 'Pasir pasang', 'm3').calon[0].harga, 207000);
  assert.equal(usul('B', 'Pasir pasang', 'm3', 2).calon[0].harga, 213800);
  assert.equal(usul('T', 'Tukang Kayu', 'OH').status, 'ragu');
  assert.equal(usul('B', 'Bata Ringan Tebal 10 cm', 'buah').calon.some((c) => c.baris[3] === 'M3'), false);
});
test('satuan berbeda dihitung dan selalu ditandai', () => {
  const semen = usul('B', 'Semen Portland', 'kg'), pasir = usul('B', 'Pasir beton', 'kg');
  assert.equal(semen.status, 'ragu');
  assert.equal(semen.calon[0].harga, 1897.5);
  assert.deepEqual(pasir.calon[0].alasan, ['berat', 'selisih-zona']);
  assert.equal(pasir.calon[0].harga, 213.32); // 280.830 / 1.316,5
  assert.equal(usul('T', 'Pekerja', 'OJ').calon[0].harga, 23164.29);
});
test('zona: harga zona lain dan selisih besar tidak pernah pasti', () => {
  const upah = usul('T', 'Mandor', 'OH', 2);
  assert.equal(upah.status, 'ragu');
  assert.equal(upah.calon[0].zona, 1);
  assert.deepEqual(upah.calon[0].alasan, ['zona-lain']);
  assert.equal(usul('B', 'Kloset Jongkok', 'unit').status, 'ragu');
  assert.equal(hargaZona(['B', '', '', '', [5, 6], null, null], 1).catatan, 'tanpa-zona');
});
test('sewa per hari tidak diisi dari harga per jam', () => {
  assert.equal(usul('P', 'Molen/Beton mixer 0,35 m3', 'hari').status, 'tidak');
});
test('asal harga menyebut halaman, zona, dan hitungannya, dan muat di berkas proyek', () => {
  const h = jadikanHarga(wilayah, { bagian: 'B', nama: 'Semen Portland', satuan: 'kg' }, usul('B', 'Semen Portland', 'kg').calon[0]);
  assert.deepEqual(h, { nama: 'Semen Portland', satuan: 'kg', harga: 1897.5, sumber: 'Pergub Sulsel 10/2025, SSH 2026, hal. PDF 38: Semen, Berat 40 Kg, Rp75.900/Zak ÷ 40', tanggal: '2025-06-30', wilayah: 'Sulawesi Selatan, Zona 1', ketik: false, ppn: false }, 'harga daftar dianggap belum termasuk PPN');
  assert.equal(jadikanHarga(wilayah, { bagian: 'T', nama: 'Pekerja', satuan: 'OH' }, usul('T', 'Pekerja', 'OH').calon[0]).ppn, undefined, 'upah tidak punya tanda PPN');
  const nama = new Map();
  for (const a of ahsp.analisis) for (const b of hitung(a, {}, 10).baris) if (b.kunci) nama.set(b.kunci, { bagian: b.bagian, nama: b.namaHarga, satuan: b.satuan });
  let pasti = 0;
  for (const x of nama.values()) for (const zona of [1, 2]) {
    const u = usulkanHarga(wilayah, x, zona);
    if (u.status === 'pasti') pasti += 1;
    for (const c of u.calon) { const isi = jadikanHarga(wilayah, x, c); assert.ok(isi.sumber.length <= 200 && isi.harga > 0, x.nama); }
  }
  assert.ok(pasti > 100);
});
