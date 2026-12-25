/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bacaAngka, tebakFormat } from '../src/inti/angka.js';
import { bacaBerkas, buatBerkas, proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { ambilHarga, bacaTempelanHarga, bacaTempelanRab, bacaTempelanVolume, barisHitung, hargaPerlu, hitungRab, hitungVolume, itemBaru, judulBaru, pecahTempelan, halanganImpor } from '../src/inti/rab.js';

const contoh = () => ({ ...proyekBaru('2026-12-25'), nama: 'Rumah contoh', rab: [
  judulBaru(1, 'Pekerjaan tanah'),
  itemBaru(2, { uraian: 'Galian', satuan: 'm3', harga: 90000, hitung: [barisHitung({ uraian: 'As 1', jumlah: 2, p: 10, l: 0.6, t: 0.8 }), barisHitung({ tanda: -1, p: 1, l: 0.6, t: 0.8 })] }),
  itemBaru(3, { uraian: 'Urugan kembali', satuan: 'm3', harga: 30000, hitung: [barisHitung({ jumlah: 0.25, dari: 2 })] }),
  judulBaru(4, 'Struktur'), judulBaru(5, 'Beton', 1), itemBaru(6, { uraian: 'Kolom', satuan: 'm3', volume: 2, harga: 1000000 }), judulBaru(7, 'Baja', 1), itemBaru(8, { uraian: 'Tulangan', satuan: 'kg', volume: 10 }),
] });

test('angka: format Indonesia, Inggris, dan yang bisa berarti dua hal', () => {
  assert.equal(bacaAngka('1.250,5'), 1250.5);
  assert.equal(bacaAngka('1,250.5'), 1250.5);
  assert.equal(bacaAngka('Rp 1.250'), 1250);
  assert.equal(bacaAngka('1,250'), 1.25);
  assert.equal(bacaAngka('0.125'), 0.125);
  assert.equal(bacaAngka('12.5'), 12.5);
  for (const x of ['', '-1', 'abc', '1.2.3', '=1+1', '1e5']) assert.equal(bacaAngka(x), null, x);
  assert.equal(tebakFormat(['1,250', '3.5']), 'en');
  assert.equal(tebakFormat(['1.250', '3']), 'id');
});

test('volume: pengurangan, acuan ke item lain, dan acuan yang bermasalah tidak menghasilkan angka', () => {
  const { rab } = contoh(), v = hitungVolume(rab);
  assert.deepEqual([v.get(2).nilai, v.get(3).nilai], [9.12, 2.28]);
  rab[1].hitung.push(barisHitung({ dari: 3 }));
  const putar = hitungVolume(rab);
  assert.deepEqual([putar.get(2).galat, putar.get(3).galat, putar.get(3).nilai], ['putar', 'putar', null]);
  assert.equal(hitungVolume([itemBaru(1, { hitung: [barisHitung({ dari: 9 })] })]).get(1).galat, 'hilang');
  assert.equal(hitungVolume([itemBaru(1, { hitung: [barisHitung({ tanda: -1, p: 2 })] })]).get(1).galat, 'negatif');
  const tunggu = hitungVolume([itemBaru(1), itemBaru(2, { hitung: [barisHitung({ p: 5 }), barisHitung({ dari: 1 })] })]).get(2);
  assert.deepEqual([tunggu.nilai, tunggu.galat], [null, null], 'acuan kosong: jangan menjumlah sebagian');
});

test('RAB: nomor, jumlah bertingkat, item tanpa harga dihitung sebagai belum lengkap, PPN', () => {
  const h = hitungRab(contoh());
  assert.deepEqual(h.baris.map((b) => b.no), ['A', '1', '2', 'B', 'I', '1', 'II', '1']);
  assert.deepEqual(h.baris.map((b) => b.jumlah), [889200, 820800, 68400, 2000000, 2000000, 2000000, 0, null]);
  assert.deepEqual([h.total, h.ppn, h.akhir, h.belum], [2889200, 317812, 3207012, 1]);
  assert.equal(halanganImpor(h), null);
});

test('AHSP di RAB: harga ikut harga dasar, satuan berbeda ditandai', () => {
  const p = contoh();
  p.ahsp['1.1'] = salinAhsp({ kode: '1.1', nama: 'Uji', satuan: 'm3', hal: '10', pdf: 5, baris: [['', '', '', '', null, ''], ['T', 'Pekerja', 'L.01', 'OH', 0.5, '0,5']] });
  Object.assign(p.rab[7], { ahsp: '1.1' });
  let b = hitungRab(p).baris[7];
  assert.deepEqual([b.hargaSatuan, b.kurang, b.bedaSatuan], [null, 1, 'm3']);
  p.harga['pekerja|oh'] = { nama: 'Pekerja', satuan: 'OH', harga: 100000, sumber: '', tanggal: '', wilayah: '' };
  b = hitungRab(p).baris[7];
  assert.deepEqual([b.hargaSatuan, b.jumlah], [55000, 550000]);
  assert.deepEqual(bacaBerkas(JSON.parse(JSON.stringify(buatBerkas(p, '2026-12-25T00:00:00Z')))).proyek, p);
});

test('berkas proyek: versi 1 tetap terbaca, isi RAB yang rusak ditolak, analisis tak terpakai dibuang', () => {
  const p = contoh(), kini = '2026-12-25T00:00:00Z', { rab, ahsp, pajak, ...lama } = buatBerkas(p, kini);
  assert.deepEqual(bacaBerkas({ ...lama, versi: 1 }).proyek.rab, []);
  p.ahsp['9.9'] = salinAhsp({ kode: '9.9', nama: 'Tak terpakai', satuan: 'm', baris: [] });
  assert.deepEqual(buatBerkas(p, kini).ahsp, []);
  const rusak = (ubah) => { const b = JSON.parse(JSON.stringify(buatBerkas(contoh(), kini))); ubah(b); assert.throws(() => bacaBerkas(b), /berkas-rusak/); };
  rusak((b) => { b.rab[1].id = 1; });
  rusak((b) => { b.rab[0].tingkat = 7; });
  rusak((b) => { b.rab[1].ahsp = '__proto__'; });
  rusak((b) => { b.rab[1].hitung[0].p = 'x'; });
  rusak((b) => { b.pajak = -1; });
});

test('tempelan RAB dari Excel: nomor, judul bertingkat, angka, dan baris total', () => {
  const sel = pecahTempelan('No\tUraian\tSatuan\tVolume\tHarga\r\nA\tPERSIAPAN\r\n1\tPembersihan\tm2\t1.250,50\t15.000\r\nB\tSTRUKTUR\r\nI\tBeton\r\n1\t"Kolom ""K1""\nlantai 1"\tm3\t2,5\t4.500.000\r\n\tTOTAL\t\t\t99\r\n');
  const { baris, dilewati } = bacaTempelanRab(sel);
  assert.deepEqual(baris.map((b) => [b.jenis, b.tingkat, b.uraian, b.volume, b.harga]), [['judul', 0, 'PERSIAPAN', undefined, undefined], ['item', undefined, 'Pembersihan', 1250.5, 15000], ['judul', 0, 'STRUKTUR', undefined, undefined], ['judul', 1, 'Beton', undefined, undefined], ['item', undefined, 'Kolom "K1" lantai 1', 2.5, 4500000]]);
  assert.equal(dilewati, 2);
  assert.deepEqual(bacaTempelanRab([['Kolom'], ['Balok']]).baris.map((b) => b.jenis), ['item', 'item']);
  assert.deepEqual(bacaTempelanVolume([['As 1', '2', '3,5', '', ''], ['Bukaan', '-1', '0,9', '2,1', '']]).baris.map((b) => [b.tanda, b.jumlah, b.p, b.l]), [[1, 2, 3.5, null], [-1, 1, 0.9, 2.1]]);
});

test('harga yang diperlukan: satu kali per nama dan satuan; proyek lama dan Excel hanya mengisi yang cocok', () => {
  const a = (kode, baris) => salinAhsp({ kode, nama: kode, satuan: 'm3', baris }), p = proyekBaru('2026-12-25');
  p.ahsp = { a: a('a', [['T', 'Pekerja', 'L.01', 'OH', 1, '1'], ['B', 'Kerikil', '', 'm3', 1, '1']]), b: a('b', [['B', 'Kerikil', '', 'kg', 5, '5'], ['T', 'Pekerja', 'L.01', 'OH', 2, '2']]) };
  p.rab = [itemBaru(1, { ahsp: 'a' }), itemBaru(2, { ahsp: 'b' }), itemBaru(3, { ahsp: 'b' })];
  assert.deepEqual(hargaPerlu(p).map((h) => [h.nama, h.satuan, h.dipakai]), [['Pekerja', 'OH', 3], ['Kerikil', 'm3', 1], ['Kerikil', 'kg', 2]]);
  const h = (nama, satuan, harga) => ({ nama, satuan, harga, sumber: 'Lama', tanggal: '2026-01-01', wilayah: '' });
  p.harga['pekerja|oh'] = h('Pekerja', 'OH', 1);
  const r = ambilHarga(p, { harga: { 'pekerja|oh': h('Pekerja', 'OH', 2), 'kerikil|kg': h('Kerikil', 'kg', 3), 'pasir|m3': h('Pasir', 'm3', 4) } });
  assert.deepEqual([Object.keys(r.harga), r.sisa], [['kerikil|kg'], 1]);
  const x = bacaTempelanHarga([['Uraian', 'Satuan', 'Harga (Rp)'], ['KERIKIL', 'M3', '352.300', 'Toko A', '2026-12-01', 'Makassar', 'Ya'], ['Kerikil', 'zak', '9'], ['Pekerja', 'OH', '']], p, { sumber: 'Survei', tanggal: '', wilayah: '' });
  assert.deepEqual(x.harga, { 'kerikil|m3': { nama: 'Kerikil', satuan: 'm3', harga: 352300, sumber: 'Toko A', tanggal: '2026-12-01', wilayah: 'Makassar', ketik: false, ppn: true } });
  assert.deepEqual(x.tidakCocok, ['Kerikil (zak)']);
});
