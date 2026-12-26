/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Layar Harga dasar: semua harga yang diperlukan item RAB, masing-masing satu kali. Cara mengisinya sama dengan rincian harga di RAB.
import { bacaBerkas } from '../inti/proyek.js';
import { ambilHarga, bacaTempelanHarga, hargaPerlu, pecahTempelan } from '../inti/rab.js';
import { $, el, samakan } from './elemen.js';
import { bukaGanti, bukaHapus } from './ganti.js';
import { jumlah, t } from './teks.js';
import { asalHarga, asalKetikan, gantiZona, hargaBersumber, hargaBertanda, hargaDiketik, hargaPasti, hargaUsulan, muatWilayah, selAsal, selHarga, susunBilah } from './wilayah.js';

/** @param rab layar RAB; semua perubahan harga lewat rab.ubahHarga supaya urungkannya satu riwayat */
export function isianSumber(S, catat, kabar, rab, selesai, buka = false) {
  const isian = (k, tipe, label, tambahan = {}) => el('label', {}, t(label), el('input', { id: `s-${k}`, type: tipe, value: S.proyek[k], maxlength: tipe === 'text' ? 100 : null, ...tambahan, onchange: (e) => {
    S.proyek[k] = e.target.value;
    const harga = k === 'sumber' ? hargaBersumber(S.proyek) : S.proyek.harga;
    if (JSON.stringify(harga) === JSON.stringify(S.proyek.harga)) { kabar(catat()); return; }
    kabar(rab.ubahHarga(harga));
    setTimeout(selesai); // sesudah fokus pindah
  } }));
  return el('details', { class: 'sumber', open: buka }, el('summary', {}, t('isi-sumber'), el('span', { class: Object.values(S.proyek.harga).some((d) => !d.sumber) ? 'perlu' : null }, `: ${asalHarga(S.proyek)}`)),
    el('div', {}, isian('sumber', 'text', 'nama-sumber', { placeholder: t('nama-sumber-contoh') }), isian('tanggal', 'date', 'tanggal'), isian('wilayah', 'text', 'wilayah')),
    el('p', {}, t('isi-sumber-ket')));
}

