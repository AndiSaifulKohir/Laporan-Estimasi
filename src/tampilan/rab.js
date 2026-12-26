/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Layar RAB dan backup volume seperti lembar kerja. Semua kejadian ditangani di tabelnya; setiap perubahan bisa diurungkan.
import { bacaAngka, tebakFormat } from '../inti/angka.js';
import { cari } from '../inti/cari.js';
import { susunHasil } from '../inti/hasil.js';
import { hitung, JAM_MAKS, JAM_MIN, sesuaikanJam } from '../inti/harga.js';
import { namaBerkas, salinAhsp } from '../inti/proyek.js';
import { kelompokkan, masukkanBagian } from '../inti/bagian.js';
import { belumCocok, siapkanPadanan } from '../inti/daftar.js';
import { bacaTempelanRab, bacaTempelanVolume, barisHitung, halanganImpor, hargaPerlu, hitungRab, hitungVolume, idBaru, itemBaru, judulBaru, pecahTempelan, UKURAN } from '../inti/rab.js';
import { geserJudul, halanganTingkat } from '../inti/pindah.js';
import { pisahRujukan, sumberResmi } from '../inti/rujukan.js';
import { buatXlsx } from '../inti/xlsx.js';
import { siapkanBaris } from './baris.js';
import { $, el, samakan, unduh } from './elemen.js';
import { infoBerkas } from './info.js';
import { siapkanImpor } from './impor.js';
import { angka, jumlah, rupiah, t } from './teks.js';
import { samakanPpn } from '../inti/wilayah.js';
import { gantiZona, hargaBersumber, hargaBertanda, hargaDiketik, hargaPasti, hargaUsulan, muatWilayah, selAsal, selHarga, setelanPpn, susunBilah } from './wilayah.js';

