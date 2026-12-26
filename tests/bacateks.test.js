/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { bacaHuruf, bacaTeks, pecahCsv } from '../src/inti/bacateks.js';
import { bagianItem, kelompokkan, masukkanBagian } from '../src/inti/bagian.js';
import { siapkanPadanan, usulkan } from '../src/inti/daftar.js';
import { bisaDijawab, keluarga, tanya } from '../src/inti/tanya.js';

const P = siapkanPadanan(JSON.parse(await readFile(new URL('../data/ahsp-cipta-karya.json', import.meta.url), 'utf8')));
const baca = (s) => bacaTeks(s).baris.map((b) => (b.jenis === 'judul' ? [b.uraian] : [b.uraian, b.satuan, b.volume]));

test('satuan dan volume dikenali di belakang atau di depan', () => {
  assert.deepEqual(baca('1. Beton K-250 12,5 m3\n- Besi 1.250 kg\nKeramik 40x40 m2 25\n12 m3 pasangan batu kali\nUrugan pasir (5 m3)\nPintu (bh)\nCloset duduk 1 bh\nconcrete'), [
    ['Beton K-250', 'm3', 12.5], ['Besi', 'kg', 1250], ['Keramik 40x40', 'm2', 25], ['pasangan batu kali', 'm3', 12], ['Urugan pasir', 'm3', 5], ['Pintu', 'bh', null], ['Closet duduk', 'bh', 1], ['concrete', '', null]]);
});
test('ukuran pekerjaan bukan volume', () => {
  assert.deepEqual(baca('Galian tanah sedalam 2 m\nGalian tanah sedalam 2 m = 30 m3\nGenteng, m2\nPlesteran 1:4\nBeton f\'c 20 MPa'), [
    ['Galian tanah sedalam 2 m', '', null], ['Galian tanah sedalam 2 m', 'm3', 30], ['Genteng', 'm2', null], ['Plesteran 1:4', '', null], ["Beton f'c 20 MPa", '', null]]);
});
test('judul hanya yang berakhiran titik dua atau PEKERJAAN huruf besar', () => {
  assert.deepEqual(baca('Struktur:\nPEKERJAAN ATAP\nPekerjaan acian 3 m2\nPEKERJAAN ACIAN 3 m2'), [['Struktur'], ['PEKERJAAN ATAP'], ['Pekerjaan acian', 'm2', 3], ['PEKERJAAN ACIAN', 'm2', 3]]);
});
test('csv: pemisah, kutip, dan bukan tabel', () => {
  assert.deepEqual(pecahCsv('Uraian;Volume\r\n"Beton; K-250";12,5'), [['Uraian', 'Volume'], ['Beton; K-250', '12,5']]);
  assert.deepEqual(pecahCsv('Uraian,Volume\n"Beton ""A""","12,5"'), [['Uraian', 'Volume'], ['Beton "A"', '12,5']]);
  assert.equal(pecahCsv('beton\nbesi'), null);
});
test('huruf berkas: UTF-16, UTF-8 dengan BOM, Windows-1252, dan berkas biner', () => {
  assert.equal(bacaHuruf(Buffer.from('\ufeffm² ½', 'utf16le')), 'm² ½');
  assert.equal(bacaHuruf(Buffer.from('\ufeffm²')), 'm²');
  assert.equal(bacaHuruf(Buffer.from([0x6d, 0xb2])), 'm²');
  assert.throws(() => bacaHuruf(Buffer.from([1, 0, 2])), /teks-rusak/);
});

