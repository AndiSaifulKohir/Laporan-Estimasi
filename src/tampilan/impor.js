/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Dialog impor daftar item: berkas Excel atau tempelan, pilih sheet dan kolom, lihat hasil bacanya, lalu masukkan ke RAB.
import { bacaXlsx } from '../inti/bacaxlsx.js';
import { bacaHuruf, bacaTeks, pecahCsv } from '../inti/bacateks.js';
import { bacaDaftar, pilihLembar, tebakSusunan } from '../inti/daftar.js';
import { pecahTempelan } from '../inti/rab.js';
import { buatXlsx, namaKolom } from '../inti/xlsx.js';
import { $, el, unduh } from './elemen.js';
import { angka, jumlah, t } from './teks.js';

const TIPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', CONTOH_MAKS = 300;

export async function unduhTemplat() {
  const kepala = ['No', 'Uraian Pekerjaan', 'Satuan', 'Volume'].map((v) => ({ v, g: 'kepala' })), kosong = ['tengah', 'teks', 'tengah', 'volume'].map((g) => ({ v: null, g }));
  unduh(await buatXlsx([
    { nama: 'Daftar Item', kolom: [8, 60, 12, 14], beku: 1, baris: [kepala, ...Array.from({ length: 300 }, () => kosong)] },
    { nama: 'Petunjuk', kolom: [100], baris: [[{ v: 'Petunjuk', g: 'judul' }], ...['Tulis satu pekerjaan per baris di sheet Daftar Item. Uraian wajib; satuan dan volume boleh menyusul.', 'Untuk judul kelompok, isi uraiannya saja dan kosongkan satuan serta volumenya, misalnya: PEKERJAAN TANAH.', 'Nomor boleh dikosongkan. Bila judulnya bertingkat, beri nomor dengan gaya berbeda: A, lalu I, lalu 1.', 'Tulis mutu, campuran, atau ukuran di uraian, misalnya "Plesteran 1:4" atau "Beton K-250", supaya usulan AHSP lebih tepat.', 'Volume diisi angka atau rumus Excel.'].map((v) => [{ v }])] },
  ]), 'Daftar-Item.xlsx', TIPE_XLSX);
}

