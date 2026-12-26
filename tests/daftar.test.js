/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Impor daftar item: pembaca .xlsx, pengenalan kolom, dan usulan AHSP. Semua daftar di sini karangan.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { bacaXlsx } from '../src/inti/bacaxlsx.js';
import { bacaDaftar, belumCocok, pilihanBerlaku, pilihLembar, siapkanPadanan, tebakSusunan, unsur, usulkan } from '../src/inti/daftar.js';
import { itemBaru, judulBaru, pecahTempelan } from '../src/inti/rab.js';
import { keluarga } from '../src/inti/tanya.js';
import { buatXlsx } from '../src/inti/xlsx.js';

const XLSX = createRequire(import.meta.url)('xlsx');
const data = JSON.parse(await readFile(new URL('../data/ahsp-cipta-karya.json', import.meta.url), 'utf8')), padanan = siapkanPadanan(data);
const usul = (uraian, satuan, judul) => { const u = usulkan(padanan, { uraian, satuan }, judul); return [u.status, u.calon.map((c) => c.a.kode)]; };
const baca = (baris) => bacaDaftar(baris, tebakSusunan(baris));

const DAFTAR = [
  ['DAFTAR PEKERJAAN RUMAH CONTOH'], [],
  ['No', 'Uraian Pekerjaan', '', 'Sat.', 'Volume', 'Harga Satuan (Rp)', 'Jumlah (Rp)'], [1, 2, '', 3, 4, 5, 6],
  ['A', 'PEKERJAAN TANAH'], [1, 'Galian tanah', '', 'm3', 12.5, 90000, 1125000], [2, 'Urugan pasir & perataan', '', 'm3', '1.250,75'], ['', 'Jumlah A', '', '', '', '', 1125000],
  ['B', 'PEKERJAAN DINDING'], ['I', 'Lantai 1'], [1, 'Plesteran 1:4', '', 'm2', 40], [2, 'Acian dinding'],
];

test('.xlsx dari penulis lain dan dari aplikasi ini terbaca sama', async () => {
  const buku = XLSX.utils.book_new(), lembar = XLSX.utils.aoa_to_sheet(DAFTAR);
  lembar.E6 = { t: 'n', v: 12.5, f: '5*2.5' };
  lembar.G6 = { t: 'e', v: 0x17 };
  XLSX.utils.book_append_sheet(buku, XLSX.utils.aoa_to_sheet([['rahasia']]), 'Sembunyi');
  XLSX.utils.book_append_sheet(buku, lembar, 'RAB & Lain');
  buku.Workbook = { Sheets: [{ Hidden: 1 }, { Hidden: 0 }] };
  for (const opsi of [{ bookSST: true, compression: true }, { bookSST: false, compression: false }]) {
    const [satu, dua] = await bacaXlsx(XLSX.write(buku, { type: 'buffer', bookType: 'xlsx', ...opsi }));
    assert.equal(satu.tersembunyi, true);
    assert.equal(dua.nama, 'RAB & Lain');
    assert.deepEqual(dua.baris[5], [1, 'Galian tanah', '', 'm3', 12.5, 90000], 'rumus dibaca nilainya, sel galat dikosongkan');
    assert.equal(dua.baris[6][1], 'Urugan pasir & perataan');
  }
  const [milik] = await bacaXlsx(await buatXlsx([{ nama: 'Daftar', baris: [['Uraian', 'a < b & "c"'], [{ v: 3, f: '1+2' }]] }]));
  assert.deepEqual(milik.baris, [['Uraian', 'a < b & "c"'], [3]]);
});

test('berkas yang tidak bisa dibaca ditolak dengan alasan', async () => {
  await assert.rejects(bacaXlsx(Uint8Array.of(0xd0, 0xcf, 0x11, 0xe0)), /xls-lama/);
  await assert.rejects(bacaXlsx(new TextEncoder().encode('bukan excel')), /xlsx-rusak/);
  const utuh = await buatXlsx([{ nama: 'A', baris: [['x']] }]);
  await assert.rejects(bacaXlsx(utuh.slice(0, utuh.length - 40)), /xlsx-rusak/);
  await assert.rejects(bacaXlsx(new Uint8Array(31e6)), /xlsx-besar/);
});

