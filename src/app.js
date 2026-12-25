/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
import { version } from '../package.json';
import { BIDANG, BIDANG_AWAL, bidangAnalisis, bidangKode, lampiranAnalisis, tandaiBidang } from './inti/bidang.js';
import { cari, siapkan } from './inti/cari.js';
import { belumCocok, pilihanRab } from './inti/daftar.js';
import { BAGIAN, hitung, PERSEN_MAKS, PERSEN_MIN, tanpaPpn } from './inti/harga.js';
import { bacaBerkas, buatBerkas, namaBerkas } from './inti/proyek.js';
import { hargaPerlu } from './inti/rab.js';
import { $, el, unduh } from './tampilan/elemen.js';
import { infoBerkas } from './tampilan/info.js';
import { siapkanKepala } from './tampilan/kepala.js';
import { siapkanMasukan } from './tampilan/masukan.js';
import { isianSumber, siapkanHarga } from './tampilan/harga.js';
import { siapkanCocok } from './tampilan/cocok.js';
import { siapkanLangkah } from './tampilan/langkah.js';
import { siapkanRab } from './tampilan/rab.js';
import { bacaBidang, bacaSimpanan, bilaBerubah, catatBidang, simpan, tambahPilihan } from './tampilan/simpanan.js';
import { susunSatu } from './inti/hasil.js';
import { buatXlsx } from './inti/xlsx.js';
import { jumlah, rupiah, t, waktu } from './tampilan/teks.js';
import { asalHarga, hargaDiketik } from './tampilan/wilayah.js';

const LANGKAH = 40, CONTOH = { ck: ['fondasi', 'penulangan kolom', 'beton 20 MPa', 'bata merah', 'plesteran', 'lantai keramik', 'pintu', 'genteng', 'plafon', 'kloset', 'instalasi lampu'],
  sda: ['galian tanah', 'tanggul', 'pasangan batu', 'bronjong', 'bekisting', 'beton', 'geotekstil', 'tiang pancang', 'bored pile', 'u-ditch', 'pintu air', 'sumur bor', 'pipa baja'],
  bm: ['galian', 'timbunan', 'geotekstil', 'lapis fondasi agregat', 'laston', 'perkerasan beton', 'beton struktur', 'baja tulangan', 'tiang pancang', 'gorong-gorong', 'kereb', 'marka', 'rambu'] };
const S = { data: null, bidang: BIDANG_AWAL, isi: {}, indeks: [], peta: new Map(), hasil: [], tampil: LANGKAH, kode: null, ...bacaSimpanan() };

const kabar = (isi, ...anak) => $('kabar').replaceChildren(...(isi ? [el('p', {}, isi), ...anak] : []));