/** @param masukkan menerima baris RAB tanpa id dan pilihan mengelompokkannya; mengembalikan pesan galat atau '' */
export function siapkanImpor(masukkan) {
  const d = $('dialog-impor'), salah = (e) => t(['xls-lama', 'xlsx-besar', 'teks-rusak'].includes(e.message) ? e.message : 'xlsx-rusak');
  const pesan = () => el('p', { class: 'perlu', role: 'status' });
  const tutup = () => el('button', { type: 'button', class: 'tombol', onclick: () => d.close() }, t('tutupnya'));

  /** Tabel (tempelan Excel, .csv) masuk ke pilihan kolom; selain itu dibaca satu pekerjaan per baris. @returns ada isinya */
  function bacaIsi(teks, csv = false) {
    const baris = teks.includes('\t') ? pecahTempelan(teks) : (csv || teks.split('\n').filter((b) => b.trim()).every((b) => b.includes(';'))) ? pecahCsv(teks) : null;
    if (baris?.length) { langkahSusunan([{ nama: '', baris }]); return true; }
    const r = bacaTeks(teks);
    if (r.item) langkahSusunan([{ nama: '', baris: [] }], r);
    return r.item > 0;
  }
  async function bacaBerkas(f) {
    if (/\.(csv|txt)$/i.test(f.name)) { if (!bacaIsi(bacaHuruf(await f.arrayBuffer()), /\.csv$/i.test(f.name))) throw new Error('teks-rusak'); return; }
    langkahSusunan((await bacaXlsx(await f.arrayBuffer())).filter((l) => !l.tersembunyi));
  }

  function langkahSumber() {
    const p = pesan(), isi = el('textarea', { rows: 7, 'aria-label': t('impor-tempel'), placeholder: t('impor-contoh'), spellcheck: 'false' });
    d.replaceChildren(el('h2', { id: 'judul-impor' }, t('impor')), el('p', {}, t('impor-ket')),
      el('div', { class: 'deret-tombol' },
        el('label', { class: 'tombol utama' }, el('span', {}, t('impor-berkas')), el('input', { type: 'file', id: 'impor-berkas', accept: '.xlsx,.xlsm,.csv,.txt', onchange: async (e) => {
          const f = e.target.files[0];
          e.target.value = '';
          if (!f) return;
          try { await bacaBerkas(f); } catch (g) { p.textContent = salah(g); }
        } })),
        el('button', { type: 'button', class: 'tombol', id: 'templat', onclick: unduhTemplat }, t('templat'))),
      el('p', {}, t('impor-tempel')), isi, p,
      el('div', { class: 'deret-tombol' }, el('button', { type: 'button', class: 'tombol', id: 'impor-lanjut', onclick: () => {
        if (!bacaIsi(isi.value)) p.textContent = t('tempel-kosong');
      } }, t('impor-baca')), tutup()));
  }

  /** @param terbaca hasil bacaTeks: tidak ada kolom yang perlu dipilih */
  function langkahSusunan(lembar, terbaca = null) {
    if (!lembar.length) throw new Error('xlsx-rusak');
    const { hasil, pilih } = pilihLembar(lembar);
    let perBagian = null; // null: mengikuti ada tidaknya judul di daftar
    let kini = pilih, susunan = tebakSusunan(lembar[kini].baris);
    const pilihan = (k) => {
      const l = lembar[kini].baris, lebar = Math.min(Math.max(0, ...l.map((b) => b.length)), 60);
      return el('label', {}, t(k === 'harga' ? 'harga-satuan' : k), el('select', { 'data-kolom': k, onchange: (e) => { susunan.kolom[k] = Number(e.target.value); gambar(k); } }, el('option', { value: -1, selected: susunan.kolom[k] < 0 }, t('kolom-tidak-ada')),
        Array.from({ length: lebar }, (_, c) => { const isi = String(l[Math.max(susunan.kepala, 0)]?.[c] || '').replace(/\s+/g, ' ').slice(0, 30); return el('option', { value: c, selected: susunan.kolom[k] === c }, `${namaKolom(c)}${isi ? `: ${isi}` : ''}`); })));
    };
    function gambar(fokus) {
      const r = terbaca ?? (susunan.kolom.uraian < 0 ? { baris: [], item: 0, judul: 0, dilewati: [], format: 'id' } : bacaDaftar(lembar[kini].baris, susunan)), kelompok = perBagian ?? (r.judul === 0 && r.item > 1), p = pesan(), tanpaSatuan = r.baris.filter((b) => b.jenis === 'item' && !b.satuan).length;
      d.replaceChildren(el('h2', { id: 'judul-impor' }, t('impor-periksa')),
        terbaca ? '' : el('div', { class: 'susunan' }, lembar.length > 1 && el('label', { class: 'penuh' }, t('sheet'), el('select', { id: 'impor-sheet', onchange: (e) => { kini = Number(e.target.value); susunan = tebakSusunan(lembar[kini].baris); gambar('sheet'); } }, lembar.map((l, i) => el('option', { value: i, selected: i === kini }, `${l.nama} (${t('n-item', { n: jumlah(hasil[i]) })})`)))),
          ['no', 'uraian', 'satuan', 'volume', 'harga'].map(pilihan)),
        el('p', { id: 'impor-jumlah', role: 'status' }, t('impor-jumlah', { i: jumlah(r.item), j: jumlah(r.judul), f: t(`format-${r.format}`) }), tanpaSatuan ? ` ${t('impor-tanpa-satuan', { n: jumlah(tanpaSatuan) })}` : '', r.judulBervolume ? ` ${t('impor-judul-volume', { n: jumlah(r.judulBervolume) })}` : ''),
        susunan.kolom.harga >= 0 ? el('p', { class: 'perlu' }, t('impor-harga-ket')) : '',
        el('div', { class: 'gulung contoh-impor', tabindex: 0, role: 'region', 'aria-label': t('impor-periksa') }, el('table', {}, el('tbody', {}, r.baris.slice(0, CONTOH_MAKS).map((b) => (b.jenis === 'judul' ? el('tr', { class: `judul tingkat-${b.tingkat}` }, el('th', { colspan: 3, scope: 'rowgroup' }, b.uraian)) : el('tr', {}, el('td', {}, b.uraian), el('td', {}, b.satuan || '–'), el('td', { class: 'angka' }, angka(b.volume) || '–'))))))),
        r.baris.length > CONTOH_MAKS ? el('p', {}, t('impor-lainnya', { n: jumlah(r.baris.length - CONTOH_MAKS) })) : '',
        el('label', { class: 'centang' }, el('input', { type: 'checkbox', id: 'impor-kelompok', checked: kelompok, onchange: (e) => { perBagian = e.target.checked; } }), t(r.judul ? 'impor-kelompok-ganti' : 'impor-kelompok')),
        r.dilewati.length ? el('details', {}, el('summary', {}, t('impor-dilewati', { n: jumlah(r.dilewati.length) })), el('ul', {}, r.dilewati.slice(0, 200).map((x) => el('li', {}, x)))) : '', p,
        el('div', { class: 'deret-tombol' },
          el('button', { type: 'button', class: 'tombol utama', id: 'impor-masuk', disabled: !r.item, onclick: () => { const g = masukkan(r.baris, d.querySelector('#impor-kelompok').checked); if (g) p.textContent = g; else d.close(); } }, t('impor-masuk', { n: jumlah(r.item) })),
          el('button', { type: 'button', class: 'tombol', onclick: langkahSumber }, t('impor-ulang')), tutup()));
      if (fokus) d.querySelector(fokus === 'sheet' ? '#impor-sheet' : `[data-kolom="${fokus}"]`)?.focus();
    }
    gambar();
  }
  return () => { langkahSumber(); d.showModal(); };
}
