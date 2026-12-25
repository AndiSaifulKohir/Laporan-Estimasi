/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Baris RAB seperti di lembar kerja: memilih, menyisipkan, menyalin, memindahkan, dan mengubah banyak baris sekaligus.
import { bacaAngka } from '../inti/angka.js';
import { bacaPapan, buatPapan } from '../inti/papan.js';
import { celahPilihan, gandakan, luaskan, pindahKeJudul, pindahPilihan, sisipkan, statusJudul } from '../inti/pindah.js';
import { bacaTempelanRab, idBaru, itemBaru, judulBaru, pecahTempelan, satuanSama } from '../inti/rab.js';
import { $, el, samakan } from './elemen.js';
import { siapkanSeret } from './seret.js';
import { jumlah, t } from './teks.js';

const JENIS_PAPAN = 'application/x-laporan-estimasi', BARIS = '.pegangan, .centang-baris';
const teksSaja = (s) => s.replace(/\r\n?/g, '\n').replace(/\n$/, '');

/** Tanya dulu; @returns Promise<boolean> */
function pastikan(judul, isi, tombol) {
  const d = $('dialog-pastikan');
  return new Promise((selesai) => {
    d.replaceChildren(el('h2', { id: 'judul-pastikan' }, judul), ...isi.map((x) => el('p', {}, x)), el('div', { class: 'deret-tombol' },
      el('button', { type: 'button', class: 'tombol utama', onclick: () => { d.close(); selesai(true); } }, tombol), el('button', { type: 'button', class: 'tombol', onclick: () => d.close() }, t('jangan'))));
    d.addEventListener('close', () => selesai(false), { once: true }); // termasuk Escape; tidak berpengaruh bila sudah dijawab
    d.showModal();
  });
}

/**
 * @param A { S, lembar, ubah, pesan, penuh(n): true bila baris sebanyak n tidak muat lagi, aktif(id?): baca atau ganti baris aktif, fokus, alat, tingkat(n), judul(): judul bernomor }
 */
