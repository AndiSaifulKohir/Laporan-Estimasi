/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { langkahProyek } from '../src/inti/langkah.js';
import { proyekBaru } from '../src/inti/proyek.js';
import { barisHitung, hargaPerlu, itemBaru, judulBaru } from '../src/inti/rab.js';

const ringkas = (p, u = false) => langkahProyek(p, u).map((l) => `${l.kini ? '>' : ''}${l.kunci}:${l.selesai ? 'ok' : l.sisa}`).join(' ');
const analisis = { kode: '1.1', nama: 'Galian', satuan: 'm3', hal: 1, pdf: 1, baris: [['T', 'Pekerja', '', 'OH', 0.5, '0,5', 0, ''], ['T', 'Mandor', '', 'OH', 0.1, '0,1', 0, '']] };

test('langkah mengikuti isi proyek dan mundur lagi bila isinya berubah', () => {
  const p = proyekBaru('2026-12-25');
  assert.equal(ringkas(p), '>item:null ahsp:null volume:null harga:null unduh:null');
  p.rab = [judulBaru(1, 'Tanah')];
  assert.match(ringkas(p), /^>item:null/, 'judul saja belum berarti ada item');
  p.rab.push(itemBaru(2, { uraian: 'Galian' }), itemBaru(3, { uraian: 'Lain', volume: 0 }));
  assert.equal(ringkas(p), 'item:ok >ahsp:2 volume:1 harga:null unduh:null');
  p.ahsp['1.1'] = analisis;
  p.rab[1].ahsp = '1.1';
  assert.equal(ringkas(p), 'item:ok >ahsp:1 volume:1 harga:2 unduh:null');
  p.rab[2].sendiri = true;
  assert.equal(ringkas(p), 'item:ok ahsp:ok >volume:1 harga:3 unduh:null', 'item harga sendiri juga perlu harga');
  p.rab[2].harga = 5000;
  p.rab[1].hitung = [barisHitung({ dari: 9 })];
  assert.match(ringkas(p), />volume:1/, 'volume yang galat belum selesai');
  p.rab[1].hitung = [barisHitung({ p: 2 })];
  for (const h of hargaPerlu(p)) p.harga[h.kunci] = { nama: h.nama, satuan: h.satuan, harga: 100000 };
  assert.equal(ringkas(p), 'item:ok ahsp:ok volume:ok harga:ok >unduh:0');
  assert.equal(ringkas(p, true), 'item:ok ahsp:ok volume:ok harga:ok unduh:ok');
  p.rab.push(itemBaru(4, { uraian: 'Baru' }));
  assert.equal(ringkas(p, true), 'item:ok >ahsp:1 volume:1 harga:null unduh:null');
});
