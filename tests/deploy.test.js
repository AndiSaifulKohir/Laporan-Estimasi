/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alasanTolak } from '../scripts/periksa-deploy.js';

test('deploy hanya dari development atau main yang bersih dan sudah di GitHub', () => {
  const baik = { cabang: 'development', berubah: '', lokal: 'a', jauh: 'a' };
  assert.equal(alasanTolak(baik), null);
  assert.equal(alasanTolak({ ...baik, cabang: 'main' }), null);
  assert.match(alasanTolak({ ...baik, cabang: 'coba' }), /Cabang "coba"/);
  assert.match(alasanTolak({ ...baik, berubah: ' M src/app.js' }), /belum di-commit/);
  assert.match(alasanTolak({ ...baik, jauh: 'b' }), /tidak sama/);
  assert.match(alasanTolak({ ...baik, jauh: '' }), /tidak sama/);
});