/* Proyek: tersimpan otomatis di browser, dan ke berkas saat diminta */
function gambarProyek() {
  $('nama-proyek').value = S.proyek.nama;
  $('status-berkas').textContent = S.berubah ? t('belum-berkas') : S.berkas ? t('sudah-berkas', { w: waktu(S.berkas) }) : t('belum-isi');
  $('nav-rab').textContent = `${t('nav-rab')}${S.proyek.rab.length ? ` (${jumlah(isiProyek(S.proyek).r)})` : ''}`;
  $('status-berkas').classList.toggle('perlu', S.berubah);
  gambarLangkah();
}
/** @returns pesan bila browser menolak menyimpan */
function catat() {
  S.berubah = true;
  S.terunduh = false;
  const ok = simpan(S);
  gambarProyek();
  return ok ? '' : t('gagal-simpan');
}
/** .xlsx baru diunduh: langkah terakhir selesai sampai ada perubahan lagi. */
function tandaiUnduh() { S.terunduh = true; simpan(S); gambarLangkah(); }
const rab = siapkanRab(S, catat, tandaiUnduh), harga = siapkanHarga(S, catat, kabar, rab), cocok = siapkanCocok(S, rab);
const isiProyek = (p) => ({ n: Object.keys(p.harga).length, r: p.rab.filter((b) => b.jenis === 'item').length });
let sesudahPindah = null;
/** Buka bagian pertama yang belum selesai pada langkah itu. */
function bukaLangkah(k) {
  const tanpaNama = !belumCocok(S.proyek.rab).length, hargaDasar = hargaPerlu(S.proyek).some((h) => !h.data) || !rab.keKosong('sendiri', true);
  const [alamat, lalu] = {
    item: ['#/rab', () => rab.keKosong('item')],
    ahsp: tanpaNama ? ['#/rab', () => rab.keKosong('ahsp')] : ['#/cocokkan', () => $('hal-cocok').querySelector('#daftar-cocok :is(select, button)')?.focus()],
    volume: ['#/rab', () => rab.keKosong('volume')],
    harga: hargaDasar ? ['#/harga', () => [...$('isi-harga').querySelectorAll('input[data-k="dasar"]')].find((e) => !e.value)?.focus()] : ['#/rab', () => rab.keKosong('sendiri')],
    unduh: ['#/rab', () => $('unduh-xlsx').focus()],
  }[k];
  if (location.hash === alamat) lalu(); else { sesudahPindah = lalu; location.hash = alamat; }
}
const gambarLangkah = siapkanLangkah(S, bukaLangkah);
function simpanBerkas() {
  const kini = new Date().toISOString();
  unduh(JSON.stringify(buatBerkas(S.proyek, kini), null, 2), namaBerkas(S.proyek, kini), 'application/json');
  tambahPilihan(pilihanRab(S.proyek.rab));
  S.berubah = false;
  S.berkas = kini;
  simpan(S);
  gambarProyek();
}
function pakaiBerkas({ proyek, disimpan }) {
  for (const p of [S.proyek, proyek]) tambahPilihan(pilihanRab(p.rab));
  Object.assign(S, { proyek, berubah: false, berkas: disimpan, terunduh: false });
  rab.lupakan();
  cocok.lupakan();
  const ok = simpan(S);
  gambarProyek();
  pindah();
  kabar(ok ? t('dibuka', { nama: proyek.nama || t('proyek-tanpa-nama'), ...isiProyek(proyek) }) : t('gagal-simpan'));
}
async function bukaBerkas(e) {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  let baru;
  try { baru = bacaBerkas(JSON.parse(await f.text())); } catch (g) { kabar(t(['versi-baru', 'berkas-rusak'].includes(g.message) ? g.message : 'bukan-proyek')); return; }
  const kini = isiProyek(S.proyek);
  if (!kini.n && !S.proyek.rab.length && !S.berubah) { pakaiBerkas(baru); return; }
  const nama = (p) => p.nama || t('proyek-tanpa-nama'), lama = S.berkas && baru.disimpan && Date.parse(baru.disimpan) < Date.parse(S.berkas);
  const d = $('dialog-ganti');
  const isi = () => d.replaceChildren(
    el('h2', { id: 'judul-ganti' }, t('ganti-judul')),
    el('p', {}, t('ganti-kini', { nama: nama(S.proyek), ...kini, s: t(S.berubah ? 'ganti-belum' : 'ganti-sudah') })),
    el('p', {}, t('ganti-baru', { nama: nama(baru.proyek), ...isiProyek(baru.proyek), w: waktu(baru.disimpan) })),
    lama ? el('p', { class: 'perlu' }, t('ganti-lama')) : '',
    el('div', { class: 'deret-tombol' },
      S.berubah && el('button', { type: 'button', class: 'tombol utama', onclick: () => { simpanBerkas(); isi(); } }, t('simpan-dulu')),
      el('button', { type: 'button', class: 'tombol', onclick: () => { d.close(); pakaiBerkas(baru); } }, t('ganti')),
      el('button', { type: 'button', class: 'tombol', onclick: () => d.close() }, t('tutup'))));
  isi();
  d.showModal();
}

const sumberHal = (a) => t(a.hal ? 'sumber' : 'sumber-pdf', { l: lampiranAnalisis(a), hal: a.hal, pdf: a.pdf });

