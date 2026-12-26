/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Antrean pertanyaan: item yang belum pasti ditanyakan satu per satu. Jawaban hanya menyaring analisis; pengguna yang memutuskan.
import { satuanSama } from '../inti/rab.js';
import { bisaDijawab, keluarga, tanya, tulisNilai } from '../inti/tanya.js';
import { $, el } from './elemen.js';
import { jumlah, t } from './teks.js';

const NAMA_MAKS = 12, LETAK_MAKS = 2;
/** Judul tempat item ini berada; kelompok yang tersebar menyebut dua yang pertama dan jumlah sisanya. */
export const tulisLetak = (k) => [k.letak.slice(0, LETAK_MAKS).join('; '), k.letak.length > LETAK_MAKS && t('letak-lain', { n: jumlah(k.letak.length - LETAK_MAKS) })].filter(Boolean).join(' ');

/**
 * @param alat { padanan(), usulan(k), rab, selesaikan(aksi) } dari layar pencocokan
 * @returns { gambar(kelompok), fokus(), dahulukan(id), lupakan() }
 */
export function siapkanTanya(alat) {
  const keluargaItem = new Map(), jawab = new Map(), lain = new Set(); // per item: calon analisisnya, jawaban, dan yang minta usulan lain
  let lewat = [], dulu = null, isi = [];
  const kunci = (k) => k.kunci, wadah = $('cocok-tanya');
  const kel = (k) => { if (!keluargaItem.has(kunci(k))) keluargaItem.set(kunci(k), keluarga(alat.padanan(), k, k.judul, k.unsur)); return keluargaItem.get(kunci(k)); };
  const jwb = (k) => jawab.get(kunci(k)) ?? {};
  const tanda = (k) => { const f = kel(k); return f.umum ?? f.calon.map((a) => a.kode).join(); };

  function jawabkan(k, ciri, nilai, serupa) {
    const pasangan = [];
    for (const x of [k, ...serupa]) {
      const j = { ...jwb(x), [ciri]: nilai }, r = tanya(alat.padanan(), kel(x), j);
      jawab.set(kunci(x), j);
      if (r.selesai) pasangan.push({ id: x.id, a: r.selesai });
    }
    alat.selesaikan(() => {
      if (!pasangan.length) return '';
      const galat = alat.rab.pakaiUntuk(pasangan), n = pasangan.reduce((s, p) => s + p.id.length, 0);
      return galat || (n > 1 ? t('tanya-dipakai-n', { n: jumlah(n) }) : t('tanya-dipakai', { nama: pasangan[0].id[0] === k.id[0] ? k.uraian : serupa.find((x) => x.id[0] === pasangan[0].id[0]).uraian, k: pasangan[0].a.kode }));
    });
  }
  const pakai = (k, a) => alat.selesaikan(() => alat.rab.pakaiUntuk([{ id: k.id, a }]) || t('tanya-dipakai', { nama: k.uraian, k: a.kode }));

  function pilihNama(k, semua) {
    // Banyak pilihan: yang menyebut kata pertama item lebih awal di namanya didahulukan ("pintu": pintu dulu, baru aksesorinya).
    const kata = k.uraian.toLowerCase().split(/\s+/)[0], di = (a) => { const i = a.nama.toLowerCase().indexOf(kata); return i < 0 ? Infinity : i; };
    const calon = semua.length > 6 ? [...semua].sort((a, b) => { const x = di(a), y = di(b); return x === y ? 0 : x - y; }) : semua;
    return [el('ul', { class: 'jawaban nama' }, calon.slice(0, NAMA_MAKS).map((a) => el('li', {}, el('button', { type: 'button', class: 'tombol', 'data-kode': a.kode, onclick: () => pakai(k, a) },
      el('strong', {}, a.kode), ` ${a.nama} `, el('small', { class: k.satuan && !satuanSama(k.satuan, a.satuan) ? 'perlu' : null }, k.satuan && !satuanSama(k.satuan, a.satuan) ? t('beda-satuan-item', { i: k.satuan, a: a.satuan }) : t('per-satuan', { s: a.satuan })))))), calon.length > NAMA_MAKS && el('p', { class: 'sisa' }, t('tanya-lebih', { n: jumlah(calon.length - NAMA_MAKS) }))];
  }
  function badan(k) {
    const u = alat.usulan(k), f = kel(k), lemah = u.calon.map((c) => c.a).slice(0, 8);
    if (u.status === 'pernah' && !lain.has(kunci(k))) return { judul: t('cocok-pernah'), isi: [pilihNama(k, [u.calon[0].a])], bisaLain: true };
    if (lain.has(kunci(k)) || !f.calon.length) return { judul: t(lemah.length ? 'tanya-tidak' : 'tanya-kosong'), isi: [pilihNama(k, lemah)] };
    const r = tanya(alat.padanan(), f, jwb(k));
    if (!r.ciri) return { judul: t(r.calon.length === 1 ? 'tanya-satu' : 'tanya-nama'), isi: [pilihNama(k, r.calon)], bisaLain: true };
    const serupa = isi.filter((x) => x !== k && !lain.has(kunci(x)) && alat.usulan(x).status !== 'pernah' && tanda(x) === tanda(k));
    const bisa = (nilai) => serupa.filter((x) => bisaDijawab(alat.padanan(), kel(x), jwb(x), r.ciri, nilai));
    const banyak = Math.max(...r.pilihan.map((p) => bisa(p.nilai).length));
    const centang = banyak ? el('input', { type: 'checkbox', id: 'tanya-serupa', checked: r.tetap }) : null;
    return { judul: t(`t-${r.ciri}`), bisaLain: true, isi: [
      el('div', { class: 'jawaban' }, r.pilihan.map((p) => el('button', { type: 'button', class: 'tombol', 'data-nilai': p.nilai, onclick: () => jawabkan(k, r.ciri, p.nilai, centang?.checked ? bisa(p.nilai) : []) }, tulisNilai(r.ciri, p.nilai) ?? t(`v-${p.nilai}`)))),
      centang && el('label', { class: 'centang' }, centang, t('tanya-serupa', { n: jumlah(banyak) }))] };
  }

  function gambar(kelompok) {
    isi = kelompok;
    if (!isi.length) { wadah.replaceChildren(); return; }
    // Yang dilewati ditanyakan lagi paling akhir.
    const urut = (k) => (k.id.includes(dulu) ? -1 : lewat.indexOf(kunci(k)) + 1), k = isi.reduce((a, b) => (urut(b) < urut(a) ? b : a)), b = badan(k);
    const volume = k.volume.filter((v) => v !== null).map((v) => v.toLocaleString('id-ID', { maximumFractionDigits: 3 })).join(' + ');
    wadah.replaceChildren(el('section', { class: 'kartu-tanya', 'data-item': k.id[0], 'aria-labelledby': 'tanya-item' },
      el('p', { class: 'sisa' }, isi.length > 1 ? t('tanya-sisa', { n: jumlah(isi.length - 1) }) : t('tanya-akhir')),
      k.letak.length > 0 && el('small', {}, tulisLetak(k)), el('h2', { id: 'tanya-item', tabindex: -1 }, k.uraian), el('p', {}, [volume, k.satuan || t('satuan-kosong')].filter(Boolean).join(' '), k.id.length > 1 && ` · ${t('item-sama', { n: jumlah(k.id.length) })}`),
      el('h3', {}, b.judul), b.isi,
      el('div', { class: 'deret-tombol' },
        el('button', { type: 'button', class: 'tombol', 'data-aksi': 'cari', onclick: () => alat.rab.cariUntuk(k.id, '#/cocokkan') }, t('cari-lain')),
        el('button', { type: 'button', class: 'tombol', 'data-aksi': 'sendiri', onclick: () => alat.selesaikan(() => alat.rab.tandaiSendiri(k.id) || t('sendiri-ditandai', { nama: k.uraian })) }, t('harga-sendiri')),
        isi.length > 1 && el('button', { type: 'button', class: 'tombol', 'data-aksi': 'lewati', onclick: () => { lewat = [...lewat.filter((x) => x !== kunci(k)), kunci(k)]; dulu = null; alat.selesaikan(() => ''); } }, t('tanya-lewati')),
        (Object.keys(jwb(k)).length > 0 || lain.has(kunci(k))) && el('button', { type: 'button', class: 'tombol', 'data-aksi': 'mundur', onclick: () => { jawab.delete(kunci(k)); lain.delete(kunci(k)); dulu = k.id[0]; alat.selesaikan(() => ''); } }, t('tanya-mundur')),
        b.bisaLain && el('button', { type: 'button', class: 'tombol', 'data-aksi': 'lain', onclick: () => { lain.add(kunci(k)); dulu = k.id[0]; alat.selesaikan(() => ''); } }, t('tanya-lain')))));
  }
  return {
    gambar, kosongkan: () => wadah.replaceChildren(), fokus: () => $('tanya-item')?.focus(), dahulukan(id) { dulu = id; },
    /** Sesudah diurungkan, pertanyaannya diulang dari awal supaya jawaban yang keliru bisa diganti. */
    ulangi() { jawab.clear(); lain.clear(); },
    lupakan() { jawab.clear(); lain.clear(); keluargaItem.clear(); lewat = []; dulu = null; },
  };
}
