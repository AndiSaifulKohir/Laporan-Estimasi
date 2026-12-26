/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Dialog "Ganti sumber harga": pilih sumbernya, bandingkan harga lama dan baru, lalu terapkan yang dicentang.
import { bandingkan, dariHarga, dariWilayah, ketikan, terapkanGanti } from '../inti/ganti.js';
import { sesuaikanJam } from '../inti/harga.js';
import { bacaBerkas } from '../inti/proyek.js';
import { bacaTempelanHarga, hargaPerlu, pecahTempelan } from '../inti/rab.js';
import { ZONA } from '../inti/wilayah.js';
import { $, el } from './elemen.js';
import { jumlah, rupiah, t } from './teks.js';
import { asalHarga, asalKetikan, daftarWilayah, muatWilayah, zonaKini, gantiZona } from './wilayah.js';

export function bukaGanti(S, terapkan) {
  const d = $('dialog-ganti-harga'), isi = el('div'), pesan = el('p', { class: 'perlu', role: 'status' }), perlu = hargaPerlu(S.proyek);
  const tutup = () => el('button', { type: 'button', class: 'tombol', onclick: () => d.close() }, t('tutupnya'));
  const gagal = (teks) => { pesan.textContent = teks; };

  function pilihSumber() {
    const asal = el('input', { type: 'text', maxlength: 100, value: '', placeholder: t('nama-sumber-contoh') }), kotak = el('textarea', { rows: 5, 'aria-label': t('tempel-judul'), spellcheck: 'false' }), ppn = el('input', { type: 'checkbox' });
    const daftar = daftarWilayah(), zona = el('select', { 'aria-label': t('wilayah-zona') }, ZONA.map((z) => el('option', { value: String(z), selected: z === zonaKini() }, t('zona', { n: z }))));
    const berkas = el('input', { type: 'file', accept: '.json,application/json', onchange: async (e) => {
      try { const { proyek } = bacaBerkas(JSON.parse(await e.target.files[0].text())); banding(proyek.nama || t('proyek-tanpa-nama'), dariHarga(sesuaikanJam(proyek.harga, S.proyek.jam))); } catch (g) { gagal(t(['versi-baru', 'berkas-rusak'].includes(g.message) ? g.message : 'bukan-proyek')); }
      e.target.value = '';
    } });
    gagal('');
    isi.replaceChildren(el('p', {}, t('ganti-harga-ket')),
      el('section', {}, el('h3', {}, t('ganti-wilayah')), daftar ? el('p', { class: 'aksi' }, zona, el('button', { type: 'button', class: 'tombol', onclick: () => { const z = Number(zona.value); banding(`${daftar.sumber}, ${t('zona', { n: z })}`, dariWilayah(daftar, z, S.proyek.jam, S.proyek.daftarPpn), () => gantiZona(z)); } }, t('bandingkan'))) : el('p', {}, t('wilayah-gagal'))),
      el('section', {}, el('h3', {}, t('harga-dari-proyek')), el('label', { class: 'tombol' }, el('span', {}, t('pilih-berkas')), berkas)),
      el('section', {}, el('h3', {}, t('harga-dari-excel')), el('p', {}, t('tempel-ket')), kotak, el('label', { class: 'sumber-cepat' }, t('nama-sumber'), asal), el('label', { class: 'centang' }, ppn, ` ${t('tempel-ppn')}`),
        el('button', { type: 'button', class: 'tombol', onclick: () => {
          const r = bacaTempelanHarga(pecahTempelan(kotak.value), S.proyek, { ...asalKetikan(S.proyek), sumber: asal.value.trim() }, ppn.checked);
          if (!Object.keys(r.harga).length) { gagal(r.tidakCocok.length ? t('harga-tak-cocok', { n: jumlah(r.tidakCocok.length), contoh: r.tidakCocok.slice(0, 5).join(', ') }) : t('tempel-kosong')); return; }
          banding(asal.value.trim() || t('harga-dari-excel'), dariHarga(r.harga));
        } }, t('bandingkan'))),
      el('div', { class: 'deret-tombol' }, tutup()));
  }

  function banding(nama, cari, sebelum = () => {}) {
    const hasil = bandingkan(perlu, cari), { ganti, tetap } = hasil, nKetik = ganti.filter((g) => g.ketik).length;
    const pakai = el('button', { type: 'button', class: 'tombol utama', onclick: () => { const n = ganti.filter((g) => g.pilih).length; d.close(); sebelum(); terapkan(terapkanGanti(S.proyek.harga, hasil), t('harga-diganti', { n: jumlah(n), s: nama }) + (tetap.length ? ` ${t('harga-tertinggal', { n: jumlah(tetap.length) })}` : '')); } });
    const segar = () => { const n = ganti.filter((g) => g.pilih).length; pakai.disabled = !n; pakai.textContent = t('ganti-n', { n: jumlah(n) }); };
    const harga = (h) => (h ? `Rp${rupiah(h.harga)}${h.ppn ? ` ${t('inkl-ppn')}` : ''}` : '–');
    const baris = ganti.map((g) => {
      const centang = el('input', { type: 'checkbox', checked: g.pilih, 'aria-label': t('ganti-satu', { nama: g.h.nama }), onchange: (e) => { g.pilih = e.target.checked; segar(); } }), beda = el('td', { class: 'angka' });
      const hitungBeda = () => { const b = g.h.data && (g.calon[g.ke].harga / g.h.data.harga - 1) * 100; beda.textContent = g.h.data ? `${b > 0 ? '+' : ''}${b.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%` : ''; };
      hitungBeda();
      const baru = el('small', {}, asalHarga(g.calon[0]));
      return { g, centang, tr: el('tr', {}, el('td', { class: 'tengah' }, centang), el('td', {}, g.h.nama, el('small', {}, g.h.satuan)), el('td', {}, harga(g.h.data), g.h.data && el('small', { class: g.ketik ? 'perlu' : null }, g.ketik ? `${t('ketikan')}: ${asalHarga(g.h.data)}` : asalHarga(g.h.data))),
        el('td', {}, g.calon.length === 1 ? harga(g.calon[0]) : el('select', { 'aria-label': t('wilayah-untuk', { nama: g.h.nama }), onchange: (e) => { g.ke = Number(e.target.value); g.pilih = centang.checked = true; baru.textContent = asalHarga(g.calon[g.ke]); hitungBeda(); segar(); } }, g.calon.map((c, i) => el('option', { value: String(i) }, `Rp${rupiah(c.harga)} · ${/: (.+), Rp/.exec(c.sumber)?.[1] || c.sumber}`))), baru), beda) };
    });
    gagal('');
    segar();
    isi.replaceChildren(el('p', {}, el('strong', {}, nama), '. ', t('ganti-banding-ket', { s: jumlah(hasil.sama) })),
      nKetik ? el('label', { class: 'centang' }, el('input', { type: 'checkbox', id: 'ganti-ketikan', onchange: (e) => { for (const b of baris) if (b.g.ketik) b.g.pilih = b.centang.checked = e.target.checked; segar(); } }), ` ${t('ganti-ketikan', { n: jumlah(nKetik) })}`) : '',
      ganti.length ? el('div', { class: 'gulung banding' }, el('table', {}, el('thead', {}, el('tr', {}, ['', 'uraian', 'harga-lama', 'harga-baru', 'selisih'].map((k) => el('th', { scope: 'col', class: k === 'selisih' ? 'angka' : null }, k && t(k))))), el('tbody', {}, baris.map((b) => b.tr)))) : el('p', {}, t('ganti-tiada')),
      tetap.length ? el('details', {}, el('summary', { class: 'perlu' }, t('ganti-tetap', { n: jumlah(tetap.length) })), el('ul', {}, tetap.map((h) => el('li', {}, `${h.nama} (${h.satuan}): ${harga(h.data)}`)))) : '',
      el('div', { class: 'deret-tombol' }, ganti.length ? pakai : '', el('button', { type: 'button', class: 'tombol', onclick: pilihSumber }, t('sumber-lain')), tutup()));
  }

  d.replaceChildren(el('h2', { id: 'judul-ganti-harga' }, t('ganti-harga')), isi, pesan);
  const mulai = () => { pilihSumber(); d.showModal(); };
  if (daftarWilayah()) mulai(); else muatWilayah(mulai);
}

/** Hapus semua harga dasar sesudah dipastikan; bisa dibatalkan. */
export function bukaHapus(S, terapkan) {
  const d = $('dialog-ganti-harga'), n = Object.keys(S.proyek.harga).length, ketik = Object.values(S.proyek.harga).filter(ketikan).length;
  d.replaceChildren(el('h2', { id: 'judul-ganti-harga' }, t('hapus-semua-judul', { n: jumlah(n) })), el('p', {}, t('hapus-semua-ket', { k: jumlah(ketik) })), el('div', { class: 'deret-tombol' },
    el('button', { type: 'button', class: 'tombol bahaya', onclick: () => { d.close(); terapkan({}, t('semua-terhapus', { n: jumlah(n) })); } }, t('hapus-semua')), el('button', { type: 'button', class: 'tombol', onclick: () => d.close() }, t('jangan-hapus'))));
  d.showModal();
}
