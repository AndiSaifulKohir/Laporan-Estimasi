/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Layar mencocokkan item dengan AHSP. Sesudah impor, hanya yang "Sesuai" dipasang otomatis dan bisa dilepas sekaligus;
// sisanya ditanyakan satu per satu atau dipilih dari daftar.
import { belumCocok, pilihanBerlaku, pilihanRab, siapkanPadanan, tandaItem, usulkan } from '../inti/daftar.js';
import { satuanSama } from '../inti/rab.js';
import { $, el } from './elemen.js';
import { bacaPilihan } from './simpanan.js';
import { siapkanTanya, tulisLetak } from './tanya.js';
import { jumlah, t } from './teks.js';

const TAMPIL = 50, STATUS = ['cocok', 'pernah', 'ragu', 'tidak'];

/** @param rab layar RAB: pakaiUntuk, tandaiSendiri, urungkan, cariUntuk */
export function siapkanCocok(S, rab) {
  let mode = 'tanya', saring = 'semua', tampil = TAMPIL, kelompok = [], pernah = new Map(); // pernah: pilihan pengguna sebelumnya untuk item yang sama
  const ingat = new Map(), dipilih = new Map(); // usulan per item, dan pilihan yang belum ditekan "Pakai"
  const pesan = (isi, salah = false) => { $('cocok-pesan').textContent = isi; $('cocok-pesan').classList.toggle('perlu', salah); };
  const kunci = (k) => k.kunci;
  const padanan = () => (S.padanan ??= siapkanPadanan(S.data));
  function usulan(k) {
    if (!ingat.has(kunci(k))) ingat.set(kunci(k), usulkan(padanan(), k, k.judul));
    const u = ingat.get(kunci(k)), a = S.peta.get(pernah.get(tandaItem(k)));
    if (!a || a.ragu || !pilihanBerlaku(k, a) || (u.status === 'cocok' && u.calon[0].a === a)) return u;
    return { status: 'pernah', calon: [{ a }, ...u.calon.filter((c) => c.a !== a)] };
  }
  function selesaikan(aksi, urutan = 0) {
    pesan(aksi(), false);
    gambar();
    if (mode === 'tanya' && kelompok.length) { antrean.fokus(); return; }
    const tombol = $('daftar-cocok').querySelectorAll('li [data-utama]');
    (tombol[Math.min(urutan, tombol.length - 1)] || $('cocok-ke-rab')).focus();
  }
  const antrean = siapkanTanya({ padanan, usulan, rab, selesaikan });
  function kartu(k, i) {
    const { calon, status } = usulan(k), kode = dipilih.has(kunci(k)) ? dipilih.get(kunci(k)) : status === 'tidak' ? '' : calon[0].a.kode, a = kode ? S.peta.get(kode) : null, n = k.id.length;
    const volume = k.volume.every((v) => v === null) ? '' : k.volume.map((v) => (v === null ? '–' : v.toLocaleString('id-ID', { maximumFractionDigits: 3 }))).join(' + '), label = k.uraian;
    return el('li', { class: `cocok-${status}`, 'data-item': k.id[0] },
      el('div', { class: 'item' }, k.letak.length > 0 && el('small', {}, tulisLetak(k)), el('strong', {}, k.uraian), el('span', {}, [volume, k.satuan || t('satuan-kosong')].filter(Boolean).join(' ')), n > 1 && el('span', { class: 'cap' }, t('item-sama', { n: jumlah(n) }))),
      el('div', { class: 'usulan' },
        el('span', { class: `status ${status}` }, t(`cocok-${status}`)),
        calon.length ? el('select', { 'aria-label': t('usulan-untuk', { nama: label }), onchange: (e) => { dipilih.set(kunci(k), e.target.value); gambarSatu(k, i); $('daftar-cocok').children[i].querySelector('select').focus(); } },
          (status === 'tidak' || !kode) && el('option', { value: '', selected: !kode }, t('pilih-usulan')), calon.map((c) => el('option', { value: c.a.kode, selected: c.a.kode === kode }, `${c.a.kode} · ${c.a.nama} · ${t('per-satuan', { s: c.a.satuan })}`))) : '',
        a ? el('p', {}, el('a', { href: `#/ahsp/${a.kode}` }, a.kode), ` ${a.nama} `, el('span', {}, `(${t('per-satuan', { s: a.satuan })})`)) : '',
        a && k.satuan && !satuanSama(k.satuan, a.satuan) ? el('p', { class: 'perlu' }, t('beda-satuan-item', { i: k.satuan, a: a.satuan })) : ''),
      el('div', { class: 'aksi' },
        el('button', { type: 'button', class: 'tombol utama', 'data-utama': a ? '' : null, disabled: !a, 'aria-label': `${t('pakai-singkat')}: ${label}`, onclick: () => selesaikan(() => rab.pakaiUntuk([{ id: k.id, a }]) || t('cocok-dipakai', { nama: label, k: a.kode }), i) }, t('pakai-singkat')),
        el('button', { type: 'button', class: 'tombol', 'data-utama': a ? null : '', 'aria-label': `${t('cari-lain')}: ${label}`, onclick: () => rab.cariUntuk(k.id, '#/cocokkan') }, t('cari-lain')),
        el('button', { type: 'button', class: 'tombol', 'aria-label': `${t('harga-sendiri')}: ${label}`, onclick: () => selesaikan(() => rab.tandaiSendiri(k.id) || t('sendiri-ditandai', { nama: label }), i) }, t('harga-sendiri'))));
  }
  const massal = () => (saring === 'pernah' ? 'pernah' : 'cocok'); // pilihan lama hanya dipakai sekaligus dari daftarnya sendiri
  const terlihat = () => kelompok.filter((k) => saring === 'semua' || usulan(k).status === saring);
  function gambarSatu(k, i) { $('daftar-cocok').children[i].replaceWith(kartu(k, i)); }
  /** Sekali sesudah impor: pasang yang sesuai sebagai satu langkah urungkan tersendiri. Item yang membawa harga dari daftarnya ditanyakan, supaya harganya tidak hilang diam-diam. */
  function pasangOtomatis() {
    const baru = S.baruDiimpor;
    S.baruDiimpor = null;
    if (!baru) return;
    antrean.lupakan();
    mode = 'tanya';
    pernah = new Map([...bacaPilihan(), ...pilihanRab(S.proyek.rab)]); // pilihan pengguna dulu yang berbeda tidak dilangkahi
    const berharga = new Set(S.proyek.rab.filter((b) => b.harga).map((b) => b.id));
    const pilih = belumCocok(S.proyek.rab).map((k) => ({ k, id: k.id.filter((id) => baru.has(id) && !berharga.has(id)) })).filter((x) => x.id.length).map(({ k, id }) => ({ id, u: usulan(k) })).filter((x) => x.u.status === 'cocok').map(({ id, u }) => ({ id, a: u.calon[0].a }));
    if (pilih.length) rab.pakaiUntuk(pilih, true);
  }
  function gambarOtomatis() {
    const oto = S.proyek.rab.filter((b) => b.otomatis), wadah = $('cocok-otomatis');
    wadah.hidden = !oto.length;
    wadah.replaceChildren(el('summary', {}, t('oto-jumlah', { n: jumlah(oto.length) })),
      el('ul', {}, oto.map((b) => { const a = S.proyek.ahsp[b.ahsp]; return el('li', {}, el('span', {}, el('strong', {}, b.uraian), el('small', {}, el('a', { href: `#/ahsp/${b.ahsp}` }, b.ahsp), ` ${a.nama} (${t('per-satuan', { s: a.satuan })})`)),
        el('button', { type: 'button', class: 'tombol', 'aria-label': `${t('oto-ubah')}: ${b.uraian}`, onclick: () => { mode = 'tanya'; antrean.dahulukan(b.id); selesaikan(() => { rab.lepasOtomatis([b.id]); return ''; }); } }, t('oto-ubah'))); })),
      el('button', { type: 'button', class: 'tombol', id: 'oto-batal', onclick: () => selesaikan(() => t('oto-dilepas', { n: jumlah(rab.lepasOtomatis()) })) }, t('oto-batal')));
  }
  function gambar() {
    kelompok = belumCocok(S.proyek.rab);
    pernah = new Map([...bacaPilihan(), ...pilihanRab(S.proyek.rab)]);
    const n = { semua: kelompok.length, cocok: 0, pernah: 0, ragu: 0, tidak: 0 }, item = S.proyek.rab.filter((b) => b.jenis === 'item'), selesai = item.filter((b) => b.ahsp || b.sendiri).length;
    for (const k of kelompok) n[usulan(k).status] += 1;
    if (saring !== 'semua' && !n[saring]) saring = 'semua';
    $('cocok-kemajuan').textContent = t('cocok-kemajuan', { a: jumlah(selesai), b: jumlah(item.length) });
    $('cocok-saring').replaceChildren(...['semua', ...STATUS].map((s) => el('button', { type: 'button', 'aria-pressed': String(s === saring), 'data-saring': s, disabled: !n[s], onclick: () => { saring = s; tampil = TAMPIL; gambar(); $('cocok-saring').querySelector(`[data-saring="${s}"]`).focus(); } }, `${t(s === 'semua' ? 'cocok-semua' : `cocok-${s}`)} (${jumlah(n[s])})`)));
    $('cocok-pakai-semua').hidden = !n[massal()];
    $('cocok-pakai-semua').textContent = t(massal() === 'pernah' ? 'cocok-pakai-pernah' : 'cocok-pakai-semua', { n: jumlah(n[massal()]) });
    $('cocok-urung').disabled = !rab.bisaUrung();
    $('cocok-selesai').hidden = kelompok.length > 0;
    $('cocok-selesai').textContent = t(item.length ? 'cocok-selesai' : 'harga-kosong');
    gambarOtomatis();
    $('cocok-mode').hidden = !kelompok.length;
    $('cocok-mode').textContent = t(mode === 'tanya' ? 'daftar-mode' : 'tanya-mode');
    $('cocok-saring').hidden = mode === 'tanya';
    if (mode === 'tanya') antrean.gambar(kelompok); else antrean.kosongkan();
    const isi = mode === 'tanya' ? [] : terlihat();
    $('daftar-cocok').replaceChildren(...isi.slice(0, tampil).map(kartu));
    $('cocok-lagi').hidden = isi.length <= tampil;
  }
  $('cocok-pakai-semua').addEventListener('click', () => selesaikan(() => {
    const pilih = kelompok.filter((k) => usulan(k).status === massal()).map((k) => ({ id: k.id, a: S.peta.get(dipilih.get(kunci(k))) || usulan(k).calon[0].a }));
    return rab.pakaiUntuk(pilih) || t(massal() === 'pernah' ? 'cocok-pernah-dipakai' : 'cocok-semua-dipakai', { n: jumlah(pilih.length) });
  }, 0));
  $('cocok-urung').addEventListener('click', () => { rab.urungkan(); antrean.ulangi(); pesan(t('diurungkan')); gambar(); });
  $('cocok-mode').addEventListener('click', () => { mode = mode === 'tanya' ? 'daftar' : 'tanya'; saring = 'semua'; tampil = TAMPIL; pesan(''); gambar(); });
  $('cocok-lagi').addEventListener('click', () => { const n = tampil; tampil += TAMPIL; gambar(); $('daftar-cocok').children[n]?.querySelector('[data-utama]')?.focus(); });
  return { gambar() { pesan(''); pasangOtomatis(); gambar(); }, lupakan() { dipilih.clear(); antrean.lupakan(); mode = 'tanya'; saring = 'semua'; tampil = TAMPIL; } };
}
