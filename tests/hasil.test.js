/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Isi .xlsx hasil jadi. Bila LibreOffice ada, semua rumus dihitung ulang dan dibandingkan dengan angka aplikasi.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { susunHasil, susunSatu } from '../src/inti/hasil.js';
import { kunciHarga } from '../src/inti/harga.js';
import { proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { barisHitung, hargaPerlu, hitungRab, itemBaru, judulBaru } from '../src/inti/rab.js';
import { buatXlsx, namaKolom } from '../src/inti/xlsx.js';

const XLSX = (() => { try { return createRequire(import.meta.url)('xlsx'); } catch { return null; } })();
const data = JSON.parse(readFileSync(new URL('../data/ahsp-cipta-karya.json', import.meta.url), 'utf8'));
const sda = JSON.parse(readFileSync(new URL('../data/ahsp-sda.json', import.meta.url), 'utf8')).analisis.find((a) => a.kode === 'A.3.02.1b');
const analisis = data.analisis.filter((a) => !a.ragu && a.baris.length > 2);

function contoh() {
  const p = { ...proyekBaru('2026-12-25'), nama: 'Rumah <contoh> & "uji"', persen: 12.5, jam: 7.5 }, pilih = [analisis[0], analisis[400], analisis[900]];
  for (const a of pilih) p.ahsp[a.kode] = salinAhsp(a);
  let n = 0;
  for (const a of pilih.slice(0, 2)) { // analisis ketiga sengaja tanpa harga
    let induk = '';
    for (const b of p.ahsp[a.kode].baris) { if (b[4] === null) induk = b[1]; else { const nama = b[6] ? `${induk}: ${b[1]}` : b[1]; p.harga[kunciHarga(nama, b[3])] = { nama, satuan: b[3], harga: 12345.67 * (n += 1), sumber: 'Contoh', tanggal: '2026-12-01', wilayah: '', ...(n % 2 ? { ppn: true } : {}) }; } }
  }
  p.ahsp[sda.kode] = salinAhsp({ ...sda, bidang: 'sda' });
  for (const b of sda.baris) p.harga[kunciHarga(b[1], b[3])] ??= { nama: b[1], satuan: b[3], harga: 20000, ...(b[3] === 'OJ' ? { harian: 150000 } : {}), sumber: b[3] === 'OJ' ? 'Daftar, Rp150.000/hari ÷ 7,5 jam' : 'Contoh', tanggal: '2026-12-01', wilayah: '' };
  const h = barisHitung, i = itemBaru, [a, b, c] = pilih;
  p.rab = [
    i(20, { uraian: 'Item sebelum judul', satuan: 'ls', volume: 1, harga: 1000.55 }),
    judulBaru(1, 'Tanah'), i(2, { uraian: '=1+1', satuan: a.satuan, ahsp: a.kode, hitung: [h({ uraian: 'As 1', jumlah: 3, p: 3.35, l: 0.61, t: 0.8 }), h({ tanda: -1, p: 0.333 }), h({ uraian: 'kosong' })] }),
    i(3, { uraian: 'Urugan', satuan: 'm3', harga: 30000.33, hitung: [h({ jumlah: 0.333333, dari: 2 })] }),
    judulBaru(4, 'Struktur'), judulBaru(5, 'Lantai 1', 1), judulBaru(6, 'Beton', 2), i(7, { uraian: 'Kolom', satuan: b.satuan, ahsp: b.kode, volume: 33.605 }),
    judulBaru(8, 'Baja', 2), i(9, { uraian: 'Tanpa harga dasar', satuan: 'x', ahsp: c.kode, volume: 2 }), judulBaru(10, 'Lantai 2', 1), i(11, { uraian: 'Tanpa volume', harga: 5 }),
    judulBaru(12, 'Masalah'), i(13, { uraian: 'Putar 1', harga: 5, hitung: [h({ dari: 14 })] }), i(14, { uraian: 'Putar 2', harga: 5, hitung: [h({ p: 2 }), h({ dari: 13 })] }), i(15, { uraian: 'Hilang', harga: 5, hitung: [h({ p: 1 }), h({ dari: 99 })] }),
    i(16, { uraian: 'Negatif', harga: 5, hitung: [h({ tanda: -1, p: 1 })] }), i(17, { uraian: 'Menunggu', harga: 5, hitung: [h({ p: 1 }), h({ dari: 11 })] }), i(19, { uraian: 'Upah per jam', satuan: sda.satuan, ahsp: sda.kode, volume: 3 }), judulBaru(18, 'Kosong'),
  ];
  return p;
}
const angkaLembar = (lembar) => new Map(lembar.map((l) => [l.nama, l.baris.flatMap((b, r) => b.flatMap((s, c) => (s?.f ? [[`${namaKolom(c)}${r + 1}`, s.v ?? '', s.f]] : [])))]));
const adaSoffice = spawnSync('soffice', ['--version']).status === 0;

test('xlsx: terbaca, teks tetap teks, dan rumus antarsheet ada', { skip: !XLSX && 'pustaka xlsx belum dipasang' }, async () => {
  const p = contoh(), hasil = hitungRab(p), wb = XLSX.read(await buatXlsx(susunHasil(p, hasil)), { type: 'array', cellFormula: true });
  assert.deepEqual(wb.SheetNames, ['Rekap', 'RAB', 'Backup Volume', 'AHSP', 'Harga Dasar', 'Disclaimer']);
  assert.equal(wb.Sheets.RAB.A1.v, 'Rumah <contoh> & "uji"');
  assert.deepEqual([wb.Sheets.RAB.B6.v, wb.Sheets.RAB.B6.f], ['=1+1', undefined]);
  assert.match(wb.Sheets.RAB.D6.f, /'Backup Volume'!I4/);
  assert.match(wb.Sheets.RAB.E6.f, /AHSP!G\d+/);
  assert.equal(wb.Sheets.Rekap[`C${3 + 4 + 4}`].v, hasil.akhir);
});

test('xlsx: rumus yang dihitung ulang sama dengan aplikasi', { skip: !(XLSX && adaSoffice) && 'LibreOffice atau pustaka xlsx tidak ada', timeout: 120000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'estimasi-')), profil = join(dir, 'profil/user');
  try {
    mkdirSync(profil, { recursive: true });
    writeFileSync(join(profil, 'registrymodifications.xcu'), '<?xml version="1.0"?><oor:items xmlns:oor="http://openoffice.org/2001/registry"><item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item></oor:items>');
    const p = contoh(), lembar = susunHasil(p, hitungRab(p)), rusak = structuredClone(lembar);
    for (const l of rusak) for (const b of l.baris) for (const s of b) if (s?.f) s.v = 987654321; // angka tersimpan sengaja salah: yang dibaca harus hasil hitung ulang
    writeFileSync(join(dir, 'uji.xlsx'), await buatXlsx(rusak));
    execFileSync('soffice', [`-env:UserInstallation=${pathToFileURL(join(dir, 'profil'))}`, '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', join(dir, 'hasil'), join(dir, 'uji.xlsx')], { stdio: 'ignore' });
    const wb = XLSX.read(readFileSync(join(dir, 'hasil/uji.xlsx')));
    let n = 0;
    for (const [nama, isi] of angkaLembar(lembar)) for (const [alamat, v, f] of isi) {
      const s = wb.Sheets[nama][alamat]?.v ?? '';
      if (typeof v === 'number') assert.ok(Math.abs(s - v) < 1e-6 && s !== '', `${nama}!${alamat} ${f}: ${s} seharusnya ${v}`); else assert.equal(s, v, `${nama}!${alamat} ${f}`);
      n += 1;
    }
    assert.ok(n > 60, `hanya ${n} rumus`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('setelan PPN harga daftar tertulis di sheet Rekap', () => {
  const ket = (daftarPpn, ppn) => { const p = contoh(), k = hargaPerlu(p).find((x) => x.bagian === 'B').kunci; p.daftarPpn = daftarPpn; p.harga[k] = { ...p.harga[k], sumber: 'Pergub Sulsel 10/2025', ppn }; return JSON.stringify(susunHasil(p, hitungRab(p))[0].baris); };
  assert.match(ket(false, false), /dianggap belum termasuk PPN: dipakai utuh\. /);
  assert.match(ket(true, true), /dianggap sudah termasuk PPN: PPN dikeluarkan dulu/);
  assert.match(ket(false, true), /kecuali 1 harga yang ditandai berbeda/);
});

test('sheet AHSP mengikuti tabel Lampiran VI: kolom, bagian A sampai F, dan jumlah per bagian', () => {
  const a = data.analisis.find((x) => x.kode === '2.2.1.4.5'), p = proyekBaru('2026-12-25'), kunci = kunciHarga('Semen Portland', 'kg');
  p.harga[kunci] = { nama: 'Semen Portland', satuan: 'kg', harga: 1110, sumber: 'Contoh', tanggal: '2026-12-01', wilayah: '', ppn: true };
  const [{ baris, gabung }] = susunSatu(p, a), isi = baris.map((b) => b.map((s) => s?.v ?? null)), awal = isi.findIndex((b) => b[0] === 'No');
  assert.deepEqual(isi[awal], ['No', 'Uraian', 'Kode', 'Satuan', 'Koefisien', 'Harga Satuan (Rp)', 'Jumlah Harga (Rp)']);
  assert.deepEqual(isi.slice(awal + 1).filter((b) => b[0]).map((b) => [b[0], b[1]]), [['A', 'Tenaga Kerja'], ['Jumlah Harga Tenaga Kerja', null], ['B', 'Bahan'], ['Jumlah Harga Bahan', null], ['C', 'Peralatan'], ['Jumlah Harga Alat', null],
    ['D', 'Jumlah Harga Tenaga Kerja, Bahan dan Peralatan (A+B+C)'], ['E', 'Biaya Umum dan Keuntungan (10% - 15%) x D'], ['F', 'Harga Satuan Pekerjaan (D+E)']]);
  assert.deepEqual(isi[awal + 2].slice(1, 5), ['Pekerja', 'L.01', 'OH', 1.65]);
  assert.equal(baris[awal + 2][4].g, 'koef3', '1,650 seperti di lampiran');
  const semen = isi.find((b) => b[1] === 'Semen Portland');
  assert.deepEqual(semen.slice(5), [1000, 348000, 'PPN sudah dikeluarkan']);
  assert.equal(isi.at(-2)[6], null, 'harga belum lengkap');
  assert.equal(gabung.length, 7);
});
test('xlsx: sheet terakhir berisi disclaimer dan asal berkas, tanpa rumus dan tidak diacu sheet lain', () => {
  const p = contoh(), info = { versi: '9.9.9', tanggal: '25 Desember 2026' }, a = Object.values(p.ahsp)[0];
  for (const lembar of [susunHasil(p, hitungRab(p), info), susunSatu(p, a, info)]) {
    const akhir = lembar.at(-1), isi = akhir.baris.flat().map((s) => s.v).join('\n');
    assert.equal(akhir.nama, 'Disclaimer');
    for (const x of ['v9.9.9 dari asaiko.work', '25 Desember 2026', '47/SE/Dk/2026, Lampiran VI (Cipta Karya)', 'tidak boleh dijual atau dibeli sebagai produk', 'klien diperbolehkan']) assert.ok(isi.includes(x), x);
    assert.ok(akhir.baris.flat().every((s) => !s.f));
    assert.ok(lembar.slice(0, -1).every((l) => l.baris.flat().every((s) => !s?.f?.includes('Disclaimer'))));
  }
});