test('kepala, kolom, judul, item, dan baris yang dilewati', () => {
  const s = tebakSusunan(DAFTAR);
  assert.deepEqual(s, { kepala: 2, kolom: { no: 0, uraian: 1, satuan: 3, volume: 4, harga: -1 } }, 'harga tidak ikut kecuali dipilih');
  const r = bacaDaftar(DAFTAR, s);
  assert.deepEqual(r.baris.map((b) => (b.jenis === 'judul' ? [b.tingkat, b.uraian] : [b.uraian, b.satuan, b.volume, b.harga])), [
    [0, 'PEKERJAAN TANAH'], ['Galian tanah', 'm3', 12.5, null], ['Urugan pasir & perataan', 'm3', 1250.75, null],
    [0, 'PEKERJAAN DINDING'], [1, 'Lantai 1'], ['Plesteran 1:4', 'm2', 40, null], ['Acian dinding', '', null, null]]);
  assert.deepEqual(r.dilewati, ['1 | 2 | 3 | 4 | 5 | 6', 'Jumlah A | 1125000']);
  assert.equal(bacaDaftar(DAFTAR, { ...s, kolom: { ...s.kolom, harga: 5 } }).baris[1].harga, 90000);
});

test('daftar tanpa kepala dan daftar nama saja', () => {
  const r = baca(pecahTempelan('1\tGalian tanah\tm3\t1,250.50\n2\tAcian\tm2\t20.5\n'));
  assert.deepEqual(r.baris.map((b) => [b.uraian, b.satuan, b.volume]), [['Galian tanah', 'm3', 1250.5], ['Acian', 'm2', 20.5]]);
  assert.deepEqual(baca(pecahTempelan('Galian tanah\nAcian dinding\n')).baris.map((b) => b.jenis), ['item', 'item']);
  assert.equal(tebakSusunan([[], [1, 2]]).kolom.uraian, -1);
});

test('sheet RAB dipilih walaupun daftar harga dan petunjuk lebih panjang', () => {
  const harga = [['No', 'Uraian', 'Satuan', 'Harga Satuan'], ...Array.from({ length: 30 }, (_, i) => [i + 1, `Bahan ${i}`, 'kg', 1000])], petunjuk = Array.from({ length: 40 }, (_, i) => [`Kalimat petunjuk ${i}`]);
  assert.deepEqual(pilihLembar([{ baris: petunjuk }, { baris: harga }, { baris: DAFTAR }]), { hasil: [40, 30, 4], pilih: 2 });
});

test('usulan: sesuai hanya bila semua cirinya sama', () => {
  assert.deepEqual(usul('Acian dinding', 'm2'), ['cocok', ['3.7.8']]);
  assert.equal(usul('Pasang closet jongkok', 'bh')[1][0], '3.18.3.2');
  const [status, kode] = usul('Plesteran dinding 1 pc : 4 ps', 'm2');
  assert.equal(kode[0], '3.7.4');
  assert.notEqual(status, 'tidak');
  for (const [uraian, satuan] of [['Acian dinding', 'm3'], ['Acian dinding', ''], ['Lampu TL 40 watt', 'bh'], ['Galian tanah', 'm3'], ['Kolom beton 30/30 K-250', 'm3']]) assert.notEqual(usul(uraian, satuan)[0], 'cocok', `${uraian} per ${satuan}`);
  for (const uraian of ['Mobilisasi alat', 'Sewa direksi keet mewah', 'Zzz', '']) assert.equal(usul(uraian, 'ls')[0], 'tidak', uraian);
});

test('usulan: mutu beton, unsur bangunan, dan judul di atasnya', () => {
  const mutu = (kode) => data.analisis.find((a) => a.kode === kode).nama;
  assert.match(mutu(usul('Kolom beton 30/30 K-250', 'm3')[1][0]), /beton.*20|beton.*21/i);
  assert.match(mutu(usul('Cor sloof 15/20 K-175', 'm3')[1][0]), /beton.*1[45]/i);
  assert.ok(!usul('Bongkaran dinding bata', 'm3')[1].length || /bongkar/i.test(mutu(usul('Bongkaran dinding bata', 'm3')[1][0])));
  assert.doesNotMatch(mutu(usul('Dinding bata merah 1:4', 'm2')[1][0]), /bongkar/i);
});