export function siapkanBaris(A) {
  const { S, lembar, ubah, pesan } = A, bilah = $('bilah-pilih'), menu = $('menu-baris');
  let pilih = new Set(), potong = new Set(), jangkar = null, papan = null, asal = String(Math.random()), pemicu = null;
  const rab = () => S.proyek.rab, letak = (id) => rab().findIndex((b) => b.id === id), blok = (id) => luaskan(rab(), new Set([id]));
  const tr = (id) => lembar.querySelector(`tr[data-baris="${id}"]`), terpilih = () => rab().filter((b) => pilih.has(b.id));
  /** Baris yang terkena tindakan pada baris `id`: seluruh pilihan bila baris itu ikut terpilih. */
  const sasaran = (id) => (pilih.has(id) ? pilih : new Set(letak(id) < 0 ? [] : [id]));
  const sasaranAlat = () => (pilih.size ? pilih : sasaran(A.aktif()));
  function kePegangan(id) {
    const e = lembar.querySelector(`.pegangan[data-id="${id}"]`);
    e?.focus({ preventScroll: true });
    tr(id)?.scrollIntoView({ block: 'nearest' });
  }

  /* Pilihan */
  function tandai() {
    const ada = new Set(rab().map((b) => b.id));
    pilih = new Set([...pilih].filter((id) => ada.has(id)));
    potong = new Set([...potong].filter((id) => ada.has(id)));
    const judul = statusJudul(rab(), pilih);
    lembar.classList.toggle('ada-pilihan', pilih.size > 0);
    for (const e of lembar.querySelectorAll('tr[data-baris]')) {
      const id = Number(e.dataset.baris), ya = pilih.has(id), kotak = e.querySelector('.centang-baris'), sebagian = judul.get(id) === 'sebagian';
      e.classList.toggle('dipilih', ya);
      e.classList.toggle('dipotong', potong.has(id));
      kotak.checked = ya && !sebagian;
      kotak.indeterminate = sebagian;
    }
    const semua = lembar.querySelector('.centang-semua');
    if (semua) { semua.checked = pilih.size > 0 && pilih.size === ada.size; semua.indeterminate = pilih.size > 0 && pilih.size < ada.size; }
    gambarBilah();
    A.alat();
  }
  function pilihBaris(id, { geser = false, tambah = false } = {}) {
    if (geser && letak(jangkar) >= 0) {
      const [a, b] = [letak(jangkar), letak(id)].sort((x, y) => x - y), rentang = rab().slice(a, b + 1).map((x) => x.id);
      pilih = new Set(tambah ? [...pilih, ...rentang] : rentang);
    } else {
      const isi = blok(id), lepas = tambah && pilih.has(id);
      pilih = tambah ? new Set(lepas ? [...pilih].filter((x) => !isi.has(x)) : [...pilih, ...isi]) : isi;
      jangkar = id;
    }
    A.aktif(id);
    tandai();
  }
  const kosongkan = () => { pilih = new Set(); jangkar = null; tandai(); };

  function gambarBilah() {
    const n = pilih.size, nilai = (id) => $(id)?.value ?? '';
    bilah.hidden = n === 0;
    if (!n) { samakan(bilah, el('div')); return; }
    const isi = luaskan(rab(), pilih), tujuan = A.judul().filter((b) => !isi.has(b.id)), item = terpilih().filter((b) => b.jenis === 'item'), kini = Number(nilai('massal-judul'));
    const tombol = (aksi, tulisan, mati = false, kelas = '') => el('button', { type: 'button', class: `tombol ${kelas}`.trim(), 'data-massal': aksi, disabled: mati }, tulisan);
    samakan(bilah, el('div', {},
      el('strong', { role: 'status' }, t('terpilih', { n: jumlah(n) })),
      el('span', { class: 'pasangan' }, el('select', { id: 'massal-judul', 'aria-label': t('pindah-ke'), disabled: !tujuan.length }, el('option', { value: '', selected: !kini }, t('pindah-ke')), tujuan.map((b) => el('option', { value: b.id, selected: b.id === kini }, `${'\u2003'.repeat(b.tingkat)}${b.no}. ${b.uraian || t('tanpa-uraian')}`))), tombol('judul', t('pindahkan'), !tujuan.length)),
      el('span', { class: 'pasangan' }, el('input', { id: 'massal-satuan', type: 'text', maxlength: 40, autocomplete: 'off', 'aria-label': t('satuan-massal'), placeholder: t('satuan'), value: nilai('massal-satuan'), disabled: !item.length }), tombol('satuan', t('isi'), !item.length)),
      el('span', { class: 'pasangan' }, el('input', { id: 'massal-volume', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'aria-label': t('volume-massal'), placeholder: t('volume'), value: nilai('massal-volume'), disabled: !item.length }), tombol('volume', t('isi'), !item.length)),
      tombol('gandakan', t('gandakan')), tombol('salin', t('salin')), tombol('lepas', t('lepas-ahsp'), !item.some((b) => b.ahsp)), tombol('hapus', t('hapusnya'), false, 'bahaya'),
      el('button', { type: 'button', class: 'silang', 'data-massal': 'batal', 'aria-label': t('batal-pilih'), title: t('batal-pilih') }, '×')));
  }

  /* Tindakan */
  function selesai(id) { jangkar = id; kePegangan(id); }
  async function hapus(s = sasaranAlat()) {
    const kena = rab().filter((b) => s.has(b.id)), n = kena.length;
    if (!n) return;
    const acu = rab().filter((x) => !s.has(x.id) && x.hitung?.some((h) => s.has(h.dari))).length;
    const tinggal = [...luaskan(rab(), s)].length - n;
    if (n > 1 && !await pastikan(t('hapus-tanya', { n: jumlah(n) }), [acu && t('hapus-acu', { n: jumlah(acu) }), tinggal && t('hapus-tinggal', { n: jumlah(tinggal) }), t('hapus-bisa-batal')].filter(Boolean), t('hapus-n', { n: jumlah(n) }))) return;
    const i = letak(kena[0].id);
    ubah(() => { S.proyek.rab = rab().filter((b) => !s.has(b.id)); A.aktif((rab()[i] || rab()[i - 1])?.id ?? null); },
      n > 1 ? t('baris-dihapus-n', { n: jumlah(n) }) : t(acu ? 'baris-dihapus-diacu' : 'baris-dihapus', { nama: kena[0].uraian || t('tanpa-uraian') }), true);
    kePegangan(A.aktif());
  }
  function sisip(jenis, arah) {
    if (A.penuh(1)) return;
    const id = idBaru(rab()), i = letak(A.aktif()), di = i < 0 ? rab().length : i + (arah > 0 ? 1 : 0);
    const tingkat = (arah < 0 && rab()[i]?.jenis === 'judul' ? rab()[i] : rab().slice(0, di).findLast((b) => b.jenis === 'judul'))?.tingkat ?? 0;
    ubah(() => { rab().splice(di, 0, jenis === 'judul' ? judulBaru(id, '', tingkat) : itemBaru(id)); A.aktif(id); });
    A.fokus(id);
  }
  function gandakanBaris(s = sasaranAlat()) {
    const n = luaskan(rab(), s).size;
    if (!n || A.penuh(n)) return;
    const r = gandakan(rab(), s, idBaru(rab())), awal = r.rab.find((b) => r.id.has(b.id)).id;
    ubah(() => { S.proyek.rab = r.rab; pilih = r.id; A.aktif(awal); }, t('digandakan', { n: jumlah(n) }), true);
    selesai(awal);
  }
  function pakaiUrutan(baru, s, berita) {
    if (!baru) return false;
    const n = luaskan(rab(), s).size, nama = rab().find((b) => s.has(b.id)).uraian || t('tanpa-uraian');
    ubah(() => { S.proyek.rab = baru; }, berita && (n > 1 && s.size > 1 ? t('baris-dipindah-n', { n: jumlah(n) }) : t('baris-dipindah', { nama })), Boolean(berita));
    return true;
  }
  /** Satu langkah ke celah sah berikutnya. */
  function pindahkan(n, s = sasaranAlat()) {
    if (!s.size) return;
    const isi = luaskan(rab(), s), urut = rab().map((b, i) => (isi.has(b.id) ? i : -1)).filter((i) => i >= 0), celah = celahPilihan(rab(), s);
    const ke = n < 0 ? celah.findLast((k) => k < urut[0]) : celah.find((k) => k > urut.at(-1) + 1);
    if (ke !== undefined) pakaiUrutan(pindahPilihan(rab(), s, ke), s, '');
    tr(A.aktif())?.scrollIntoView({ block: 'nearest' });
  }
  function keJudul() {
    const j = Number($('massal-judul').value), ke = A.judul().find((b) => b.id === j);
    if (!ke) { pesan(t('pilih-tujuan'), true); $('massal-judul').focus(); return; }
    const r = pindahKeJudul(rab(), pilih, j);
    if (typeof r === 'string') { pesan(t(r), true); return; }
    if (!r) return;
    ubah(() => { S.proyek.rab = r; }, t('dipindah-ke', { n: jumlah(luaskan(r, pilih).size), nama: ke.uraian || t('tanpa-uraian') }), true);
    tr(terpilih()[0].id)?.scrollIntoView({ block: 'center' });
  }
  const itemTerpilih = () => terpilih().filter((b) => b.jenis === 'item');
  async function isiSatuan() {
    const satuan = $('massal-satuan').value.replace(/\s+/g, ' ').trim(), item = itemTerpilih();
    if (!satuan) { $('massal-satuan').focus(); return; }
    const beda = item.filter((b) => b.ahsp && !satuanSama(S.proyek.ahsp[b.ahsp].satuan, satuan)).length;
    if (beda && !await pastikan(t('satuan-beda-judul'), [t('satuan-beda', { n: jumlah(beda), s: satuan })], t('satuan-tetap'))) return;
    const id = new Set(item.map((b) => b.id));
    ubah(() => { for (const b of rab()) if (id.has(b.id)) b.satuan = satuan; }, t('satuan-terisi', { n: jumlah(item.length), s: satuan }), true);
  }
  function isiVolume() {
    const isi = $('massal-volume').value, n = bacaAngka(isi), item = itemTerpilih(), bisa = new Set(item.filter((b) => !b.hitung.length).map((b) => b.id)), lewat = item.length - bisa.size;
    if (n === null) { if (isi.trim()) pesan(t('angka-salah', { isi }), true); $('massal-volume').focus(); return; }
    const berita = [t('volume-terisi', { n: jumlah(bisa.size) }), lewat && t('volume-lewat', { n: jumlah(lewat) })].filter(Boolean).join(' ');
    if (bisa.size) ubah(() => { for (const b of rab()) if (bisa.has(b.id)) b.volume = n; }, berita, true); else pesan(berita, true);
  }
  function lepasAhsp() {
    const id = new Set(itemTerpilih().filter((b) => b.ahsp).map((b) => b.id));
    ubah(() => { for (const b of rab()) if (id.has(b.id)) { b.ahsp = null; delete b.otomatis; } }, t('ahsp-lepas-n', { n: jumlah(id.size) }), true);
  }

  /* Papan klip */
  function kePapan(e, s, memotong) {
    papan = buatPapan(S.proyek, s, asal);
    e.clipboardData.setData('text/plain', papan.teks);
    e.clipboardData.setData(JENIS_PAPAN, papan.isi);
    e.preventDefault();
    potong = memotong ? luaskan(rab(), s) : new Set();
    tandai();
    pesan(t(memotong ? 'dipotong' : 'disalin', { n: jumlah(s.size) }));
  }
  function saatSalin(e) {
    if ($('hal-rab').hidden || document.querySelector('dialog[open]')) return;
    const x = e.target, teks = x.matches?.('input:not([type="checkbox"]), textarea');
    if (teks ? !lembar.contains(x) || x.selectionStart !== x.selectionEnd : !pemicu && !x.matches?.(BARIS) && String(getSelection())) return; // menyalin tulisan biasa
    const s = pilih.size ? pilih : x.matches?.(BARIS) || pemicu ? sasaran(A.aktif()) : new Set();
    if (s.size) kePapan(e, s, e.type === 'cut');
  }
  function tempelBaris(isi, teks) {
    const s = sasaran(A.aktif()), k = s.size ? rab().findLastIndex((b) => s.has(b.id)) + 1 : rab().length;
    let baru, berita, n;
    if (isi && potong.size && isi === papan?.isi) {
      const pindah = rab().filter((b) => potong.has(b.id));
      n = pindah.length;
      baru = sisipkan(rab().filter((b) => !potong.has(b.id)), pindah, rab().slice(0, k).filter((b) => !potong.has(b.id)).length);
      berita = t('baris-dipindah-n', { n: jumlah(n) });
      pilih = new Set(potong);
    } else {
      let r = null;
      if (isi) try { r = bacaPapan(isi, S.proyek, asal, idBaru(rab())); } catch { /* bukan isi yang utuh: pakai teksnya */ }
      if (r) berita = t('ditempel', { n: jumlah(r.baris.length) });
      else {
        const x = bacaTempelanRab(pecahTempelan(teks).concat(teks.trim() ? [] : [['']])), mulai = idBaru(rab());
        r = { baris: x.baris.map((b, i) => ({ ...b, id: mulai + i })), ahsp: {} };
        berita = `${t(x.dilewati ? 'tertempel-lewat' : 'tertempel', { n: jumlah(x.baris.length), l: x.dilewati, f: t(`format-${x.format}`) })} ${t('tertempel-tanpa')}`;
      }
      n = r.baris.length;
      if (!n) { pesan(t('tempel-kosong'), true); return; }
      if (A.penuh(n)) return;
      Object.assign(S.proyek.ahsp, r.ahsp);
      baru = sisipkan(rab(), r.baris, k);
      pilih = new Set(r.baris.map((b) => b.id));
    }
    potong = new Set();
    const awal = baru.find((b) => pilih.has(b.id)).id;
    ubah(() => { S.proyek.rab = baru; A.aktif(awal); }, berita, true);
    selesai(awal);
  }
  function saatTempel(e) {
    if ($('hal-rab').hidden || document.querySelector('dialog[open]')) return;
    const x = e.target, isian = x.matches?.('input:not([type="checkbox"]), textarea'), teks = e.clipboardData?.getData('text/plain') ?? '';
    if (isian && !lembar.contains(x)) return;
    const isi = e.clipboardData?.getData(JENIS_PAPAN) || (papan && teksSaja(teks) === papan.teks ? papan.isi : '');
    if (!isi && (isian || x.nodeName === 'SELECT' || !teks.trim())) return; // isi satu sel, ditangani lembarnya
    e.preventDefault();
    e.stopPropagation();
    tempelBaris(isi, teks);
  }
  async function tempelMenu() {
    let teks;
    try { teks = await navigator.clipboard.readText(); } catch { pesan(t('tempel-ctrl-v'), true); return; }
    if (teks.trim()) tempelBaris(papan && teksSaja(teks) === papan.teks ? papan.isi : '', teks); else pesan(t('tempel-kosong'), true);
  }
  function perintahSalin(perintah) {
    pemicu = perintah; // peristiwanya datang tanpa fokus di baris
    if (!document.execCommand(perintah)) pesan(t('salin-ctrl-c'), true);
    pemicu = null;
  }

  /* Menu baris */
  const MENU = [
    ['atas-item', 'sisip-item-atas', 'Alt+Shift+↑'], ['bawah-item', 'sisip-item-bawah', 'Alt+Shift+↓'], ['atas-judul', 'sisip-judul-atas'], ['bawah-judul', 'sisip-judul-bawah'], null,
    ['cut', 'potong', 'Ctrl+X'], ['copy', 'salin', 'Ctrl+C'], ['tempel', 'tempel-bawah', 'Ctrl+V'], ['gandakan', 'gandakan', 'Ctrl+D'], null,
    ['naik', 'ke-atas', 'Alt+↑'], ['turun', 'ke-bawah', 'Alt+↓'], ['kanan', 'turun-tingkat', 'Alt+Shift+→'], ['kiri', 'naik-tingkat', 'Alt+Shift+←'], null,
    ['hapus', 'hapus-baris', 'Delete'],
  ];
  const JALAN = {
    'atas-item': () => sisip('item', -1), 'bawah-item': () => sisip('item', 1), 'atas-judul': () => sisip('judul', -1), 'bawah-judul': () => sisip('judul', 1),
    cut: () => perintahSalin('cut'), copy: () => perintahSalin('copy'), tempel: tempelMenu, gandakan: () => gandakanBaris(), naik: () => pindahkan(-1), turun: () => pindahkan(1), kanan: () => A.tingkat(1), kiri: () => A.tingkat(-1), hapus: () => hapus(),
  };
  function tutupMenu(kembali = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    $('rab-baris').setAttribute('aria-expanded', 'false');
    if (kembali) kePegangan(A.aktif());
  }
  function bukaMenu(x, y) {
    const n = sasaranAlat().size;
    menu.replaceChildren(...MENU.map((m) => (m ? el('button', { type: 'button', role: 'menuitem', tabindex: -1, 'data-menu': m[0], class: m[0] === 'hapus' ? 'bahaya' : null }, el('span', {}, m[0] === 'hapus' && n > 1 ? t('hapus-n', { n: jumlah(n) }) : t(m[1])), m[2] && el('kbd', {}, m[2])) : el('hr', { role: 'separator' }))));
    menu.hidden = false;
    const r = menu.getBoundingClientRect();
    menu.style.setProperty('left', `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`);
    menu.style.setProperty('top', `${Math.max(8, Math.min(y, innerHeight - r.height - 8))}px`);
    menu.querySelector('button').focus({ preventScroll: true });
  }
  lembar.addEventListener('contextmenu', (e) => {
    const baris = e.target.closest('tr[data-baris]');
    if (!baris || e.shiftKey || (e.pointerType === 'touch' && !e.target.closest('.l-no'))) return;
    e.preventDefault();
    document.activeElement?.blur?.(); // simpan yang sedang diketik
    const id = Number(baris.dataset.baris);
    if (!pilih.has(id)) pilihBaris(id); else A.aktif(id);
    tandai();
    const r = baris.getBoundingClientRect();
    bukaMenu(e.clientX || r.left + 40, e.clientY || r.bottom);
  });
  $('rab-baris').addEventListener('click', (e) => {
    if (!menu.hidden) { tutupMenu(); return; }
    const r = e.currentTarget.getBoundingClientRect();
    bukaMenu(r.left, r.bottom + 4);
    e.currentTarget.setAttribute('aria-expanded', 'true');
  });
  menu.addEventListener('click', (e) => {
    const k = e.target.closest('[data-menu]')?.dataset.menu;
    if (!k) return;
    tutupMenu(true);
    JALAN[k]();
  });
  menu.addEventListener('keydown', (e) => {
    const semua = [...menu.querySelectorAll('button')], i = semua.indexOf(document.activeElement);
    const ke = { ArrowDown: (i + 1) % semua.length, ArrowUp: (i + semua.length - 1) % semua.length, Home: 0, End: semua.length - 1 }[e.key];
    if (ke !== undefined) { e.preventDefault(); semua[ke].focus(); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); tutupMenu(true); }
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.contains(e.target) && !$('rab-baris').contains(e.target)) tutupMenu(); });
  lembar.addEventListener('scroll', () => tutupMenu());
  for (const k of ['resize', 'blur', 'hashchange']) addEventListener(k, () => tutupMenu());

  /* Kejadian di lembar */
  lembar.addEventListener('click', (e) => {
    if (e.target.matches('.centang-semua')) { pilih = new Set(e.target.checked ? rab().map((b) => b.id) : []); tandai(); return; }
    const x = e.target.closest(BARIS);
    if (!x) return;
    x.focus({ preventScroll: true });
    pilihBaris(Number(x.dataset.id), { geser: e.shiftKey, tambah: x.matches('.centang-baris') || e.ctrlKey || e.metaKey });
  });
  /** Papan ketik untuk baris; @returns true bila sudah ditangani */
  function tekan(e) {
    const x = e.target, id = Number(x.dataset.id), ctrl = e.ctrlKey || e.metaKey, k = e.key;
    if (!id) return false;
    const jalan = (fn) => { e.preventDefault(); fn(); return true; };
    if (ctrl && !e.altKey && !e.shiftKey && k.toLowerCase() === 'd') return jalan(() => { x.blur(); gandakanBaris(sasaran(id)); });
    if (e.altKey && e.shiftKey && !ctrl && /^Arrow(Up|Down)$/.test(k)) return jalan(() => { x.blur(); A.aktif(id); sisip('item', k === 'ArrowUp' ? -1 : 1); });
    if (!x.matches(BARIS)) return false;
    if (/^Arrow(Up|Down)$/.test(k) && !ctrl && !e.altKey) {
      const ke = rab()[letak(id) + (k === 'ArrowUp' ? -1 : 1)];
      return jalan(() => { if (!ke) return; if (e.shiftKey && !pilih.has(id)) jangkar = id; pilihBaris(ke.id, { geser: e.shiftKey }); kePegangan(ke.id); });
    }
    if (k === 'Delete' || k === 'Backspace') return jalan(() => hapus(sasaran(id)));
    if (k === 'F2' || (k === 'Enter' && x.matches('.pegangan'))) return jalan(() => A.fokus(id));
    if (k === 'Escape') return jalan(() => { if (potong.size) { potong = new Set(); tandai(); pesan(); } else kosongkan(); });
    if (ctrl && !e.altKey && !e.shiftKey && k.toLowerCase() === 'a') return jalan(() => { pilih = new Set(rab().map((b) => b.id)); tandai(); });
    return false;
  }
  for (const k of ['copy', 'cut']) document.addEventListener(k, saatSalin);
  document.addEventListener('paste', saatTempel, true);

  const MASSAL = { judul: keJudul, satuan: isiSatuan, volume: isiVolume, gandakan: () => gandakanBaris(pilih), salin: () => perintahSalin('copy'), lepas: lepasAhsp, hapus: () => hapus(pilih), batal: kosongkan };
  bilah.addEventListener('click', (e) => { const k = e.target.closest('[data-massal]')?.dataset.massal; if (k) MASSAL[k](); });
  bilah.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); MASSAL[e.target.id.replace('massal-', '')](); } else if (e.key === 'Escape') kosongkan(); });

  siapkanSeret(lembar, rab, sasaran, (id, ke) => {
    const s = new Set(sasaran(id));
    A.aktif(id);
    if (pakaiUrutan(pindahPilihan(rab(), s, ke), s, true)) kePegangan(id);
  });

  return {
    tandai, tekan, hapus, pindahkan, sasaran,
    ada: () => pilih.size > 0,
    kePegangan,
    lupakan() { pilih = new Set(); potong = new Set(); jangkar = null; asal = String(Math.random()); },
  };
}
