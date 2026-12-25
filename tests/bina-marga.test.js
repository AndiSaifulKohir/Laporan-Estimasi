/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Data Bina Marga (Lampiran V): koefisien, tanda ragu, pencarian, dan upah per jam.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bidangKode, tandaiBidang } from '../src/inti/bidang.js';
import { cari, siapkan } from '../src/inti/cari.js';
import { bacaBerkas, buatBerkas, proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { itemBaru } from '../src/inti/rab.js';
import { sumberResmi } from '../src/inti/rujukan.js';
import { siapkanWilayah, usulkanHarga } from '../src/inti/wilayah.js';

const baca = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
const data = tandaiBidang(baca('ahsp-bina-marga'), 'bm'), indeks = siapkan(data), ambil = (k) => data.analisis.find((a) => a.kode === k);

test('bina marga: kode unik dan dikenali bidangnya; yang tidak ragu lengkap', () => {
  const kode = data.analisis.map((a) => a.kode);
  assert.equal(new Set(kode).size, kode.length);
  assert.ok(kode.every((k) => bidangKode(k) === 'bm' && /^[\w.]{1,40}$/.test(k)));
  for (const a of data.analisis) {
    assert.ok(a.pdf > 0 && a.satuan && /\(\d+\.\d.*\)$/.test(a.nama), `${a.kode} ${a.nama}`);
    if (a.ragu) continue;
    assert.ok(a.baris.length, a.kode);
    for (const b of a.baris) assert.ok(['T', 'B', 'P'].includes(b[0]) && b[1] && b[3] && b[4] > 0, `${a.kode} ${b}`);
  }
});
test('bina marga: koefisien yang dicocokkan dengan mata di halamannya', () => {
  const isi = (k) => ambil(k).baris.map((b) => [b[0], b[1], b[3], b[4]]);
  assert.deepEqual(isi('BM.B.1'), [['T', 'Pekerja', 'jam', 0.2914], ['T', 'Mandor', 'jam', 0.0486], ['P', 'Mini Excavator', 'jam', 0.0486], ['P', 'Dump Truck', 'jam', 0.1137]]); // PDF hal. 49
  assert.deepEqual(isi('BM.D.40').filter((b) => b[0] === 'P'), [['P', 'Crack filling machine; 12 Ltr/mnt; 2,92 HP', 'jam', 0.0077], ['P', 'Concrete Cutter (0,5- 0,7 m/menit)', 'jam', 0.0335], ['P', 'Compressor AHX-10, 10 HP', 'jam', 0.0335]]); // hal. 587: nama membungkus di atas dan di bawah angkanya
  assert.deepEqual(isi('BM.H.43').filter((b) => b[0] === 'B').map((b) => b[1]), ['Baja Mutu SS330', 'Baut mutu tinggi A325 Tipe 1 diameter M25', 'Perancah']); // hal. 1566
  assert.deepEqual(isi('BM.E.8')[0], ['T', 'Pekerja', 'jam', 0.0344]); // hal. 649: berformat 1,234.5
  assert.match(ambil('BM.B.5').ragu.join(), /semen hanya 0,3415 kg/); // hal. 61: angkanya m3, satuannya tertulis kg
  assert.ok(ambil('BM.G.105').ragu, 'jumlah di lampirannya sendiri salah');
});
test('bina marga: pencarian menurut nama, kode lampiran, bab, dan mata pembayaran', () => {
  const kode = (q, bab) => cari(indeks, q, bab).map((a) => a.kode);
  for (const q of ['galian', 'timbunan', 'geotekstil', 'lapis fondasi agregat', 'laston', 'perkerasan beton', 'beton struktur', 'baja tulangan', 'tiang pancang', 'gorong-gorong', 'kereb', 'marka', 'rambu']) assert.ok(kode(q).length, q);
  for (const q of ['b.16', 'BM.B.16', 'bm.b.16.']) assert.deepEqual(kode(q), ['BM.B.16']);
  assert.ok(kode('', 'BM.G').length > 150 && kode('beton', 'BM.G').every((k) => k.startsWith('BM.G.')));
  assert.ok(kode('2.1.(1)').includes('BM.B.1'));
  assert.ok(kode('6.3').length > 10 && kode('6.3').every((k) => k.startsWith('BM.F.')));
});
test('bina marga: upah "jam" memakai upah harian, dan lampirannya ikut ke berkas proyek', () => {
  const u = usulkanHarga(siapkanWilayah(baca('harga-sulsel-2026')), { bagian: 'T', nama: 'Pekerja', satuan: 'jam' }, 1, 8);
  assert.deepEqual([u.status, u.calon[0].bagi], ['ragu', 8]);
  const a = ambil('BM.B.1'), p = { ...proyekBaru('2026-12-25'), ahsp: { [a.kode]: salinAhsp(a) }, rab: [itemBaru(1, { uraian: 'Galian', satuan: 'm3', volume: 1, ahsp: a.kode })] };
  const { proyek } = bacaBerkas(JSON.parse(JSON.stringify(buatBerkas(p, '2026-12-25T00:00:00Z'))));
  assert.equal(sumberResmi(proyek.ahsp[a.kode]).edaran, `SE 47/2026 Lamp. V hal. ${a.hal}`);
});