const LANGKAH_URUNG = 100, BARIS_MAKS = 3000, HITUNG_MAKS = 500, KOLOM = ['uraian', 'satuan', 'volume', 'harga'];
const TIPE_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** @param S keadaan aplikasi; @param catat menyimpan otomatis dan mengembalikan pesan galat bila gagal; @param terunduh dipanggil sesudah .xlsx diunduh */
export function siapkanRab(S, catat, terunduh) {
  let aktif = null, rinci = null, rinciHarga = null, urung = [], ulang = [], hasil = null, nanti = null, tujuan = null;
  const lembar = $('lembar'), rab = () => S.proyek.rab, letak = (id) => rab().findIndex((b) => b.id === id), baris = (id) => rab().find((b) => b.id === id);
  const pesan = (isi = '', salah = false, bisaBatal = false) => { $('rab-pesan').replaceChildren(isi, bisaBatal ? el('button', { type: 'button', class: 'tautan-batal', onclick: () => AKSI.urung() }, t('batal')) : ''); $('rab-pesan').classList.toggle('perlu', salah); };

  /* Perubahan */
  // Satu riwayat untuk baris RAB dan harga dasar; objek harga selalu diganti, jadi cukup diingat.
  const potret = () => ({ rab: structuredClone(rab()), harga: S.proyek.harga, jam: S.proyek.jam, daftarPpn: S.proyek.daftarPpn });
  function ubah(fn, berita = '', bisaBatal = false) {
    const lama = potret();
    if (fn() === false) return false;
    urung.push(lama);
    if (urung.length > LANGKAH_URUNG) urung.shift();
    ulang = [];
    const galat = catat();
    gambar();
    pesan(galat || berita, Boolean(galat), bisaBatal && !galat);
    return true;
  }
  /** Harga daftar wilayah yang baru masuk, juga dari berkas atau tempelan, mengikuti setelan PPN proyek. @returns pesan galat bila browser menolak menyimpan */
  function ubahHarga(harga, berita = '', jam = S.proyek.jam) {
    ubah(() => { Object.assign(S.proyek, { harga: samakanPpn(harga, hargaPerlu(S.proyek), S.proyek.daftarPpn, S.proyek.harga), jam }); }, berita, Boolean(berita));
    return $('rab-pesan').classList.contains('perlu') ? $('rab-pesan').textContent : '';
  }
  /** Ubah setelan PPN harga daftar dan samakan semua harga daftar dengannya. @returns berita */
  function ubahPpnDaftar(daftarPpn = S.proyek.daftarPpn) {
    const berita = t(daftarPpn ? 'daftar-ppn-kini-ya' : 'daftar-ppn-kini-tidak');
    ubah(() => { Object.assign(S.proyek, { daftarPpn, harga: samakanPpn(S.proyek.harga, hargaPerlu(S.proyek), daftarPpn) }); }, berita, true);
    return $('rab-pesan').classList.contains('perlu') ? $('rab-pesan').textContent : berita;
  }
  /** Jam kerja per hari: upah per jam yang berasal dari upah harian ikut dihitung ulang. @returns berita; null bila angkanya tidak sah */
  function ubahJam(isi) {
    const n = bacaAngka(isi);
    if (n === null || n < JAM_MIN || n > JAM_MAKS) return null;
    if (n === S.proyek.jam) return '';
    const ikut = Object.values(S.proyek.harga).filter((d) => d.harian).length, berita = t('jam-diganti', { n: angka(n), u: jumlah(ikut) });
    return ubahHarga(sesuaikanJam(S.proyek.harga, n), berita, n) || berita;
  }
  function mundur(dari, ke) {
    if (!dari.length) return;
    ke.push(potret());
    Object.assign(S.proyek, dari.pop());
    const galat = catat();
    gambar();
    pesan(galat, Boolean(galat));
  }
  function fokus(id, kolom = 'uraian') {
    const e = lembar.querySelector(`[data-id="${id}"][data-k="${kolom}"]`);
    e?.focus();
    e?.select?.();
  }
  const penuh = (n) => { const ya = rab().length + n > BARIS_MAKS; if (ya) pesan(t('rab-penuh', { n: jumlah(BARIS_MAKS) }), true); return ya; };
  function tambah(jenis) {
    if (penuh(1)) return;
    const id = idBaru(rab()), i = letak(aktif), di = i < 0 ? rab().length : i + 1;
    const induk = rab().slice(0, di).findLast((b) => b.jenis === 'judul');
    ubah(() => { rab().splice(di, 0, jenis === 'judul' ? judulBaru(id, '', induk?.tingkat ?? 0) : itemBaru(id)); aktif = id; });
    fokus(id);
  }
  const AKSI = {
    judul: () => tambah('judul'), item: () => tambah('item'),
    kiri: () => geserTingkat(-1), kanan: () => geserTingkat(1),
    naik: () => barisan.pindahkan(-1), turun: () => barisan.pindahkan(1), hapus: () => barisan.hapus(),
    urung: () => mundur(urung, ulang), ulang: () => mundur(ulang, urung),
  };
  function geserTingkat(n) {
    const i = letak(aktif), halangan = halanganTingkat(rab(), i, n);
    if (halangan) pesan(t(halangan), true); else ubah(() => { S.proyek.rab = geserJudul(rab(), i, n); });
  }
  const barisan = siapkanBaris({
    S, lembar, ubah, pesan, penuh, fokus, alat: gambarAlat, tingkat: geserTingkat,
    judul: () => hasil.baris.filter((b) => b.jenis === 'judul'),
    aktif(id) {
      if (id === undefined) return aktif;
      lembar.querySelector('tr.aktif')?.classList.remove('aktif');
      lembar.querySelector(`tr[data-baris="${id}"]`)?.classList.add('aktif');
      aktif = id;
      return id;
    },
  });

  /* Isi sel */
  function isiSel(b, kolom, teks, fmt) {
    if (kolom === 'uraian' || kolom === 'satuan') { b[kolom] = teks.replace(/\s+/g, ' ').trim().slice(0, kolom === 'uraian' ? 500 : 40); return true; }
    const n = bacaAngka(teks, fmt);
    if (teks.trim() && n === null) return false;
    b[kolom] = kolom === 'harga' ? n || null : n;
    return true;
  }
  const terkunci = (b, kolom) => b.jenis === 'judul' ? kolom !== 'uraian' : (kolom === 'volume' && b.hitung.length > 0) || (kolom === 'harga' && b.ahsp);
  function salahAngka(e) {
    const isi = e.value;
    segarkan();
    pesan(t('angka-salah', { isi }), true);
  }
  /* Harga dasar satu item, di bawah barisnya */
  const hargaItem = (b) => hitung(S.proyek.ahsp[b.ahsp], S.proyek.harga, S.proyek.persen, S.proyek.pajak);
  const kosongDi = (b) => b.jenis === 'item' && b.ahsp && b.kurang > 0;
  const cariHarga = (kunci) => hargaPerlu(S.proyek).find((h) => h.kunci === kunci);
  /** Buka harga item berikutnya yang masih kurang, mulai sesudah item `id`. */
  function hargaBerikut(id = null) {
    const i = hasil.baris.findIndex((b) => b.id === id), b = [...hasil.baris.slice(i + 1), ...hasil.baris.slice(0, i + 1)].find(kosongDi);
    if (!b) return false;
    aktif = b.id;
    rinci = null;
    rinciHarga = b.id;
    gambar();
    fokusHarga();
    return true;
  }
  /** Fokus ke harga kosong pertama sesudah `dari` di rincian yang terbuka; bila habis, ke tombol item berikutnya. */
  function fokusHarga(dari = null) {
    const panel = lembar.querySelector('.rincian-harga'), semua = [...(panel?.querySelectorAll('input[data-k="dasar"]') || [])], i = semua.findIndex((x) => x.dataset.kunci === dari);
    const tujuan = semua.slice(i + 1).find((x) => !x.value) || semua.find((x) => !x.value) || panel?.querySelector('[data-aksi="harga-berikut"], [data-aksi="tutup-harga"]');
    lembar.querySelector(`tr[data-baris="${rinciHarga}"]`)?.scrollIntoView({ block: 'nearest' });
    tujuan?.focus();
    tujuan?.scrollIntoView({ block: 'nearest' });
  }
  function saatUbah(e) {
    const { id, k, h, aksi, kunci } = e.target.dataset, b = baris(Number(id));
    if (aksi === 'pilih-usulan') { if (e.target.value) { ubahHarga(hargaUsulan(S.proyek, cariHarga(kunci), Number(e.target.value))); fokusHarga(kunci); } return; }
    if (k === 'dasar') {
      const harga = hargaDiketik(S.proyek, cariHarga(kunci), e.target.value);
      if (harga === null) salahAngka(e.target); else if (harga === S.proyek.harga) segarkan(); else ubahHarga(harga);
      return;
    }
    if (aksi === 'ppn') { ubahHarga(hargaBertanda(S.proyek, [kunci], e.target.checked)); return; }
    if (k === 'sumber') { S.proyek.sumber = e.target.value.trim(); ubahHarga(hargaBersumber(S.proyek)); return; }
    if (!b || !k) return;
    if (h === undefined) {
      if (k === 'ahsp' || terkunci(b, k)) return;
      const salinan = { ...b };
      if (!isiSel(salinan, k, e.target.value)) salahAngka(e.target);
      else if (salinan[k] !== b[k]) ubah(() => { b[k] = salinan[k]; if (k === 'harga') b.sendiri = salinan[k] !== null; }); else segarkan();
      return;
    }
    const i = Number(h), lama = b.hitung[i] || barisHitung(), baru = { ...lama }, isi = e.target.value;
    if (k === 'h-uraian') baru.uraian = isi.replace(/\s+/g, ' ').trim().slice(0, 500);
    else if (k === 'h-tanda') baru.tanda = Number(isi);
    else if (k === 'h-dari') baru.dari = isi ? Number(isi) : null;
    else {
      const n = bacaAngka(isi.replace(/^\s*-\s*/, ''));
      if (isi.trim() && n === null) { salahAngka(e.target); return; }
      baru[k.slice(2)] = n;
      if (/^\s*-/.test(isi)) baru.tanda = -1; // angka negatif berarti pengurangan
    }
    if (JSON.stringify(baru) === JSON.stringify(lama)) { segarkan(); return; }
    if (i >= HITUNG_MAKS) { pesan(t('hitung-penuh', { n: HITUNG_MAKS }), true); return; }
    ubah(() => { b.hitung[i] = baru; });
  }

  /* Tempelan dari Excel atau Google Sheets */
  function saatTempel(e) {
    const { id, k, h } = e.target.dataset, b = baris(Number(id)), isi = e.clipboardData?.getData('text/plain') ?? '';
    if (!b || !k || !/[\t\n]/.test(isi.replace(/\r?\n$/, ''))) return;
    e.preventDefault();
    const sel = pecahTempelan(isi);
    if (!sel.length) return;
    if (h !== undefined) {
      const geser = Math.max(['h-uraian', ...UKURAN.map((x) => `h-${x}`)].indexOf(k), 0), r = bacaTempelanVolume(sel.map((x) => [...Array(geser).fill(''), ...x]));
      if (b.hitung.length + r.baris.length > HITUNG_MAKS) { pesan(t('hitung-penuh', { n: HITUNG_MAKS }), true); return; }
      ubah(() => { b.hitung.splice(Number(h), 0, ...r.baris); }, t('tertempel', { n: r.baris.length, f: t(`format-${r.format}`) }));
      return;
    }
    if (k === 'uraian') {
      const r = bacaTempelanRab(sel), i = letak(b.id), kosong = !b.uraian && (b.jenis === 'judul' || (!b.satuan && b.volume === null && b.harga === null && !b.ahsp && !b.hitung.length));
      if (!r.baris.length) { pesan(t('tempel-kosong'), true); return; }
      if (rab().length + r.baris.length > BARIS_MAKS) { pesan(t('rab-penuh', { n: jumlah(BARIS_MAKS) }), true); return; }
      let n = idBaru(rab());
      ubah(() => { rab().splice(kosong ? i : i + 1, kosong ? 1 : 0, ...r.baris.map((x) => ({ ...x, id: n++ }))); }, t(r.dilewati ? 'tertempel-lewat' : 'tertempel', { n: r.baris.length, l: r.dilewati, f: t(`format-${r.format}`) }));
      return;
    }
    // Mulai dari kolom lain: isi ke bawah dan ke kanan seperti lembar kerja.
    const awal = KOLOM.indexOf(k), fmt = tebakFormat(sel.flatMap((x) => x.filter((_, c) => awal + c >= 2)));
    let masuk = 0, lewat = 0;
    ubah(() => {
      sel.forEach((x, r) => x.forEach((teks, c) => {
        const tujuan = rab()[letak(b.id) + r], kolom = KOLOM[awal + c];
        if (!tujuan || !kolom || terkunci(tujuan, kolom) || !isiSel(tujuan, kolom, teks, fmt)) lewat += teks ? 1 : 0; else masuk += 1;
      }));
      return masuk > 0;
    });
    pesan(t('sel-tertempel', { n: masuk, l: lewat, f: t(`format-${fmt}`) }), lewat > 0);
  }

  /* Papan ketik: Enter dan panah berpindah sel, Tab ke sel isian berikutnya */
  function saatTekan(e) {
    if (barisan.tekan(e)) return;
    const s = e.target, ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && !e.altKey && ['z', 'y'].includes(e.key.toLowerCase())) {
      if (s.matches('input, textarea') && s.dataset.asal !== undefined && s.value !== s.dataset.asal) return; // sedang mengetik: urungkan ketikannya
      e.preventDefault();
      if (e.key.toLowerCase() === 'y' || e.shiftKey) AKSI.ulang(); else AKSI.urung();
      return;
    }
    if (e.altKey && !ctrl && !e.shiftKey && s.dataset.id && /^Arrow(Up|Down)$/.test(e.key)) {
      e.preventDefault();
      const id = Number(s.dataset.id), { k, h } = s.dataset, cari = h === undefined ? (k ? `[data-k="${k}"]` : s.matches('.centang-baris') ? '.centang-baris' : '.pegangan') : `[data-k="${k}"][data-h="${h}"]`;
      s.blur(); // simpan dulu yang sedang diketik
      aktif = id;
      barisan.pindahkan(e.key === 'ArrowUp' ? -1 : 1, barisan.sasaran(id));
      lembar.querySelector(`[data-id="${id}"]${cari}`)?.focus();
      return;
    }
    if (e.altKey && e.shiftKey && !ctrl && s.dataset.id && /^Arrow(Left|Right)$/.test(e.key)) {
      e.preventDefault();
      const { id } = s.dataset;
      s.blur();
      aktif = Number(id);
      geserTingkat(e.key === 'ArrowLeft' ? -1 : 1);
      s.focus();
      return;
    }
    if (!s.dataset.k || ctrl || e.altKey) return;
    if (s.dataset.k === 'dasar' && e.key === 'Enter') {
      e.preventDefault();
      const semua = [...lembar.querySelectorAll('input[data-k="dasar"]')], tujuan = semua[semua.indexOf(s) + (e.shiftKey ? -1 : 1)];
      if (tujuan) { tujuan.focus(); tujuan.select(); } else { s.blur(); fokusHarga(s.dataset.kunci); }
      return;
    }
    const sel = [...lembar.querySelectorAll('[data-k]')], diketik = (x) => x.nodeName !== 'BUTTON' && x.nodeName !== 'A', ke = (x) => { if (!x) return false; e.preventDefault(); x.focus(); x.select?.(); return true; };
    const tegak = (n) => { const satu = sel.filter((x) => x.dataset.k === s.dataset.k); return satu[satu.indexOf(s) + n]; };
    if (e.key === 'Escape' && s.dataset.h === undefined && s.dataset.id && (s.dataset.asal === undefined || s.value === s.dataset.asal)) { e.preventDefault(); barisan.kePegangan(Number(s.dataset.id)); } // sekali lagi: dari sel ke barisnya
    else if (e.key === 'Escape' && s.dataset.asal !== undefined) { s.value = s.dataset.asal; s.select(); }
    else if (e.key === 'Tab') { const i = sel.indexOf(s); ke(e.shiftKey ? sel.slice(0, i).findLast(diketik) : sel.slice(i + 1).find(diketik)); }
    else if (e.key === 'Enter' && s.matches('input, textarea')) {
      e.preventDefault();
      const terakhir = s.dataset.h === undefined && !e.shiftKey && Number(s.dataset.id) === rab().at(-1).id;
      if (terakhir) { const berisi = s.value.trim(); s.blur(); if (berisi) { aktif = rab().at(-1).id; tambah('item'); } else s.focus(); } else ke(tegak(e.shiftKey ? -1 : 1));
    } else if (/^Arrow(Up|Down)$/.test(e.key) && s.nodeName !== 'SELECT') ke(tegak(e.key === 'ArrowUp' ? -1 : 1));
    else if (/^Arrow(Left|Right)$/.test(e.key) && s.nodeName !== 'SELECT') {
      const kiri = e.key === 'ArrowLeft', teks = s.matches('input, textarea'), semua = teks && s.value.length > 0 && s.selectionStart === 0 && s.selectionEnd === s.value.length;
      if (!teks || semua || (s.selectionStart === s.selectionEnd && s.selectionStart === (kiri ? 0 : s.value.length))) ke(sel[sel.indexOf(s) + (kiri ? -1 : 1)]);
    }
  }
  function saatKlik(e) {
    const s = e.target.closest('[data-aksi]');
    if (!s) return;
    const id = Number(s.dataset.id), b = baris(id);
    if (s.dataset.aksi === 'harga') { rinciHarga = rinciHarga === id ? null : id; rinci = null; aktif = id; gambar(); if (rinciHarga) fokusHarga(); else lembar.querySelector(`[data-aksi="harga"][data-id="${id}"]`)?.focus(); }
    else if (s.dataset.aksi === 'tutup-harga') { rinciHarga = null; gambar(); lembar.querySelector(`[data-aksi="harga"][data-id="${id}"]`)?.focus(); }
    else if (s.dataset.aksi === 'harga-berikut') hargaBerikut(id);
    else if (s.dataset.aksi === 'pakai-usulan') { const { kunci } = s.dataset; ubahHarga(hargaUsulan(S.proyek, cariHarga(kunci), 0)); fokusHarga(kunci); }
    else if (s.dataset.aksi === 'rinci') { rinci = rinci === id ? null : id; rinciHarga = null; gambar(); lembar.querySelector(rinci ? `[data-id="${id}"][data-h="0"]` : `[data-id="${id}"][data-k="rinci"]`)?.focus(); }
    else if (s.dataset.aksi === 'hapus-hitung') ubah(() => { b.hitung.splice(Number(s.dataset.h), 1); });
    else if (s.dataset.aksi === 'lepas') { ubah(() => { b.ahsp = null; delete b.otomatis; }, t('ahsp-lepas')); fokus(id, 'harga'); }
    else if (s.dataset.aksi === 'cari') cariUntuk([id], '#/rab');
  }

  /** Buka pencarian untuk memilih AHSP bagi item `ids`, lalu kembali ke layar `dari`. */
  function cariUntuk(ids, dari) {
    const { uraian } = baris(ids[0]);
    S.untuk = { ids, dari };
    $('tanya').value = cari(S.indeks, uraian, '').length ? uraian : '';
    $('bab').value = '';
    location.hash = '#/';
  }
  const untuk = () => (S.untuk ? S.untuk.ids.map(baris).filter(Boolean) : []);
  /** Pasang AHSP; yang kosong di item diisi dari analisisnya. @param pasangan [{ id: [id item], a: analisis }]; @param otomatis dipasang aplikasi, bukan dipilih pengguna */
  function pasangAhsp(pasangan, otomatis = false) {
    for (const { a } of pasangan) S.proyek.ahsp[a.kode] = salinAhsp(a);
    ubah(() => { for (const { id, a } of pasangan) for (const b of id.map(baris)) { if (otomatis) b.otomatis = true; else delete b.otomatis; Object.assign(b, { ahsp: a.kode, sendiri: false, uraian: b.uraian || pisahRujukan(a.nama).nama.slice(0, 500), satuan: b.satuan || a.satuan }); } });
    return $('rab-pesan').classList.contains('perlu') ? $('rab-pesan').textContent : '';
  }

  /* Gambar */
  const galatVolume = (v) => (v.galat ? t(`volume-${v.galat}`) : null);
  function sel(b, kolom, isi, sifat = {}) {
    const nama = `${t({ uraian: 'uraian', satuan: 'satuan', volume: 'volume', harga: 'harga-satuan' }[kolom])}: ${b.uraian || b.no}`;
    const umum = { 'data-id': b.id, 'data-k': kolom, 'data-asal': isi, 'aria-label': nama, autocomplete: 'off', value: isi, ...sifat };
    return kolom === 'uraian' ? el('textarea', { rows: Math.max(1, Math.ceil(isi.length / 48)), maxlength: 500, spellcheck: 'false', ...umum }) : el('input', { type: 'text', inputmode: kolom === 'satuan' ? null : 'decimal', maxlength: kolom === 'satuan' ? 40 : null, ...umum });
  }
  /** Tombol buka dan tutup: terbuka berarti terisi warna, panahnya berputar, dan tulisannya "Tutup". */
  const tombolRinci = (aksi, k, b, buka, tulisan, label, kelas = '') => el('button', { type: 'button', class: `buka-tutup ${kelas}`.trim(), 'data-aksi': aksi, 'data-k': k, 'data-id': b.id, 'aria-expanded': String(buka), title: label }, buka ? t('tutup-rinci') : tulisan, label && el('span', { class: 'hanya-pembaca' }, `: ${label}`));
  const selNo = (b) => el('th', { scope: 'row', class: 'l-no' }, el('span', { class: 'nomor' }, el('input', { type: 'checkbox', class: 'centang-baris', tabindex: -1, 'data-id': b.id, 'aria-label': t('pilih-label', { nama: b.uraian || b.no }) }), el('button', { type: 'button', class: 'pegangan', tabindex: -1, 'data-id': b.id, 'aria-label': t('seret-label', { nama: b.uraian || b.no }), title: t('seret') }, b.no)));
  function barisRab(b) {
    const kelas = [b.jenis, b.jenis === 'judul' && `tingkat-${b.tingkat}`, b.id === aktif && 'aktif'].filter(Boolean).join(' ');
    if (b.jenis === 'judul') return el('tr', { class: kelas, 'data-baris': b.id }, selNo(b), el('td', { colspan: 4 }, sel(b, 'uraian', b.uraian, { placeholder: t('judul-kosong') })), el('td', { class: 'angka l-hasil' }, rupiah(b.jumlah)), el('td', { colspan: 2 }));
    const galat = galatVolume(b.vol), a = b.ahsp && S.proyek.ahsp[b.ahsp], resmi = a && sumberResmi(a);
    return el('tr', { class: kelas, 'data-baris': b.id },
      selNo(b),
      el('td', {}, sel(b, 'uraian', b.uraian, { placeholder: t('item-kosong') })),
      el('td', { class: 'l-satuan' }, sel(b, 'satuan', b.satuan), b.bedaSatuan && el('small', { class: 'perlu' }, t('beda-satuan', { s: b.bedaSatuan }))),
      el('td', {}, el('span', { class: 'dengan-tombol' }, sel(b, 'volume', angka(b.vol.nilai), { readonly: b.hitung.length > 0, class: 'angka' }),
        tombolRinci('rinci', 'rinci', b, rinci === b.id, t('rinci'), t('rinci-label', { nama: b.uraian || b.no }))), galat && el('small', { class: 'perlu' }, galat)),
      el('td', {}, a && b.kurang ? tombolRinci('harga', 'harga', b, rinciHarga === b.id, t('kurang', { n: b.kurang }), null, 'kurang')
        : el('span', { class: a ? 'dengan-tombol' : 'dengan-tombol tanpa' }, sel(b, 'harga', b.hargaSatuan === null ? '' : rupiah(b.hargaSatuan), { readonly: Boolean(b.ahsp), class: 'angka' }),
          a && tombolRinci('harga', 'rinci-harga', b, rinciHarga === b.id, t('rinci'), t('rinci-harga-label', { nama: b.uraian || b.no })))),
      el('td', { class: 'angka l-hasil' }, b.jumlah === null ? '–' : rupiah(b.jumlah)),
      el('td', { class: 'l-ahsp' }, a ? [el('span', { class: 'kode-ahsp' }, el('a', { href: `#/ahsp/${b.ahsp}`, 'data-k': 'ahsp', 'data-id': b.id, title: a.nama }, b.ahsp), el('button', { type: 'button', 'data-aksi': 'lepas', 'data-k': 'lepas', 'data-id': b.id, 'aria-label': t('lepas-label', { k: b.ahsp }) }, '×')), b.otomatis && el('small', {}, t('otomatis'))]
        : [el('button', { type: 'button', 'data-aksi': 'cari', 'data-k': 'ahsp', 'data-id': b.id }, t('nav-cari')), b.harga !== null && el('small', {}, t('tanpa-analisa'))]),
      el('td', { class: 'l-sumber', title: resmi ? resmi.lengkap : null }, resmi ? [el('span', {}, resmi.edaran), resmi.permen && el('small', {}, resmi.permen)] : '–'));
  }
  function barisRinciHarga(b) {
    const h = hargaItem(b), lagi = hasil.baris.some((x) => x.id !== b.id && kosongDi(x)), ketikan = h.baris.some((x) => x.data && !x.data.sumber);
    const satu = (x) => (x.koef === null ? el('tr', {}, el('td', { colspan: 6 }, x.nama)) : el('tr', {},
      el('td', { class: 'h-uraian' }, x.nama), el('td', { class: 'angka' }, x.tertulis), el('td', { class: 'tengah' }, x.satuan),
      selHarga({ ...x, nama: x.namaHarga }, { 'data-id': b.id }), el('td', { class: 'angka' }, x.jumlah === null ? '–' : rupiah(x.jumlah)), selAsal({ ...x, nama: x.namaHarga }, S.proyek)));
    return el('tr', { class: 'rincian-volume rincian-harga' }, el('td', { colspan: 8 }, el('div', {},
      el('p', {}, el('strong', {}, t('harga-item', { k: b.ahsp })), ' ', t('harga-item-ket')),
      el('table', {}, el('thead', {}, el('tr', {}, [['uraian'], ['koef', 'angka'], ['satuan', 'tengah'], ['harga-satuan', 'angka'], ['jumlah-harga', 'angka'], ['sumber-usulan']].map(([k, kelas]) => el('th', { scope: 'col', class: kelas }, t(k))))),
        el('tbody', {}, h.baris.map(satu)),
        el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', colspan: 4 }, `${t('total')} (${t('umum')} ${String(S.proyek.persen).replace('.', ',')}%)`), el('td', { class: 'angka' }, h.total === null ? '–' : rupiah(h.total)), el('td', {})))),
      ketikan ? el('label', { class: 'sumber-cepat' }, el('span', { class: 'perlu' }, t('sumber-cepat')), el('input', { type: 'text', 'data-k': 'sumber', 'data-id': b.id, maxlength: 100, placeholder: t('nama-sumber-contoh'), value: S.proyek.sumber })) : '',
      el('p', { class: 'aksi' }, lagi ? el('button', { type: 'button', class: 'tombol utama', 'data-aksi': 'harga-berikut', 'data-id': b.id }, t('harga-berikut')) : '', el('button', { type: 'button', class: 'tombol', 'data-aksi': 'tutup-harga', 'data-id': b.id }, t('tutupnya'))))));
  }
  function barisRinci(b) {
    const acuan = hasil.baris.filter((x) => x.jenis === 'item' && x.id !== b.id), kepala = ['keterangan', 'tanda', 'jumlah-k', 'panjang', 'lebar', 'tinggi', 'volume-acuan', 'volume', ''];
    const isian = (i, k, isi, sifat = {}) => el('input', { type: 'text', 'data-id': b.id, 'data-h': i, 'data-k': `h-${k}`, 'data-asal': isi, 'aria-label': `${t({ uraian: 'keterangan', jumlah: 'jumlah-k', p: 'panjang', l: 'lebar', t: 'tinggi' }[k])}, ${t('baris-ke', { n: i + 1 })}`, autocomplete: 'off', value: isi, ...sifat });
    const satu = (h, i) => el('tr', {},
      el('td', {}, isian(i, 'uraian', h.uraian, { maxlength: 500, placeholder: i === b.hitung.length ? t('hitung-baru') : null })),
      el('td', {}, el('select', { 'data-id': b.id, 'data-h': i, 'data-k': 'h-tanda', 'aria-label': `${t('tanda')}, ${t('baris-ke', { n: i + 1 })}` }, el('option', { value: 1, selected: h.tanda === 1 }, '+'), el('option', { value: -1, selected: h.tanda === -1 }, '−'))),
      UKURAN.map((k) => el('td', {}, isian(i, k, angka(h[k]), { inputmode: 'decimal', class: 'angka' }))),
      el('td', {}, el('select', { 'data-id': b.id, 'data-h': i, 'data-k': 'h-dari', 'aria-label': `${t('volume-acuan')}, ${t('baris-ke', { n: i + 1 })}` }, el('option', { value: '', selected: h.dari === null }, '–'),
        h.dari !== null && !acuan.some((x) => x.id === h.dari) && el('option', { value: h.dari, selected: true }, h.dari === b.id ? b.uraian : t('volume-hilang')),
        acuan.map((x) => el('option', { value: x.id, selected: x.id === h.dari }, `${x.no}. ${x.uraian.slice(0, 60) || t('tanpa-uraian')}`)))),
      el('td', { class: 'angka l-hasil' }, i < b.hitung.length && b.vol.baris[i] !== null ? angka(b.vol.baris[i]) : ''),
      el('td', {}, i < b.hitung.length && el('button', { type: 'button', 'data-aksi': 'hapus-hitung', 'data-id': b.id, 'data-h': i, 'aria-label': `${t('hapusnya')} ${t('baris-ke', { n: i + 1 })}` }, '×')));
    return el('tr', { class: 'rincian-volume' }, el('td', { colspan: 8 }, el('div', {},
      el('p', {}, el('strong', {}, t('backup', { nama: b.uraian || b.no })), ' ', t('backup-ket')),
      el('table', {}, el('thead', {}, el('tr', {}, kepala.map((k) => el('th', { scope: 'col', class: ['jumlah-k', 'panjang', 'lebar', 'tinggi', 'volume'].includes(k) ? 'angka' : null }, k && t(k))))),
        el('tbody', {}, [...b.hitung, barisHitung()].map(satu)),
        el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', colspan: 7 }, t('volume')), el('td', { class: 'angka l-hasil' }, b.hitung.length ? galatVolume(b.vol) || (b.vol.nilai === null ? '–' : `${angka(b.vol.nilai)} ${b.satuan}`) : ''), el('td', {})))))));
  }
  /** Gambar ulang lembar beserta tanda pilihannya. */
  function segarkan() { samakan(lembar, susunLembar()); barisan.tandai(); }
  const susunLembar = () => el('div', {}, el('table', { class: 'grid' }, el('thead', {}, el('tr', {}, ['no', 'uraian', 'satuan', 'volume', 'harga-satuan', 'jumlah-harga', 'ahsp', 'sumber-resmi'].map((k) => el('th', { scope: 'col', class: { uraian: null, volume: 'angka geser', 'harga-satuan': 'angka geser', 'jumlah-harga': 'angka' }[k] ?? (k === 'uraian' ? null : 'tengah') }, k === 'no' ? el('span', { class: 'nomor' }, el('input', { type: 'checkbox', class: 'centang-semua', 'aria-label': t('pilih-semua') }), t(k)) : t(k))))),
    el('tbody', {}, hasil.baris.map((b) => (b.jenis !== 'item' ? barisRab(b) : b.id === rinci ? [barisRab(b), barisRinci(b)] : b.id === rinciHarga ? [barisRab(b), barisRinciHarga(b)] : barisRab(b))))));

  function gambarRekap() {
    const utama = hasil.baris.filter((b) => b.jenis === 'judul' && b.tingkat === 0), manual = hasil.baris.filter((b) => b.sendiri && !b.ahsp).length, cocokkan = belumCocok(rab()).reduce((n, k) => n + k.id.length, 0), kena = hargaPerlu(S.proyek).filter((h) => h.data?.ppn).length;
    const satu = (nama, nilai, kelas) => el('div', { class: kelas }, el('dt', {}, nama), el('dd', {}, nilai));
    samakan($('rekap'), el('div', {}, el('h2', {}, t('rekap')), el('dl', { class: 'jumlahan' },
      utama.map((b) => satu(`${b.no}. ${b.uraian || t('tanpa-uraian')}`, rupiah(b.jumlah))), satu(t('jumlah-tanpa-ppn'), rupiah(hasil.total)),
      satu([t('ppn'), ' ', el('input', { id: 'pajak', type: 'text', inputmode: 'decimal', 'aria-label': t('ppn-label'), value: angka(S.proyek.pajak), autocomplete: 'off' }), ' %'], rupiah(hasil.ppn)),
      satu(t('total-ppn'), `Rp ${rupiah(hasil.akhir)}`, 'total')),
    el('p', { class: 'pengantar' }, t('ppn-ket')),
    setelanPpn(S.proyek, 'rekap'),
    hasil.belum ? el('p', { class: 'beri-tahu perlu', id: 'belum' }, t('belum-lengkap', { n: jumlah(hasil.belum) })) : '',
    kena ? el('p', { class: 'pengantar', id: 'ppn-keluar' }, t(S.proyek.pajak > 0 ? 'ppn-keluar' : 'ppn-nol', { n: jumlah(kena) })) : '',
    cocokkan ? el('p', { class: 'deret-tombol' }, el('a', { class: 'tombol utama', id: 'ke-cocokkan', href: '#/cocokkan' }, t('ke-cocokkan', { n: jumlah(cocokkan) }))) : '',
    manual ? el('p', { class: 'beri-tahu' }, t('manual', { n: jumlah(manual) }), S.proyek.pajak > 0 ? ` ${t('manual-ppn')}` : '') : ''));
  }
  function gambarAlat() {
    const b = baris(aktif), mati = { judul: false, item: false, baris: !b, naik: !b && !barisan.ada(), turun: !b && !barisan.ada(), hapus: !b && !barisan.ada(), urung: !urung.length, ulang: !ulang.length };
    for (const [k, m] of Object.entries(mati)) $(`rab-${k}`).disabled = m;
    // Tetap bisa ditekan supaya alasannya terbaca juga di layar sentuh dan pembaca layar.
    for (const [k, n, pintas] of [['kanan', 1, '→'], ['kiri', -1, '←']]) {
      const halangan = halanganTingkat(rab(), letak(aktif), n);
      $(`rab-${k}`).setAttribute('aria-disabled', String(Boolean(halangan)));
      $(`rab-${k}`).title = halangan ? t(halangan) : `Alt + Shift + ${pintas}`;
    }
  }
  function gambar() {
    if ($('hal-rab').hidden) return; // digambar saat layarnya dibuka
    hasil = hitungRab(S.proyek);
    if (!baris(aktif)) aktif = null;
    if (!baris(rinci)) rinci = null;
    if (!baris(rinciHarga)?.ahsp) rinciHarga = null;
    $('rab-kosong').hidden = rab().length > 0;
    lembar.hidden = $('rekap').hidden = $('rab-unduh').hidden = $('penafian-rab').hidden = rab().length === 0;
    segarkan();
    const perlu = hargaPerlu(S.proyek), kosong = perlu.some((h) => !h.data);
    $('rab-bilah').hidden = !kosong;
    samakan($('rab-bilah'), kosong ? susunBilah(S.proyek, 'rab', perlu) : el('div'));
    if (kosong) muatWilayah(gambar);
    gambarRekap();
  }

  /* Mengumpulkan item dari pencarian ke satu judul */
  const judulTujuan = () => baris(tujuan) || rab().findLast((b) => b.jenis === 'judul') || null;
  /** Letak item baru: sesudah item langsung di judul tujuan, sebelum subjudulnya. */
  function sesudahItem() {
    const j = judulTujuan();
    if (!j) return rab().length;
    let i = letak(j.id) + 1;
    while (rab()[i]?.jenis === 'item') i += 1;
    return i;
  }
  function gambarDaftar(berita = '') {
    const h = hitungRab({ ...S.proyek, harga: {} }), kini = judulTujuan();
    $('tujuan').replaceChildren(...(kini ? [] : [el('option', { value: '' }, t('tanpa-judul'))]), ...h.baris.filter((b) => b.jenis === 'judul').map((b) => el('option', { value: b.id, selected: b.id === kini?.id }, `${'\u2003'.repeat(b.tingkat)}${b.no}. ${b.uraian || t('tanpa-uraian')}`)));
    $('buka-daftar').textContent = t('buka-rab', { n: jumlah(h.baris.filter((b) => b.jenis === 'item').length) });
    $('daftar-pesan').textContent = berita;
  }
  $('tujuan').addEventListener('change', (e) => { tujuan = Number(e.target.value); });
  $('judul-baru').addEventListener('submit', (e) => {
    e.preventDefault();
    const nama = $('nama-judul').value.trim();
    if (!nama || rab().length >= BARIS_MAKS) return;
    const id = idBaru(rab());
    ubah(() => { rab().push(judulBaru(id, nama.slice(0, 500), 0)); });
    tujuan = id;
    $('nama-judul').value = '';
    gambarDaftar(t('judul-dibuat', { nama }));
  });

  async function unduhXlsx() {
    try {
      unduh(await buatXlsx(susunHasil(S.proyek, hasil, infoBerkas())), namaBerkas(S.proyek, new Date().toISOString()).replace(/\.json$/, '-RAB.xlsx'), TIPE_XLSX);
      terunduh();
      const halangan = halanganImpor(hasil);
      pesan([hasil.belum ? t('terunduh-belum', { n: jumlah(hasil.belum) }) : t('terunduh'), halangan && t(halangan.kunci, halangan)].filter(Boolean).join(' '), hasil.belum > 0 || Boolean(halangan));
    } catch (g) { pesan(g.message, true); }
  }

  const bukaImpor = siapkanImpor((daftar, perBagian) => {
    if (rab().length + daftar.length > BARIS_MAKS) return t('rab-penuh', { n: jumlah(BARIS_MAKS) });
    const mulai = idBaru(rab()), baru = daftar.map((b, i) => ({ ...b, id: mulai + i }));
    const r = perBagian ? masukkanBagian(rab(), kelompokkan(S.padanan ??= siapkanPadanan(S.data), daftar), mulai) : { rab: [...rab(), ...baru], id: baru.map((b) => b.id) };
    if (r.rab.length > BARIS_MAKS) return t('rab-penuh', { n: jumlah(BARIS_MAKS) });
    ubah(() => { S.proyek.rab = r.rab; });
    S.baruDiimpor = new Set(r.id);
    location.hash = '#/cocokkan';
    return '';
  });
  for (const id of ['rab-impor', 'cari-impor']) $(id).addEventListener('click', bukaImpor);

  $('rab-bilah').addEventListener('click', (e) => {
    const aksi = e.target.closest('button[data-aksi]')?.dataset.aksi;
    if (aksi === 'harga-pasti') { const r = hargaPasti(S.proyek); ubahHarga(r.harga, t('wilayah-dipakai', { n: jumlah(r.n), s: r.sumber })); }
    else if (aksi === 'harga-lengkapi') hargaBerikut();
  });
  $('rab-bilah').addEventListener('change', (e) => {
    const { dataset: { aksi }, value } = e.target;
    if (aksi === 'zona') { gantiZona(Number(value)); gambar(); }
    else if (aksi === 'jam' && ubahJam(value) === null) { gambar(); pesan(t('jam-salah', { isi: value }), true); }
  });
  lembar.addEventListener('change', saatUbah);
  lembar.addEventListener('paste', saatTempel);
  lembar.addEventListener('keydown', saatTekan);
  lembar.addEventListener('click', saatKlik);
  lembar.addEventListener('focusin', (e) => {
    const id = Number(e.target.dataset.id);
    if (!id || id === aktif) return;
    lembar.querySelector('tr.aktif')?.classList.remove('aktif');
    aktif = id;
    lembar.querySelector(`tr[data-baris="${id}"]`)?.classList.add('aktif');
    gambarAlat();
  });
  for (const [k, fn] of Object.entries(AKSI)) $(`rab-${k}`).addEventListener('click', fn);
  $('rekap').addEventListener('click', (e) => { if (e.target.dataset.aksi === 'samakan-ppn') ubahPpnDaftar(); });
  $('rekap').addEventListener('change', (e) => {
    if (e.target.dataset.aksi === 'daftar-ppn') { ubahPpnDaftar(e.target.checked); return; }
    if (e.target.id !== 'pajak') return;
    const n = bacaAngka(e.target.value);
    if (n === null || n > 100) { gambarRekap(); pesan(t('angka-salah', { isi: e.target.value }), true); return; }
    S.proyek.pajak = n;
    const galat = catat();
    gambar();
    pesan(galat, Boolean(galat));
  });
  $('unduh-xlsx').addEventListener('click', unduhXlsx);

  const KOSONG = {
    item: () => false, ahsp: (b) => !b.ahsp && !b.sendiri, sendiri: (b) => b.sendiri && !b.ahsp && b.harga === null, volume: (b, v) => v.get(b.id).nilai === null,
  };
  /** Fokus ke item berikutnya yang isiannya masih kosong; `tanya`: hanya periksa. @returns ada tidaknya */
  function keKosong(jenis, tanya = false) {
    const v = hitungVolume(rab()), i = letak(aktif), b = [...rab().slice(i + 1), ...rab().slice(0, i + 1)].find((x) => x.jenis === 'item' && KOSONG[jenis](x, v));
    if (tanya) return Boolean(b);
    if (!b) $(rab().length ? 'rab-item' : 'rab-impor').focus();
    else {
      fokus(b.id, { ahsp: 'uraian', sendiri: 'harga' }[jenis] ?? jenis);
      lembar.querySelector(`tr[data-baris="${b.id}"]`).scrollIntoView({ block: 'center' });
    }
    return Boolean(b);
  }

  return {
    keKosong,
    gambar() { pesan(); gambar(); nanti?.(); nanti = null; },
    /** Proyek diganti: riwayat urungkan milik proyek lama tidak berlaku lagi. */
    lupakan() { urung = []; ulang = []; aktif = null; rinci = null; rinciHarga = null; tujuan = null; S.untuk = null; barisan.lupakan(); },
    gambarDaftar: () => gambarDaftar(),
    untuk: () => untuk()[0] || null,
    cariUntuk,
    pakaiUntuk: pasangAhsp,
    /** Lepas AHSP yang dipasang otomatis, semuanya atau hanya item `ids`. */
    lepasOtomatis(ids = rab().filter((b) => b.otomatis).map((b) => b.id)) { const s = new Set(ids); ubah(() => { for (const b of rab()) if (s.has(b.id)) { b.ahsp = null; delete b.otomatis; } }); return s.size; },
    tandaiSendiri(ids) { ubah(() => { for (const b of ids.map(baris)) b.sendiri = true; }); return ''; },
    urungkan: () => AKSI.urung(),
    ubahHarga,
    ubahJam, ubahPpnDaftar,
    bisaUrung: () => urung.length > 0,
    /** Pakai analisis untuk item yang sedang dicarikan, atau tambahkan sebagai item baru di akhir. */
    pakai(a) {
      const pilihan = untuk();
      if (!pilihan.length) { // sedang mengumpulkan item: tetap di pencarian
        if (rab().length >= BARIS_MAKS) { $('daftar-pesan').textContent = t('rab-penuh', { n: jumlah(BARIS_MAKS) }); return; }
        const id = idBaru(rab());
        S.proyek.ahsp[a.kode] = salinAhsp(a);
        ubah(() => { rab().splice(sesudahItem(), 0, itemBaru(id, { uraian: pisahRujukan(a.nama).nama.slice(0, 500), satuan: a.satuan, ahsp: a.kode })); });
        aktif = id;
        gambarDaftar(t('ditambahkan', { nama: a.nama }));
        return;
      }
      const { ids, dari } = S.untuk;
      pasangAhsp([{ id: pilihan.map((b) => b.id), a }]);
      aktif = ids[0];
      S.untuk = null;
      if (dari === '#/rab') nanti = () => { fokus(ids[0], 'volume'); pesan(t('ahsp-dipakai', { k: a.kode })); };
      location.hash = dari;
    },
  };
}
