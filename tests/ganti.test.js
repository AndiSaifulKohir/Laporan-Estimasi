/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bandingkan, dariHarga, dariWilayah, terapkanGanti } from '../src/inti/ganti.js';
import { hitung } from '../src/inti/harga.js';
import { bacaBerkas, buatBerkas, proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { hargaPerlu, hitungRab, itemBaru } from '../src/inti/rab.js';
import { bedaAnggapan, siapkanWilayah } from '../src/inti/wilayah.js';

const wilayah = siapkanWilayah(JSON.parse(readFileSync(new URL('../data/harga-sulsel-2026.json', import.meta.url))));
const KODE = 'x', h = (nama, satuan, harga, lain) => ({ nama, satuan, harga, sumber: 'Toko', tanggal: '', wilayah: '', ...lain });
function contoh(harga) {
  const p = { ...proyekBaru('2026-12-25'), harga, rab: [itemBaru(1, { ahsp: KODE, volume: 1 })] };
  p.ahsp[KODE] = salinAhsp({ kode: KODE, nama: KODE, satuan: 'm3', baris: [['T', 'Pekerja', 'L.01', 'OH', 1, '1'], ['B', 'Semen Portland', '', 'kg', 10, '10'], ['B', 'Pasir ajaib', '', 'm3', 1, '1']] });
  return p;
}

test('PPN dikeluarkan dengan membagi, hanya dari harga bertanda, dan tidak bila tarifnya 0', () => {
  const p = contoh({ 'pekerja|oh': h('Pekerja', 'OH', 111000), 'semen portland|kg': h('Semen Portland', 'kg', 1110, { ppn: true }), 'pasir ajaib|m3': h('Pasir ajaib', 'm3', 100) });
  const nilai = (pajak) => hitung(p.ahsp[KODE], p.harga, 10, pajak).jumlah;
  assert.deepEqual([nilai(11), nilai(0)], [{ T: 111000, B: 10100, P: 0 }, { T: 111000, B: 11200, P: 0 }]);
  assert.equal(hitungRab(p).total, hitung(p.ahsp[KODE], p.harga, p.persen, p.pajak).total);
});

test('berkas proyek lama: tanda PPN tidak ada, jadi totalnya tetap', () => {
  const p = contoh({ 'pekerja|oh': h('Pekerja', 'OH', 1), 'semen portland|kg': h('Semen Portland', 'kg', 1110, { sumber: 'Pergub Sulsel 10/2025' }), 'pasir ajaib|m3': h('Pasir ajaib', 'm3', 1, { ppn: true, ketik: true }) });
  const buka = bacaBerkas({ ...buatBerkas(p, '2026-12-25T00:00:00Z'), versi: 2 }).proyek;
  assert.equal(buka.harga['semen portland|kg'].ppn, undefined);
  assert.deepEqual(bacaBerkas(buatBerkas(p, '2026-12-25T00:00:00Z')).proyek.harga, p.harga);
});

test('ganti sumber: ketikan tidak dicentang, yang tidak ada tetap dan ditandai, objek lama tidak diubah', () => {
  const lama = { 'pekerja|oh': h('Pekerja', 'OH', 5, { ketik: true }), 'semen portland|kg': h('Semen Portland', 'kg', 5, { ketik: false }), 'pasir ajaib|m3': h('Pasir ajaib', 'm3', 7) }, p = contoh(lama), beku = structuredClone(lama);
  const hasil = bandingkan(hargaPerlu(p), dariHarga({ 'pekerja|oh': h('Pekerja', 'OH', 6), 'semen portland|kg': h('Semen Portland', 'kg', 6) }));
  assert.deepEqual(hasil.ganti.map((g) => [g.h.nama, g.ketik, g.pilih]), [['Pekerja', true, false], ['Semen Portland', false, true]]);
  const baru = terapkanGanti(lama, hasil);
  assert.deepEqual(Object.values(baru).map((x) => [x.harga, x.tertinggal]), [[5, undefined], [6, undefined], [7, true]]);
  assert.deepEqual(lama, beku);
});

test('ganti zona: yang meragukan tidak dicentang; pilihan pengguna diikuti ke zona baru', () => {
  const p = contoh({}), kosong = bandingkan(hargaPerlu(p), dariWilayah(wilayah, 1)), semen = kosong.ganti.find((g) => g.h.nama === 'Semen Portland');
  assert.equal(semen.pilih, false);
  p.harga = { 'semen portland|kg': semen.calon[0] };
  assert.equal(bandingkan(hargaPerlu(p), dariWilayah(wilayah, 1)).sama, 1);
  const dua = bandingkan(hargaPerlu(p), dariWilayah(wilayah, 2)).ganti.find((g) => g.h.nama === 'Semen Portland');
  assert.ok(dua.pilih && /Zona 2/.test(dua.calon[0].wilayah), JSON.stringify(dua.calon[0]));
});

test('hanya harga daftar wilayah bertanda PPN yang ditawarkan untuk dipakai utuh', () => {
  const p = contoh({ 'pekerja|oh': h('Pekerja', 'OH', 1, { sumber: 'Pergub Sulsel 10/2025' }), 'semen portland|kg': h('Semen Portland', 'kg', 1110, { sumber: 'Pergub Sulsel 10/2025', ppn: true }), 'pasir ajaib|m3': h('Pasir ajaib', 'm3', 1, { ppn: true }) });
  assert.deepEqual(bedaAnggapan(hargaPerlu(p)).map((x) => x.nama), ['Semen Portland']);
  p.harga['semen portland|kg'].ppn = undefined;
  assert.deepEqual(bedaAnggapan(hargaPerlu(p)), [], 'berkas tanpa tanda memang dipakai utuh');
});