/* Hasil pencarian; tombol + mengumpulkan item ke RAB tanpa meninggalkan pencarian */
function pilihItem(a) {
  const fokus = document.activeElement?.dataset.kode;
  rab.pakai(a);
  if (['#/rab', '#/cocokkan'].includes(location.hash)) return;
  gambarHasil();
  if (fokus) $('hasil').querySelector(`[data-kode="${fokus}"]`)?.focus();
}
function susunHasil() {
  S.hasil = cari(S.indeks, $('tanya').value, $('bab').value);
  S.tampil = LANGKAH;
  gambarHasil();
}
function gambarHasil() {
  $('jumlah').textContent = t('jumlah', { n: jumlah(S.hasil.length) });
  $('hapus').hidden = !$('tanya').value;
  $('contoh').hidden = Boolean($('tanya').value);
  $('kosong').hidden = S.hasil.length > 0;
  $('lagi').hidden = S.hasil.length <= S.tampil;
  const dipakai = new Map(), untuk = rab.untuk();
  for (const b of S.proyek.rab) if (b.ahsp) dipakai.set(b.ahsp, (dipakai.get(b.ahsp) || 0) + 1);
  $('hasil').replaceChildren(...S.hasil.slice(0, S.tampil).map((a) => el('li', { class: dipakai.has(a.kode) ? 'terpilih' : null },
    el('a', { href: `#/ahsp/${a.kode}`, 'aria-current': a.kode === S.kode ? 'true' : null },
      el('span', { class: 'baris-atas' }, el('span', { class: 'kode' }, a.kode), el('span', {}, t('per-satuan', { s: a.satuan })), a.ragu && el('span', { class: 'cap' }, t('ragu')), dipakai.has(a.kode) && el('span', { class: 'sudah' }, t('ada-di-rab', { n: dipakai.get(a.kode) }))),
      el('span', { class: 'nama' }, a.nama)),
    !a.ragu && el('button', { type: 'button', class: 'tambah', 'data-kode': a.kode, 'aria-label': `${t(untuk ? 'pakai' : 'tambah-rab')}: ${a.nama}`, onclick: () => pilihItem(a) }, untuk ? t('pakai-singkat') : '+'))));
}

/* Rincian analisis */
const jejak = (a) => a.kode.split('.').map((_, i, k) => S.isi[bidangAnalisis(a)].judul[k.slice(0, i + 1).join('.')]).filter(Boolean).join(' › ');

function simpanSatu(b, teks, masukan) {
  const harga = hargaDiketik(S.proyek, { kunci: b.kunci, nama: b.namaHarga, satuan: b.satuan }, teks);
  if (harga === null) {
    masukan.setAttribute('aria-invalid', 'true');
    masukan.closest('td').querySelector('small').textContent = t('harga-salah');
    return;
  }
  if (harga !== S.proyek.harga) kabar(rab.ubahHarga(harga));
  gambarRincian();
}
function barisHarga(b, i) {
  if (b.koef === null) return el('tr', { class: 'induk' }, el('td', { class: 'k-no' }), el('td', { colspan: 6 }, b.nama));
  return el('tr', { class: b.sub ? 'sub' : null },
    el('td', { class: 'k-no' }),
    el('td', { class: 'k-uraian' }, b.nama, b.ket && el('small', {}, b.ket)),
    el('td', { class: 'k-kode tengah', 'data-label': b.kode ? t('kode') : null }, b.kode),
    el('td', { class: 'k-satuan tengah', 'data-label': t('satuan') }, b.satuan),
    el('td', { class: 'k-koef angka', 'data-label': t('koef') }, b.tertulis),
    el('td', { class: 'k-harga', 'data-label': t('harga-satuan') },
      el('input', { id: `h-${i}`, inputmode: 'decimal', autocomplete: 'off', 'aria-label': `${t('harga-satuan')}: ${b.namaHarga}, ${b.satuan}`, 'aria-describedby': `k-${i}`, value: b.data ? rupiah(b.data.harga) : '', onchange: (e) => simpanSatu(b, e.target.value, e.target) }),
      el('small', { id: `k-${i}`, class: b.data && !b.data.sumber ? 'perlu' : null }, b.data ? asalHarga(b.data) + (b.data.ppn && S.proyek.pajak ? ` · ${t('dihitung-tanpa', { h: rupiah(tanpaPpn(b.data, S.proyek.pajak)) })}` : '') : '')),
    el('td', { class: 'k-jumlah angka', 'data-label': t('jumlah-harga') }, b.jumlah === null ? '–' : rupiah(b.jumlah)));
}

