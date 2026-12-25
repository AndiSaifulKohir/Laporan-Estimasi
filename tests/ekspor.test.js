/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bulat, nomorJudul } from '../src/inti/ekspor.js';

test('pembulatan tahan galat floating point', () => { assert.equal(bulat(33.605, 2), 33.61); assert.equal(bulat(1.0005, 3), 1.001); assert.equal(bulat(1808853180012.34, 2), 1808853180012.34); });
test('nomor judul: huruf, romawi, angka', () => assert.deepEqual([nomorJudul(0, 0), nomorJudul(0, 25), nomorJudul(0, 26), nomorJudul(1, 3), nomorJudul(2, 8)], ['A', 'Z', 'AA', 'IV', '9']));
