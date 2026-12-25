/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Tombol masukan di kepala halaman depan dan aplikasi. Yang dikirim hanya yang ditulis pemakai, versi, dan halamannya; bukan isi proyek.
import { version } from '../../package.json';
import { tautanMasukan } from '../inti/masukan.js';
import { $, el } from './elemen.js';
import { SUMBER_TERBUKA } from './kepala.js';

/** Tujuan masukan. Kosong = salurannya tidak tampil; semuanya kosong = tombolnya tidak tampil. Email dan WhatsApp sama dengan yang tampil di asaiko.work; GitHub ikut SUMBER_TERBUKA. */
export const SALURAN = {
  email: 'hi@asaiko.work',
  whatsapp: '6285174264076',
  github: SUMBER_TERBUKA ? 'https://github.com/AndiSaifulKohir/Laporan-Estimasi' : '',
};

const TEKS = {
  judul: ['Kirim masukan', 'Send feedback'],
  isi: ['Pilih lewat mana. Pesannya terbuka dulu, jadi Anda bisa menulis dan memeriksanya sebelum mengirim. Data proyek tidak ikut terkirim.', 'Choose a channel. The message opens first, so you can write and check it before sending. Your project data is not included.'],
  email: ['Kirim email', 'Send an email'], whatsapp: ['Chat di WhatsApp', 'Chat on WhatsApp'], github: ['Tulis di GitHub', 'Post on GitHub'],
  'ket-github': ['Tulisan di GitHub terbaca umum dan perlu akun GitHub.', 'GitHub posts are public and need a GitHub account.'],
  subjek: ['Masukan Laporan-Estimasi', 'Laporan-Estimasi feedback'],
  pesan: ['Masukan saya:\n\n\n(Versi {v}, halaman {h})', 'My feedback:\n\n\n(Version {v}, page {h})'],
  tutup: ['Tutup', 'Close'],
};
const t = (k) => TEKS[k][window.PortalBahasa.aktif() === 'en' ? 1 : 0];

function buka() {
  const halaman = location.pathname + location.hash.split('?')[0], d = $('dialog-masukan');
  const tautan = tautanMasukan(SALURAN, t('subjek'), t('pesan').replace('{v}', version).replace('{h}', halaman));
  d.replaceChildren(...[
    el('h2', { id: 'judul-masukan' }, t('judul')), el('p', {}, t('isi')),
    tautan.some((x) => x.jenis === 'github') && el('p', {}, t('ket-github')),
    el('div', { class: 'deret-tombol' }, tautan.map(({ jenis, href }, i) => el('a', { href, class: i ? 'tombol' : 'tombol utama', 'data-saluran': jenis, target: jenis === 'email' ? null : '_blank', rel: 'noopener noreferrer' }, t(jenis))),
      el('button', { type: 'button', class: 'tombol', onclick: () => d.close() }, t('tutup'))),
  ].filter(Boolean));
  d.showModal();
}

export function siapkanMasukan() {
  const b = $('masukan');
  b.hidden = !tautanMasukan(SALURAN, '', '').length;
  b.addEventListener('click', buka);
}
