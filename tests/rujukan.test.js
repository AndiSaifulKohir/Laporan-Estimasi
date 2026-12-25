/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { susunHasil } from '../src/inti/hasil.js';
import { bacaBerkas, buatBerkas, proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { hitungRab, itemBaru, judulBaru } from '../src/inti/rab.js';
import { pisahRujukan, rujukanSingkat, sumberResmi } from '../src/inti/rujukan.js';

const data = JSON.parse(readFileSync(new URL('../data/ahsp-cipta-karya.json', import.meta.url), 'utf8')), pagar = data.analisis.find((a) => a.kode === '1.1.1.1');

test('rujukan: semua rujukan Permen di data menjadi bentuk singkat, nama lain tidak berubah', () => {
  const ada = data.analisis.map((a) => pisahRujukan(a.nama)).filter((x) => x.rujukan);
  assert.equal(ada.length, data.analisis.filter((a) => /\(lihat /i.test(a.nama)).length);
  for (const { nama, rujukan } of ada) { assert.match(rujukanSingkat(rujukan), /^Permen PUPR 08\/2023\/B\/U\.[\w.]+(\(\w\))?$/); assert.ok(nama && !/permen/i.test(nama)); }
  assert.deepEqual(pisahRujukan('Beton (manual)'), { nama: 'Beton (manual)', rujukan: '' });
  assert.equal(sumberResmi({ nama: 'Beton', hal: 12, pdf: 20 }).permen, '');
});

test('rujukan: proyek lama dirapikan, nama yang disunting tetap; kolom Sumber hanya untuk item ber-AHSP', () => {
  const p = proyekBaru('2026-01-01'), sunting = `${pagar.nama} sisi timur`;
  p.ahsp[pagar.kode] = salinAhsp(pagar);
  p.rab = [judulBaru(1, 'Persiapan'), ...[pagar.nama, sunting].map((uraian, i) => itemBaru(i + 2, { uraian, satuan: "m'", volume: 1, ahsp: pagar.kode })), itemBaru(4, { uraian: 'Pembersihan', satuan: 'ls', volume: 1, harga: 5 })];
  const { proyek } = bacaBerkas(JSON.parse(JSON.stringify(buatBerkas(p, '2026-01-01T00:00:00Z'))));
  assert.deepEqual(proyek.rab.slice(1).map((b) => b.uraian), [pisahRujukan(pagar.nama).nama, sunting, 'Pembersihan']);
  assert.equal(proyek.ahsp[pagar.kode].nama, pagar.nama);
  const baris = susunHasil(proyek, hitungRab(proyek)).find((l) => l.nama === 'RAB').baris, k = baris[2].findIndex((s) => s.v === 'Sumber');
  assert.equal(baris[4][k].v, `SE 47/2026 hal. ${pagar.hal}; Permen PUPR 08/2023/B/U.1.1.1(c)`);
  assert.equal(baris[6][k].v, null);
});
