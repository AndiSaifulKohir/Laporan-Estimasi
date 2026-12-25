/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cari, siapkan } from '../src/inti/cari.js';

const data = JSON.parse(readFileSync(new URL('../data/ahsp-cipta-karya.json', import.meta.url), 'utf8')), indeks = siapkan(data);
const kode = (q, bab) => cari(indeks, q, bab).map((a) => a.kode);

test('data: kode unik, setiap analisis punya halaman, satuan, dan koefisien, atau ditandai ragu', () => {
  assert.equal(data.analisis.length, 2841);
  assert.equal(new Set(data.analisis.map((a) => a.kode)).size, data.analisis.length);
  for (const a of data.analisis) {
    assert.ok(a.pdf > 0 && a.nama && a.satuan, a.kode);
    if (a.ragu) continue;
    const isi = a.baris.filter((b) => b[4] !== null);
    assert.ok(isi.length, a.kode);
    for (const b of isi) assert.ok(['T', 'B', 'P'].includes(b[0]) && b[1] && b[3] && b[4] > 0, `${a.kode} ${b}`);
  }
});
test('data: titik ribuan kerikil dibaca 1009 kg, bukan 1,009 kg', () => {
  const b = data.analisis.find((a) => a.kode === '2.2.1.4.1').baris.find((x) => x[1] === 'Kerikil');
  assert.equal(b[4], 1009);
  assert.equal(b[5], '1.009');
});
test('cari: pekerjaan rumah tinggal ketemu dengan istilah lapangan', () => {
  assert.equal(kode('bekisting kolom')[0], '2.2.1.3.3');
  assert.ok(kode('pondasi').includes('2.2.2.1.2'));
  assert.ok(kode('hebel').includes('3.6.4.2'));
  assert.ok(kode('kloset duduk').includes('3.18.3.1'));
  assert.equal(kode('acian')[0], '3.7.8');
  for (const q of ['pondasi batu kali', 'besi kolom', 'beton 20 MPa', 'bata merah', 'lantai keramik', 'pintu', 'genteng', 'plafon', 'stop kontak', 'cat tembok', 'urugan pasir']) assert.ok(kode(q).length, q);
});
test('cari: pembongkaran tidak mendahului pekerjaan baru kecuali diminta', () => {
  assert.ok(!kode('bata merah')[0].startsWith('1.6'));
  assert.ok(kode('bongkar bata merah')[0].startsWith('1.6'));
});
test('cari: kode, bagian, dan pencarian tanpa hasil', () => {
  assert.equal(kode('2.2.1.5').length, 11);
  assert.deepEqual(kode('2.2.1.1.1.a'), ['2.2.1.1.1a']);
  assert.ok(kode('beton', '3').every((k) => k.startsWith('3.')));
  assert.deepEqual(kode('beton', '10').filter((k) => !k.startsWith('10.')), []);
  assert.deepEqual(kode('kapal selam'), []);
  assert.deepEqual(kode('((('), []);
});