export function siapkanHarga(S, catat, kabar, rab) {
  const isi = $('isi-harga'), terbuka = () => !$('hal-harga').hidden;
  let perlu = [], lain = [];
  const cariHarga = (kunci) => [...perlu, ...lain].find((h) => h.kunci === kunci);

  /** Terapkan perubahan sekaligus; tombol Batalkan mengembalikan harga sebelumnya. */
  function terapkan(harga, berita = '') {
    if (harga === S.proyek.harga) return;
    const galat = rab.ubahHarga(harga);
    gambar();
    kabar(galat || berita, ...(berita ? [tombolBatal()] : []));
  }
  const tombolBatal = () => el('button', { type: 'button', class: 'tombol', onclick: () => { rab.urungkan(); gambar(); kabar(t('diurungkan')); } }, t('batal'));
  function gantiPpn(ya) { const berita = rab.ubahPpnDaftar(ya); gambar(); kabar(berita, tombolBatal()); }
  const isian = () => [...isi.querySelectorAll('input')];
  function fokusKosong(dari = null) {
    const semua = isian(), i = semua.indexOf(dari), tujuan = [...semua.slice(i + 1), ...semua.slice(0, i + 1)].find((x) => !x.value);
    tujuan?.focus({ preventScroll: true });
    tujuan?.closest('tr').scrollIntoView({ block: 'center' });
  }

  const baris = (h) => el('tr', {}, el('td', { class: 'h-uraian' }, h.nama), el('td', { class: 'tengah' }, h.satuan), selHarga(h), selAsal(h, S.proyek), el('td', { class: 'tengah' }, h.dipakai ? jumlah(h.dipakai) : '–'),
    el('td', { class: 'tengah' }, h.data && el('button', { type: 'button', class: 'silang', 'data-aksi': 'hapus-harga', 'data-kunci': h.kunci, 'aria-label': t('hapus-harga', { nama: h.nama }) }, '×')));

  function gambar() {
    if (!terbuka()) return;
    perlu = hargaPerlu(S.proyek);
    const ada = new Set(perlu.map((h) => h.kunci));
    lain = Object.entries(S.proyek.harga).filter(([k]) => !ada.has(k)).map(([kunci, d]) => ({ kunci, nama: d.nama, satuan: d.satuan, data: d, dipakai: 0 })).sort((p, q) => p.nama.localeCompare(q.nama, 'id'));
    $('harga-ganti').hidden = !perlu.some((h) => h.data);
    $('harga-hapus').hidden = !Object.keys(S.proyek.harga).length;
    $('harga-kosong').hidden = perlu.length > 0;
    $('cara-harga').hidden = !perlu.length;
    $('tabel-harga').hidden = !perlu.length && !lain.length;
    const buka = $('harga-sumber').querySelector('details')?.open;
    samakan($('harga-sumber'), el('div', {}, $('tabel-harga').hidden ? '' : isianSumber(S, catat, kabar, rab, gambar, buka)));
    samakan($('harga-bilah'), susunBilah(S.proyek, 'harga', perlu));
    const kelompok = (nama, x) => (x.length ? [el('tr', { class: 'bagian' }, el('th', { colspan: 6, scope: 'rowgroup' }, nama)), ...x.map(baris)] : []);
    samakan(isi, el('tbody', {}, ...['T', 'B', 'P'].flatMap((g) => kelompok(t(g), perlu.filter((h) => h.bagian === g))), ...kelompok(t('tak-dipakai'), lain)));
    if (perlu.some((h) => !h.data)) muatWilayah(gambar);
  }

  $('hal-harga').addEventListener('click', (e) => {
    const s = e.target.closest('button[data-aksi]');
    if (!s) return;
    const { aksi, kunci } = s.dataset, h = cariHarga(kunci);
    if (aksi === 'harga-pasti') { const r = hargaPasti(S.proyek); terapkan(r.harga, t('wilayah-dipakai', { n: jumlah(r.n), s: r.sumber })); }
    else if (aksi === 'samakan-ppn') gantiPpn();
    else if (aksi === 'harga-lengkapi') fokusKosong();
    else if (aksi === 'pakai-usulan') { const kotak = s.closest('tr').querySelector('input'); terapkan(hargaUsulan(S.proyek, h, 0)); fokusKosong(kotak); }
    else if (aksi === 'hapus-harga') terapkan(hargaDiketik(S.proyek, h, ''), t('terhapus', { nama: h.nama }));
  });
  $('hal-harga').addEventListener('change', (e) => {
    const { aksi, kunci, k } = e.target.dataset, h = cariHarga(kunci);
    if (aksi === 'ppn') terapkan(hargaBertanda(S.proyek, [kunci], e.target.checked));
    else if (aksi === 'daftar-ppn') gantiPpn(e.target.checked);
    else if (aksi === 'zona') { gantiZona(Number(e.target.value)); gambar(); }
    else if (aksi === 'jam') { const { value } = e.target, berita = rab.ubahJam(value); gambar(); kabar(berita ?? t('jam-salah', { isi: value })); }
    else if (aksi === 'pilih-usulan' && e.target.value) terapkan(hargaUsulan(S.proyek, h, Number(e.target.value)));
    else if (k === 'dasar') {
      const harga = hargaDiketik(S.proyek, h, e.target.value);
      if (harga === null) { const { value } = e.target; gambar(); kabar(t('angka-salah', { isi: value })); return; }
      if (harga === S.proyek.harga) { gambar(); return; }
      terapkan(harga);
    }
  });
  isi.addEventListener('keydown', (e) => {
    if (e.target.dataset.k !== 'dasar') return;
    if (e.key === 'Escape') { e.target.value = e.target.dataset.asal; e.target.select(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.target.value === e.target.dataset.asal) { e.preventDefault(); if (rab.bisaUrung()) { rab.urungkan(); gambar(); kabar(t('diurungkan')); } return; }
    if (!['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const semua = isian(), tujuan = semua[semua.indexOf(e.target) + (e.key === 'ArrowUp' || e.shiftKey ? -1 : 1)];
    if (tujuan) { tujuan.focus(); tujuan.select(); } else e.target.blur();
  });
  // Tempel langsung di sel: satu kolom mengisi ke bawah, tabel dicocokkan dengan nama dan satuannya.
  isi.addEventListener('paste', (e) => {
    const teks = e.clipboardData?.getData('text/plain') ?? '';
    if (e.target.dataset.k !== 'dasar' || !/[\t\n]/.test(teks.replace(/\r?\n$/, ''))) return;
    e.preventDefault();
    const sel = pecahTempelan(teks);
    if (sel.some((b) => b.length > 1)) { const r = tempelTabel(sel); if (r.pesan) kabar(r.pesan); return; }
    const semua = isian(), awal = semua.indexOf(e.target);
    let proyek = S.proyek, n = 0;
    sel.slice(0, semua.length - awal).forEach(([nilai = ''], i) => {
      const harga = nilai.trim() ? hargaDiketik(proyek, cariHarga(semua[awal + i].dataset.kunci), nilai) : null;
      if (harga) { proyek = { ...proyek, harga }; n += 1; }
    });
    if (n) terapkan(proyek.harga, t('harga-kebawah', { n: jumlah(n), l: jumlah(sel.length - n) })); else kabar(t('tempel-kosong'));
  });

  /** @returns { pesan } bila tidak ada satu pun yang terisi */
  function tempelTabel(sel, ppn = false) {
    const r = bacaTempelanHarga(sel, S.proyek, asalKetikan(S.proyek), ppn), n = Object.keys(r.harga).length;
    const sisa = r.tidakCocok.length ? t('harga-tak-cocok', { n: jumlah(r.tidakCocok.length), contoh: r.tidakCocok.slice(0, 5).join(', ') }) : '';
    if (!n) return { pesan: sisa || t('tempel-kosong') };
    terapkan({ ...S.proyek.harga, ...r.harga }, `${t('harga-tertempel', { n: jumlah(n), f: t(`format-${r.format}`) })} ${sisa}`);
    return {};
  }
  $('harga-berkas').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let asal;
    try { asal = bacaBerkas(JSON.parse(await f.text())).proyek; } catch (g) { kabar(t(['versi-baru', 'berkas-rusak'].includes(g.message) ? g.message : 'bukan-proyek')); return; }
    const { harga, sisa } = ambilHarga(S.proyek, asal);
    terapkan({ ...S.proyek.harga, ...harga }, t('harga-terambil', { n: jumlah(Object.keys(harga).length), nama: asal.nama || t('proyek-tanpa-nama'), l: jumlah(sisa) }));
  });
  $('harga-ganti').addEventListener('click', () => bukaGanti(S, terapkan));
  $('harga-hapus').addEventListener('click', () => bukaHapus(S, terapkan));
  $('harga-tempel').addEventListener('click', () => {
    const d = $('dialog-tempel'), kotak = el('textarea', { rows: 8, 'aria-label': t('tempel-judul'), spellcheck: 'false' }), pesan = el('p', { class: 'perlu', role: 'status' }), centang = el('input', { type: 'checkbox' });
    d.replaceChildren(el('h2', { id: 'judul-tempel' }, t('tempel-judul')), el('p', {}, t('tempel-ket')), kotak, el('label', { class: 'centang' }, centang, ` ${t('tempel-ppn')}`), pesan, el('div', { class: 'deret-tombol' },
      el('button', { type: 'button', class: 'tombol utama', onclick: () => { const r = tempelTabel(pecahTempelan(kotak.value), centang.checked); if (r.pesan) pesan.textContent = r.pesan; else d.close(); } }, t('tempel-isi')),
      el('button', { type: 'button', class: 'tombol', onclick: () => d.close() }, t('tutupnya'))));
    d.showModal();
    kotak.focus();
  });
  return { gambar };
}