test('kata umum ditanya, tidak ditebak', () => {
  for (const [uraian, satuan, ciri] of [['concrete', 'm3', 'mutu'], ['rebar', 'kg', 'baja'], ['formwork', 'm2', 'unsur']]) {
    const k = keluarga(P, { uraian, satuan });
    assert.notEqual(k.usulan.status, 'cocok', uraian);
    assert.equal(tanya(P, k).ciri, ciri, uraian);
  }
});
test('jawaban menyaring sampai satu analisis, yang tertulis tidak ditanya lagi', () => {
  const k = keluarga(P, { uraian: 'besi polos', satuan: 'kg' });
  assert.deepEqual(k.tahu.baja, ['polos']);
  let j = {}, r = tanya(P, k, j);
  for (let i = 0; i < 8 && r.ciri; i += 1) { assert.notEqual(r.ciri, 'baja'); assert.ok(bisaDijawab(P, k, j, r.ciri, r.pilihan[0].nilai)); j = { ...j, [r.ciri]: r.pilihan[0].nilai }; r = tanya(P, k, j); }
  assert.match(r.selesai.kode, /^2\.2\.1\.1\./);
  assert.ok(!bisaDijawab(P, k, {}, 'baja', 'ulir'));
});
test('mutu K menawarkan mutu lampiran tepat di bawah dan di atasnya', () => {
  for (const [k, mpa] of [[225, 18.675], [250, 20.75]]) { const m = keluarga(P, { uraian: `beton sloof K-${k}`, satuan: 'm3' }).tahu.mutu; assert.ok(m.length === 2 && Math.min(...m) <= mpa && Math.max(...m) >= mpa, m.join()); }
});
test('mutu yang tertulis dalam MPa menang atas mutu K', () => {
  const mutu = (uraian) => keluarga(P, { uraian, satuan: 'm3' }).tahu.mutu?.slice().sort((a, b) => a - b);
  for (const s of ["Beton kolom K-300 (f'c 26,4 MPa)", 'Beton mutu f’c = 26,4 MPa (K 300)', 'Beton (K-300) mutu fc = 26,4 Mpa', 'Beton 26,4 MPa']) assert.deepEqual(mutu(s), [25, 28], s);
  assert.deepEqual(mutu("Beton f'c 25 MPa (K-300)"), [25]);
  assert.deepEqual(mutu('Beton K-300'), [21, 25]);
  assert.equal(mutu("Beton f'c 60 MPa"), undefined, 'tidak ada yang cukup kuat: semuanya tampil');
});
test('pipa menurut diameter menawarkan satuan m dan m aksen', () => {
  const k = keluarga(P, { uraian: 'pipa pvc 3"', satuan: 'm' }).calon.map((a) => a.kode);
  assert.ok(k.includes('6.4.1.8') && k.includes('9.1.1.2'), k.join());
});

test('bagian pekerjaan menurut urutan membangun', () => {
  assert.equal(bagianItem(P, { uraian: 'Galian tanah', satuan: 'm3' }), 'Pekerjaan tanah');
  assert.equal(bagianItem(P, { uraian: 'zzz qqq', satuan: 'ls' }), 'Pekerjaan lain-lain');
  for (const [u, s, n] of [['pembersihan lapangan', 'm2', 'persiapan'], ['pipa pvc 3"', 'm', 'sanitair dan plambing'], ['jendela', '', 'pintu dan jendela'], ['genteng metal', 'm2', 'atap']]) assert.equal(bagianItem(P, { uraian: u, satuan: s }), `Pekerjaan ${n}`);
  const b = kelompokkan(P, bacaTeks('Acian dinding 1 m2\nBeton 1 m3\nGalian tanah 1 m3\nBekisting 1 m2').baris);
  assert.deepEqual(b.map((x) => [x.nama, x.item.length]), [['Pekerjaan tanah', 1], ['Pekerjaan struktur', 2], ['Pekerjaan dinding dan plesteran', 1]]);
  const satu = masukkanBagian([], b, 1), dua = masukkanBagian(satu.rab, kelompokkan(P, bacaTeks('Beton 9 m3').baris), 100);
  assert.deepEqual(dua.rab.map((x) => x.uraian), ['Pekerjaan tanah', 'Galian tanah', 'Pekerjaan struktur', 'Beton', 'Bekisting', 'Beton', 'Pekerjaan dinding dan plesteran', 'Acian dinding']);
  assert.equal(new Set(dua.rab.map((x) => x.id)).size, dua.rab.length);
  assert.deepEqual(dua.id, [100]);
});
test('judul bagian yang disusun aplikasi tidak menjadikan item "Sesuai"', () => {
  for (const u of ['beton', 'besi', 'bekisting', 'galian tanah', 'keramik', 'plesteran', 'cat tembok', 'pondasi']) assert.equal(usulkan(P, { uraian: u, satuan: '' }, bagianItem(P, { uraian: u, satuan: '' })).status === 'cocok', usulkan(P, { uraian: u, satuan: '' }).status === 'cocok', u);
});