const unduhAnalisis = async (a) => unduh(await buatXlsx(susunSatu(S.proyek, a, infoBerkas())), `AHSP-${a.kode}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
/** Tombol dari analisis ke RAB; kosong bila analisisnya belum pasti. */
function tombolRab(a) {
  if (a.ragu) return '';
  const b = rab.untuk();
  return el('button', { type: 'button', class: 'tombol utama', id: 'ke-rab', onclick: () => pilihItem(a) }, b ? t('pakai') : t('tambah-rab'));
}
function gambarUntuk() {
  const b = rab.untuk();
  $('untuk').hidden = !b;
  $('daftar').hidden = Boolean(b);
  rab.gambarDaftar();
  $('untuk').replaceChildren(...(b ? [el('p', {}, t('untuk', { nama: b.uraian || t('tanpa-uraian'), s: b.satuan || '–' })), el('button', { type: 'button', class: 'tombol', onclick: () => { const { dari } = S.untuk; S.untuk = null; location.hash = dari; } }, t('kembali-rab'))] : []));
}

function gambarRincian() {
  const a = S.peta.get(S.kode), fokus = document.activeElement?.id;
  document.body.classList.toggle('ada-rincian', Boolean(a));
  if (!a) return $('rincian').replaceChildren(el('p', { class: 'pilih' }, t('pilih')));
  const h = hitung(a, S.proyek.harga, S.proyek.persen, S.proyek.pajak), beri = [];
  if (a.kodeDaftar !== undefined) beri.push(el('p', { class: 'beri-tahu' }, a.kodeDaftar ? t('kode-daftar', { k: a.kodeDaftar, a: a.kode }) : t('kode-tak-ada')));
  if (a.tipe === 'Informatif' && bidangAnalisis(a) !== BIDANG_AWAL) beri.push(el('p', { class: 'beri-tahu' }, t('informatif')));
  if (a.ragu) beri.push(el('p', { class: 'beri-tahu perlu' }, t('ragu-isi', { alasan: a.ragu.join('; ') })));
  const badan = [];
  for (const g of a.ragu ? [...BAGIAN, 'U', 'L', ''] : BAGIAN) {
    const isi = h.baris.map((b, i) => [b, i]).filter(([b]) => b.bagian === g);
    if (!isi.length && a.ragu) continue;
    const lengkap = isi.every(([b]) => b.koef === null || b.data);
    badan.push(el('tbody', {}, el('tr', { class: 'bagian' }, el('td', { class: 'k-no' }, a.ragu ? '' : 'ABC'[BAGIAN.indexOf(g)]), el('th', { colspan: 6, scope: 'rowgroup' }, t(g))), isi.map(([b, i]) => barisHarga(b, i)),
      a.ragu ? '' : el('tr', { class: 'jumlah-bagian' }, el('td', { colspan: 6, class: 'angka' }, t(`jumlah-${g}`)), el('td', { class: 'angka' }, lengkap ? rupiah(h.jumlah[g]) : '–'))));
  }
  const persen = el('select', { id: 'persen', 'aria-label': t('umum'), onchange: (e) => { S.proyek.persen = Number(e.target.value); kabar(catat()); gambarRincian(); } },
    Array.from({ length: (PERSEN_MAKS - PERSEN_MIN) * 2 + 1 }, (_, i) => PERSEN_MIN + i / 2).map((p) => el('option', { value: p, selected: p === S.proyek.persen }, `${String(p).replace('.', ',')}%`)));
  const kosong = h.kurang ? t('kurang', { n: h.kurang }) : '–';
  $('rincian').replaceChildren(
    el('div', { class: 'alat' }, el('a', { class: 'tombol kembali', href: '#/' }, t('kembali')), el('p', { class: 'jejak' }, jejak(a)), el('span', { class: 'aksi' }, a.ragu ? '' : el('button', { type: 'button', class: 'tombol', id: 'unduh-analisis', onclick: () => unduhAnalisis(a) }, t('unduh-analisis')), tombolRab(a))),
    el('h2', { id: 'nama-analisis', tabindex: -1 }, a.nama),
    el('p', { class: 'asal' }, el('span', { class: 'kode' }, a.kode), el('span', {}, t('per-satuan', { s: a.satuan })), el('span', {}, `SE 47/SE/Dk/2026, ${sumberHal(a)}`)),
    ...beri,
    ...(badan.length ? [
      a.ragu ? '' : isianSumber(S, catat, kabar, rab, gambarRincian, !S.proyek.sumber),
      el('table', { class: 'analisis' }, el('thead', {}, el('tr', {}, ['no', 'uraian', 'kode', 'satuan', 'koef', 'harga-satuan', 'jumlah-harga'].map((k) => el('th', { scope: 'col', class: ['koef', 'harga-satuan', 'jumlah-harga'].includes(k) ? 'angka' : k === 'uraian' ? null : 'tengah' }, t(k))))), badan),
    ] : []),
    ...(a.ragu ? [] : [el('dl', { class: 'jumlahan' },
      el('div', {}, el('dt', {}, `D. ${t('dasar')} (A+B+C)`), el('dd', {}, h.dasar === null ? kosong : rupiah(h.dasar))),
      el('div', {}, el('dt', {}, `E. ${t('umum')} `, persen, ' × D'), el('dd', {}, h.umum === null ? '–' : rupiah(h.umum))),
      el('div', { class: 'total' }, el('dt', {}, `F. ${t('total')} (D+E), ${t('per-satuan', { s: a.satuan })}`), el('dd', { id: 'total' }, h.total === null ? '–' : `Rp ${rupiah(h.total)}`))),
    h.tanpaSumber ? el('p', { class: 'beri-tahu perlu' }, t('tanpa-sumber', { n: h.tanpaSumber })) : '']),
    a.catatan ? el('section', { class: 'catatan' }, el('h3', {}, t('catatan')), el('p', {}, a.catatan)) : '');
  if (fokus && /^(h-\d+|persen|s-\w+)$/.test(fokus)) $(fokus)?.focus();
}

/* Alamat: #/, #/ahsp/<kode>, #/rab, #/cocokkan, atau #/harga */
function pindah(ev) {
  const h = decodeURIComponent(location.hash), kode = /^#\/ahsp\/([\w.]+)$/.exec(h)?.[1] || null, diHarga = h === '#/harga', diRab = h === '#/rab', diCocok = h === '#/cocokkan', diCari = !diHarga && !diRab && !diCocok;
  const sebelum = S.kode;
  S.kode = S.peta.has(kode) ? kode : null;
  const lain = kode && !S.kode && bidangKode(kode);
  if (lain && !S.isi[lain]) { gantiBidang(lain).then((ada) => { if (ada && location.hash.endsWith(kode)) pindah(); }); }
  $('hal-cari').hidden = !diCari;
  $('hal-cocok').hidden = !diCocok;
  $('hal-rab').hidden = !diRab;
  $('hal-harga').hidden = !diHarga;
  $('langkah').hidden = diCari;
  $('nav-cari').setAttribute('aria-current', diCari ? 'page' : 'false');
  $('nav-rab').setAttribute('aria-current', diRab || diCocok ? 'page' : 'false');
  $('nav-harga').setAttribute('aria-current', diHarga ? 'page' : 'false');
  document.title = `${diHarga ? t('harga-judul') : diRab ? t('rab-judul') : diCocok ? t('cocok-judul') : S.kode ? `${S.kode} ${S.peta.get(S.kode).nama}` : t('judul')} | Laporan-Estimasi`;
  if (ev) kabar('');
  if (diHarga) harga.gambar();
  else if (diRab) rab.gambar();
  else if (diCocok) cocok.gambar();
  else {
    if (ev && S.untuk) susunHasil(); else gambarHasil();
    gambarUntuk();
    gambarRincian();
    if (ev && S.kode && S.kode !== sebelum) { $('rincian').scrollTop = 0; if (matchMedia('(max-width: 999px)').matches) { scrollTo(0, 0); $('nama-analisis').focus({ preventScroll: true }); } }
    else if (ev && sebelum && !S.kode) $('hasil').querySelector(`a[href="#/ahsp/${sebelum}"]`)?.focus();
  }
  sesudahPindah?.();
  sesudahPindah = null;
}

function terapkanTeks() {
  document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = t(e.dataset.t); });
  document.querySelectorAll('[data-t-label]').forEach((e) => e.setAttribute('aria-label', t(e.dataset.tLabel)));
  document.querySelectorAll('[data-t-contoh]').forEach((e) => { e.placeholder = t(e.dataset.tContoh); });
  document.querySelectorAll('[data-bahasa]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.bahasa === window.PortalBahasa.aktif())));
}

function isiBab() {
  const { judul } = S.isi[S.bidang], induk = (k) => k.slice(0, k.lastIndexOf('.')), ada = [...new Set(S.indeks.flatMap((x) => (judul[induk(x.bab)] ? [induk(x.bab), x.bab] : [x.bab])))].sort((p, q) => p.localeCompare(q, 'id', { numeric: true }));
  const semua = $('bab').options[0];
  $('bab').replaceChildren(semua, ...ada.map((k) => el('option', { value: k }, `${ada.includes(induk(k)) ? '\u2003' : ''}${k} ${judul[k] || ''}`)));
  semua.selected = true;
}

/* Tiap bidang punya berkas data sendiri; yang tidak dibuka tidak diunduh. */
async function muatBidang(k) {
  if (S.isi[k]) return;
  const r = await fetch(`./${BIDANG[k].berkas}`);
  if (!r.ok) throw new Error(r.status);
  const data = tandaiBidang(await r.json(), k);
  S.isi[k] = { ...data, indeks: siapkan(data) };
  for (const a of data.analisis) S.peta.set(a.kode, a);
}
function gambarBidang() {
  S.indeks = S.isi[S.bidang].indeks;
  $('bidang').value = S.bidang;
  $('coba').textContent = t(`coba-${S.bidang}`);
  $('tanya').placeholder = t(`cari-contoh-${S.bidang}`);
  $('contoh').replaceChildren($('coba'), ...CONTOH[S.bidang].map((c) => el('button', { type: 'button', onclick: () => { $('tanya').value = c; susunHasil(); $('tanya').focus(); } }, c)));
}
/** @returns false bila datanya gagal dimuat; bidang sebelumnya tetap dipakai */
async function gantiBidang(k) {
  $('bidang').disabled = true;
  try { await muatBidang(k); } catch { kabar(t('gagal-muat')); $('bidang').value = S.bidang; return false; } finally { $('bidang').disabled = false; }
  S.bidang = k;
  catatBidang(k);
  gambarBidang();
  isiBab();
  susunHasil();
  return true;
}

async function mulai() {
  terapkanTeks();
  $('versi').textContent = `Laporan-Estimasi v${version}`;
  siapkanKepala();
  siapkanMasukan();
  try {
    await muatBidang(BIDANG_AWAL); // selalu dimuat: pencocokan daftar item memakainya
    const lain = bidangKode(decodeURIComponent(location.hash).replace('#/ahsp/', '')) ?? bacaBidang();
    S.bidang = await muatBidang(lain).then(() => lain, () => BIDANG_AWAL);
  } catch { document.addEventListener('bahasa:ganti', () => { terapkanTeks(); $('memuat').textContent = t('gagal-muat'); }); $('memuat').textContent = t('gagal-muat'); return; }
  S.data = S.isi[BIDANG_AWAL];
  $('bidang').append(...Object.entries(BIDANG).map(([k, b]) => el('option', { value: k }, b.nama)));
  gambarBidang();
  S.hasil = S.isi[S.bidang].analisis;
  isiBab();
  $('memuat').hidden = true;
  $('isi').hidden = false;
  $('tanya').addEventListener('input', susunHasil);
  $('bab').addEventListener('change', susunHasil);
  $('bidang').addEventListener('change', (e) => gantiBidang(e.target.value).then(() => $('bidang').focus()));
  $('hapus').addEventListener('click', () => { $('tanya').value = ''; susunHasil(); $('tanya').focus(); });
  $('formulir').addEventListener('submit', (e) => e.preventDefault());
  $('lagi').addEventListener('click', () => { const n = S.tampil; S.tampil += LANGKAH; gambarHasil(); $('hasil').children[n]?.firstChild.focus(); });
  $('simpan').addEventListener('click', simpanBerkas);
  $('nama-proyek').addEventListener('change', (e) => { S.proyek.nama = e.target.value.trim(); kabar(catat()); });
  $('buka').addEventListener('change', bukaBerkas);
  window.addEventListener('hashchange', pindah);
  document.addEventListener('bahasa:ganti', () => { terapkanTeks(); gambarBidang(); gambarProyek(); pindah(); });
  bilaBerubah(() => { Object.assign(S, bacaSimpanan()); rab.lupakan(); cocok.lupakan(); gambarProyek(); pindah(); });
  gambarProyek();
  pindah();
}
mulai();