test('usulan: salah ketik, imbuhan, dan istilah lapangan', () => {
  const pertama = (uraian, satuan, kode) => { const [status, calon] = usul(uraian, satuan); assert.equal(calon[0], kode, uraian); return status; };
  assert.equal(pertama('Pas. Glass Blockk', 'm2', '3.6.3.4'), 'ragu'); // ejaan tebakan tidak pernah "sesuai"
  pertama('Menggali Tanah Biasa Sedalam 2 m', 'm3', '1.2.1.1.4');
  pertama('Pas. Lantai Homogenous Tile uk. 60 x 60 cm Doff', 'm2', '3.9.4.9');
  pertama('Pas. Dinding Bata Merah Tebal 1 Bata, 1SP : 6PP', 'm2', '3.6.1.5');
  pertama('Pemasangan Clean Out 4"', 'bh', '6.5.12.4');
  assert.notEqual(usul('Buang puing', 'm3')[0], 'cocok');
  assert.match(padanan.daftar.find((x) => x.a.kode === usul('Rabat Bawah Lantai t=5cm', 'm3')[1][0]).a.nama, /beton.*10 MPa/i);
});

test('item yang belum diputuskan digabung bila uraian, satuan, dan judulnya sama', () => {
  const rab = [judulBaru(1, 'Lantai 1'), itemBaru(2, { uraian: 'Acian', satuan: 'm2', volume: 5 }), itemBaru(3, { uraian: 'acian ', satuan: 'm2', volume: 7 }), itemBaru(4, { uraian: 'Pagar', sendiri: true }), itemBaru(5, { uraian: 'Beton', ahsp: '1' }), itemBaru(6), judulBaru(7, 'Lantai 2'), itemBaru(8, { uraian: 'Acian', satuan: 'm2' })];
  assert.deepEqual(belumCocok(rab).map((k) => [k.id, k.volume, k.judul]), [[[2, 3], [5, 7], 'Lantai 1'], [[8], [null], 'Lantai 2']]);
});

const KEPALA_TENDER = ['Uraian', 'Satuan', 'Volume', 'Harga Satuan'];
const TENDER = [
  KEPALA_TENDER, ['A. PEKERJAAN STRUKTUR', '', 1], ['Lantai 1', '', 1],
  ['A. Kolom', '', 1], ['1. Kolom K1 (30 x 30)', '', 1], ['a. Bekisting 2x Pakai', 'm2', 24, 150000], ['b. Pembesian', '', 1], ['- Besi Polos D10', 'kg', 310, 17000], ['c. Beton', 'm3', 2.5, 1000000],
  ['2. Kolom K2 (20 x 20)', '', 1], ['a. Bekisting 2x Pakai', 'm2', 11, 150000], ['b. Pembesian', '', 1], ['- Besi Polos D10', 'kg', 90, 17000],
  ['B. Balok', '', 1], ['1. Balok B1 (20 x 30)', '', 1], ['a. Bekisting 2x Pakai', 'm2', 33, 160000], ['b. Pembesian', '', 1], ['- Besi Polos D10', '', 205, 17000],
  ['B. PEKERJAAN LAIN', '', 1], ['Papan nama', '', 1, 400000], ['Mobilisasi', 'ls', 1, 900000], ['Total', '', '', ''], ['Dibuat oleh, Budi'],
];
test('judul tender yang bervolume 1 tetap judul, item yang lupa bersatuan tetap item', () => {
  const s = tebakSusunan(TENDER), r = bacaDaftar(TENDER, { ...s, kolom: { ...s.kolom, harga: 3 } }), judul = r.baris.filter((b) => b.jenis === 'judul');
  assert.deepEqual([r.item, r.judulBervolume], [9, 11]);
  assert.deepEqual(r.baris.filter((b) => b.jenis === 'item' && !b.satuan).map((b) => b.uraian), ['- Besi Polos D10', 'Papan nama'], 'bervolume selain 1 atau berharga');
  assert.deepEqual(judul.filter((b) => b.tingkat === 0).map((b) => b.uraian), ['A. PEKERJAAN STRUKTUR', 'B. PEKERJAAN LAIN'], 'huruf besar memuat "A. Kolom"');
  // Polanya tidak ajek: terlalu sedikit, judul lain bervolume kosong, atau barisnya menutup daftar.
  const item = (...b) => { const x = baca([KEPALA_TENDER, ...b]); return [x.item, x.judulBervolume]; }, isi = ['Acian', 'm2', 5], lupa = (n) => [`Lupa ${n}`, '', 1];
  assert.deepEqual(item(lupa(1), isi, lupa(2), isi), [4, 0]);
  assert.deepEqual(item(['PEKERJAAN DINDING'], lupa(1), isi, lupa(2), lupa(3), isi, ['PEKERJAAN LAIN'], isi), [6, 0]);
  assert.deepEqual(item(isi, lupa(1), isi, lupa(2), lupa(3)), [5, 0]);
});

