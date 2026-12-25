/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Uji sambungan: .xlsx yang diunduh pengguna dibaca kode impor asli Laporan-Proyek (folder sebelah, tidak diubah).
// Folder lain: setel LAPORAN_PROYEK. Dilewati bila folder atau pustaka xlsx tidak ada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { bulat } from '../src/inti/ekspor.js';
import { kunciHarga } from '../src/inti/harga.js';
import { susunHasil } from '../src/inti/hasil.js';
import { proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { barisHitung, hitungRab, itemBaru, judulBaru } from '../src/inti/rab.js';
import { buatXlsx } from '../src/inti/xlsx.js';
import { CONTOH, rabBesar } from './contoh-rab.js';

const LP = process.env.LAPORAN_PROYEK || fileURLToPath(new URL('../../Laporan-Proyek', import.meta.url));
const muat = (nama) => { try { return createRequire(import.meta.url)(nama); } catch { return null; } };
const XLSX = muat('xlsx'), ada = existsSync(`${LP}/apps-script/PembacaRab.html`);
const lewati = !XLSX ? 'pustaka xlsx belum dipasang (npm install)' : !ada && `Laporan-Proyek tidak ditemukan di ${LP}`;
const polos = (x) => JSON.parse(JSON.stringify(x));

/** Berkas .xlsx yang diunduh pengguna dibaca dengan kode impor asli. */
async function impor(p) {
  const h = hitungRab(p), berkas = await buatXlsx(susunHasil(p, h)), kotak = { window: {}, console, Math, JSON, Promise };
  vm.createContext(kotak);
  vm.runInContext(/<script id="imporrab">([\s\S]*?)<\/script>/.exec(readFileSync(`${LP}/apps-script/PembacaRab.html`, 'utf8'))[1], kotak);
  const R = kotak.window.ImporRab, tabel = R.fromXlsx(XLSX, XLSX.read(berkas, { type: 'buffer' }));
  assert.deepEqual(polos(tabel.map((x) => x.name)), ['RAB'], 'hanya sheet RAB yang dikenali');
  const hasil = R.build(tabel[0], R.detect(tabel[0]).mapping), baris = polos(R.toRowsBaru(hasil, {}).rows);

  // Pemeriksaan di server Pembuat Proyek sebelum baris ditulis ke Google Sheets.
  const server = { PEMBUAT_DEF: { rab: { teksMax: 500 } } };
  vm.createContext(server);
  vm.runInContext(readFileSync(`${LP}/pembuat/RabPembuat.gs`, 'utf8'), server);
  const jalur = [], harap = h.baris.map((b) => {
    if (b.jenis === 'judul') { jalur.length = Math.min(jalur.length, b.tingkat); jalur.push(b.no); return [jalur.join('.'), b.uraian, '', '', '']; }
    return [[...jalur, b.no].join('.'), b.uraian, b.satuan, b.vol.nilai, b.hargaSatuan];
  });
  return { harap, total: h.total, hasil: polos(hasil), baris, server: polos(server.rabPeriksaBaru_(baris)) };
}
const datar = (grup, tingkat = 0, o = []) => {
  for (const g of grup) {
    o.push(judulBaru(o.length + 1, g.uraian, tingkat));
    for (const x of g.item || []) o.push(itemBaru(o.length + 1, { ...x, uraian: x.uraian.replace(/^- /, ''), volume: bulat(x.volume, 3), harga: bulat(x.harga, 2) }));
    if (g.grup) datar(g.grup, tingkat + 1, o);
  }
  return o;
};
const dari = (r) => ({ ...proyekBaru('2026-12-25'), nama: r.nama, rab: datar(r.grup) });
/** Item ber-AHSP, harga bertanda PPN, volume dari rincian, dan judul yang berisi item sekaligus subjudul. */
function berAhsp() {
  const data = JSON.parse(readFileSync(new URL('../data/ahsp-cipta-karya.json', import.meta.url), 'utf8')), a = data.analisis.find((x) => x.kode === '2.2.1.4.5'), p = proyekBaru('2026-12-25');
  p.ahsp[a.kode] = salinAhsp(a);
  for (const b of a.baris) p.harga[kunciHarga(b[1], b[3])] = { nama: b[1], satuan: b[3], harga: 1234.5, sumber: 'Contoh', tanggal: '2026-12-01', wilayah: '', ppn: b[0] === 'B' };
  const beton = (id, uraian, isi) => itemBaru(id, { uraian, satuan: 'm3', ahsp: a.kode, ...isi });
  p.rab = [judulBaru(1, 'Struktur'), beton(2, 'Pelat', { hitung: [barisHitung({ jumlah: 2, p: 3.35, l: 0.61 })] }), judulBaru(3, 'Lantai 1', 1), beton(4, 'Kolom', { volume: 3.5 }), itemBaru(5, { uraian: 'Pembersihan', satuan: 'ls', volume: 1, harga: 5 })];
  return p;
}

for (const [nama, buat] of [['contoh tiga tingkat', () => dari(CONTOH)], ['besar: 1.200 item', () => dari(rabBesar())], ['dengan AHSP dan PPN', berAhsp]]) {
  test(`Laporan-Proyek membaca .xlsx biasa, ${nama}: kode, uraian, satuan, volume, harga, dan total sama`, { skip: lewati }, async () => {
    const h = await impor(buat());
    assert.deepEqual(h.baris, h.harap);
    assert.deepEqual(h.server.rows, h.harap);
    assert.deepEqual(h.hasil.warnings, []);
    assert.equal(h.hasil.totals.match, true);
    assert.equal(h.hasil.totals.docCek, h.total);
  });
}
