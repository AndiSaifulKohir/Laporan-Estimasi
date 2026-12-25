/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tautanMasukan } from '../src/inti/masukan.js';

test('saluran masukan yang kosong tidak ikut, isi pesan aman di alamat', () => {
  assert.deepEqual(tautanMasukan({ github: '', email: '', whatsapp: '' }, 'a', 'b'), []);
  const [email, wa, github] = tautanMasukan({ github: 'https://github.com/x/y', email: 'a@b.id', whatsapp: '0812-345' }, 'Judul & isi', 'baris 1\nbaris #2');
  assert.equal(email.href, 'mailto:a@b.id?subject=Judul%20%26%20isi&body=baris%201%0Abaris%20%232');
  assert.equal(wa.href, 'https://wa.me/62812345?text=Judul%20%26%20isi%0Abaris%201%0Abaris%20%232');
  assert.equal(github.href, 'https://github.com/x/y/issues/new?title=Judul%20%26%20isi&body=baris%201%0Abaris%20%232');
});
