/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Data dan alur Sumber Daya Air (Lampiran IV): koefisien, pencarian, berkas proyek, dan .xlsx.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bidangKode, tandaiBidang } from '../src/inti/bidang.js';
import { cari, siapkan } from '../src/inti/cari.js';
import { hitung, kunciHarga, sesuaikanJam } from '../src/inti/harga.js';
import { susunHasil } from '../src/inti/hasil.js';
import { bacaBerkas, buatBerkas, proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { hitungRab, itemBaru } from '../src/inti/rab.js';
import { sumberResmi } from '../src/inti/rujukan.js';
import { jadikanHarga, siapkanWilayah, usulkanHarga } from '../src/inti/wilayah.js';

const baca = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
const data = tandaiBidang(baca('ahsp-sda'), 'sda'), indeks = siapkan(data), ambil = (k) => data.analisis.find((a) => a.kode === k);

test('sda: kode unik dan terpisah dari Cipta Karya; yang tidak lengkap ditandai ragu', () => {
  const kode = data.analisis.map((a) => a.kode), ck = new Set(baca('ahsp-cipta-karya').analisis.map((a) => a.kode));
  assert.equal(new Set(kode).size, kode.length);
  assert.ok(kode.every((k) => bidangKode(k) === 'sda' && !ck.has(k) && /^[\w.]{1,40}$/.test(k)));
  for (const a of data.analisis) {
    assert.ok(a.pdf > 0 && a.nama, a.kode);
    if (a.ragu) continue;
    assert.ok(a.satuan && a.baris.length, a.kode);
    for (const b of a.baris) assert.ok(['T', 'B', 'P'].includes(b[0]) && b[1] && b[3] && b[4] > 0, `${a.kode} ${b}`);
  }
});
test('sda: koefisien yang dicocokkan dengan mata di halamannya', () => {
  const isi = (k) => ambil(k).baris.map((b) => [b[0], b[1], b[3], b[4]]);
  assert.deepEqual(isi('A.3.02.1b'), [['T', 'Pekerja', 'OJ', 0.1629], ['T', 'Tukang', 'OJ', 0.0814], ['T', 'Mandor', 'OJ', 0.0163], // PDF hal. 217
    ['P', "Excavator (Std.); Bucket 0,90 m3; 155 HP; Dm 6,6m'", 'Jam', 0.00962], ['P', 'Dump Truck 7 Ton; Bak 6 m3;130 HP (angkut 3 km)', 'Jam', 0.08143]]);
  assert.deepEqual(isi('A.3.09.2a.1.a').filter((b) => b[0] !== 'T').map((b) => b[3]), [1, 0.24, 0.045, 0.04, 0.02, 0.0293, 0.055, 0.055]); // PDF hal. 1378
  assert.ok(ambil('A.3.01.1c.4').ragu, 'lampirannya sendiri tidak konsisten di sini');
});
test('sda: pencarian menurut nama, kode, dan bab', () => {
  const kode = (q, bab) => cari(indeks, q, bab).map((a) => a.kode);
  for (const q of ['galian tanah', 'tanggul', 'pasangan batu', 'bronjong', 'bekisting', 'beton', 'geotekstil', 'tiang pancang', 'bored pile', 'u-ditch', 'pintu air', 'sumur bor', 'pipa baja']) assert.ok(kode(q).length, q);
  assert.deepEqual(kode('a.3.02.1b'), ['A.3.02.1b']);
  assert.ok(kode('A.3.05').length > 100 && kode('A.3.05').every((k) => k.startsWith('A.3.05')));
  assert.ok(kode('beton', 'A.1').every((k) => k.startsWith('A.1.')));
});
test('sda: upah per jam diusulkan dari upah harian dibagi 7, tidak otomatis pasti', () => {
  const u = usulkanHarga(siapkanWilayah(baca('harga-sulsel-2026')), { bagian: 'T', nama: 'Pekerja', satuan: 'OJ' }, 1);
  assert.equal(u.status, 'ragu');
  assert.equal(u.calon[0].bagi, 7);
});
test('jam kerja per hari: upah dari upah harian ikut berubah, ketikan dan koefisien tetap, berkas lama tetap 7', () => {
  const daftar = siapkanWilayah(baca('harga-sulsel-2026')), minta = { bagian: 'T', nama: 'Pekerja', satuan: 'OJ' }, isi = (jam) => jadikanHarga(daftar, minta, usulkanHarga(daftar, minta, 1, jam).calon[0]);
  const tujuh = isi(7), kunci = kunciHarga('Pekerja', 'OJ'), ketik = { nama: 'Mandor', satuan: 'OJ', harga: 30000, sumber: 'Toko ÷ 7 jam', tanggal: '', wilayah: '', ketik: true };
  assert.match(tujuh.sumber, / ÷ 7 jam$/);
  const ubah = sesuaikanJam({ [kunci]: tujuh, m: ketik }, 7.5);
  assert.deepEqual(ubah[kunci], isi(7.5));
  assert.equal(ubah[kunci].harga, Math.round(tujuh.harian / 7.5 * 100) / 100);
  assert.equal(ubah.m, ketik);
  assert.deepEqual(sesuaikanJam(ubah, 7)[kunci], tujuh);

  const p = { ...proyekBaru('2026-12-25'), jam: 8, harga: { [kunci]: isi(8) } }, berkas = JSON.parse(JSON.stringify(buatBerkas(p, '2026-12-25T00:00:00Z')));
  assert.deepEqual([bacaBerkas(berkas).proyek.jam, bacaBerkas(berkas).proyek.harga[kunci]], [8, isi(8)]);
  for (const jam of [0, -1, 25, '8']) assert.throws(() => bacaBerkas({ ...berkas, jam }), /berkas-rusak/);
  const { harian: _, ...lama } = tujuh, versi5 = { ...berkas, versi: 5, jam: undefined, harga: [{ ...lama, sumber: lama.sumber.replace(/ jam$/, '') }] };
  assert.deepEqual([bacaBerkas(versi5).proyek.jam, bacaBerkas(versi5).proyek.harga[kunci]], [7, tujuh]);
});
test('sda: lampiran asal ikut ke berkas proyek, kolom Sumber, dan .xlsx; berkas versi 4 tetap Cipta Karya', () => {
  const a = ambil('A.3.02.1b'), p = proyekBaru('2026-12-25');
  p.ahsp[a.kode] = salinAhsp(a);
  for (const b of a.baris) p.harga[kunciHarga(b[1], b[3])] = { nama: b[1], satuan: b[3], harga: 1000, sumber: 'Contoh', tanggal: '2026-12-01', wilayah: '' };
  p.rab = [itemBaru(1, { uraian: 'Buang tanah', satuan: 'm3', volume: 2, ahsp: a.kode })];
  const berkas = JSON.parse(JSON.stringify(buatBerkas(p, '2026-12-25T00:00:00Z'))), { proyek } = bacaBerkas(berkas);
  assert.equal(proyek.ahsp[a.kode].bidang, 'sda');
  assert.equal(hitung(a, p.harga, 10).total, 386.82); // (162,90 + 81,40 + 16,30 + 9,62 + 81,43) x 1,10
  assert.equal(sumberResmi(proyek.ahsp[a.kode]).edaran, 'SE 47/2026 Lamp. IV hal. 497');
  const isi = susunHasil(proyek, hitungRab(proyek)).flatMap((l) => l.baris.flat().map((s) => s?.v)).join('\n');
  assert.ok(isi.includes('Lampiran IV hal. 497 (PDF hal. 217)') && isi.includes('Lampiran IV (Sumber Daya Air)'));
  berkas.ahsp[0].bidang = 'lain';
  assert.throws(() => bacaBerkas(berkas), /berkas-rusak/);
  berkas.versi = 4; delete berkas.ahsp[0].bidang;
  assert.equal(sumberResmi(bacaBerkas(berkas).proyek.ahsp[a.kode]).lengkap.startsWith('Lampiran VI '), true);
});