test('item struktur digabung per unsur bangunan, bukan per judul terdekat', () => {
  const s = tebakSusunan(TENDER), rab = bacaDaftar(TENDER, s).baris.map((b, i) => ({ ...b, id: i + 1 })), k = belumCocok(rab), cari = (p) => k.filter((x) => p.test(x.uraian)).map((x) => [x.unsur.join(), x.id.length]);
  assert.deepEqual(cari(/Bekisting/), [['kolom', 2], ['balok', 1]]);
  assert.deepEqual(cari(/Besi/).slice(0, 1), [['kolom', 2]]);
  const [kolom, balok] = k.filter((x) => /Bekisting/.test(x.uraian)).map((x) => keluarga(padanan, x, x.judul, x.unsur).calon.map((a) => a.nama));
  assert.ok(kolom.length && kolom.every((n) => /kolom/i.test(n)), kolom.join());
  assert.ok(balok.length && balok.every((n) => /balok/i.test(n)), balok.join());
  assert.deepEqual(k.find((x) => /Bekisting/.test(x.uraian)).letak, ['1. Kolom K1 (30 x 30)', '2. Kolom K2 (20 x 20)']);
  // Unsur di item menang atas judulnya, dan bekisting pondasi di bawah judul kolom tetap ditanyakan.
  assert.ok(keluarga(padanan, { uraian: 'Bekisting balok', satuan: 'm2' }, 'Kolom K1', ['kolom']).calon.every((a) => /balok/i.test(a.nama)));
  assert.ok(keluarga(padanan, { uraian: 'Bekisting pondasi', satuan: 'm2' }, 'Pedestal kolom', ['kolom']).calon.length > 1);
  // Pilihan untuk kolom tidak diingat untuk balok; tulangan kolom dan balok memang satu analisis.
  const a = (kode) => data.analisis.find((x) => x.kode === kode), [bk, bb] = k.filter((x) => /Bekisting/.test(x.uraian)), besi = { uraian: 'Besi polos D10', unsur: ['balok'] };
  assert.deepEqual([pilihanBerlaku(bk, a('2.2.1.3.3')), pilihanBerlaku(bb, a('2.2.1.3.3')), pilihanBerlaku({ uraian: 'Bekisting', unsur: [] }, a('2.2.1.3.3')), pilihanBerlaku(besi, a('2.2.1.1.3'))], [true, false, false, true]);
  assert.deepEqual(['Sloef S1', 'Poer Plat P1', 'Foot plat', 'Pembesian'].map((x) => unsur(x)[0]), ['sloof', undefined, 'telapak', undefined]);
});

test('tahap pekerjaan di judul tetap membedakan item yang tidak menyebutnya', () => {
  const rab = [judulBaru(1, 'Saluran'), judulBaru(2, 'Galian', 1), itemBaru(3, { uraian: 'Tanah biasa', satuan: 'm3' }), judulBaru(4, 'Urugan', 1), itemBaru(5, { uraian: 'Tanah biasa', satuan: 'm3' })];
  assert.deepEqual(belumCocok(rab).map((k) => [k.id, k.letak]), [[[3], ['Saluran › Galian']], [[5], ['Saluran › Urugan']]]);
});
