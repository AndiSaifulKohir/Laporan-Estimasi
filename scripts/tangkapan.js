/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Membuat gambar halaman depan (public/gambar) dari proyek contoh rekaan: npm run tangkapan. Jalankan lagi bila tampilan aplikasi berubah.
// Dengan folder: kartu 800x450 untuk beranda app.asaiko.work ditulis ke sana (node scripts/tangkapan.js <folder>).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { buatBerkas, proyekBaru, salinAhsp } from '../src/inti/proyek.js';
import { barisHitung, hargaPerlu, itemBaru, judulBaru } from '../src/inti/rab.js';
import { jadikanHarga, siapkanWilayah, usulkanHarga } from '../src/inti/wilayah.js';
import { jalankan } from './dev.js';

const kartu = process.argv[2], folder = kartu || fileURLToPath(new URL('../public/gambar', import.meta.url));
const data = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
const analisis = new Map(data('ahsp-cipta-karya').analisis.map((a) => [a.kode, a])), wilayah = siapkanWilayah(data('harga-sulsel-2026'));

const RAB = [
  ['Pekerjaan tanah'], ['Galian tanah pondasi', 'm3', '1.2.1.1.1', [['As 1 sampai 4', 4, 9, 0.8, 0.7], ['As A sampai C', 3, 12, 0.8, 0.7]]],
  ['Pekerjaan pondasi'], ['Pondasi batu kali 1:4', 'm3', '2.2.2.1.6', 21.6],
  ['Pekerjaan struktur'], ["Beton sloof f'c 20 MPa", 'm3', '2.2.1.4.5', 2.88], ['Tulangan polos sloof', 'kg', '2.2.1.1.1', 420], ['Bekisting sloof', 'm2', '2.2.1.3.2', 28.8],
  ['Pekerjaan dinding dan plesteran'], ['Dinding bata merah ½ batu 1:4', 'm2', '3.6.1.8', 168], ['Plesteran 1:4', 'm2', '3.7.4', 336], ['Acian', 'm2', '3.7.8', 336],
];
/** Harga dasar contoh: usulan teratas dari daftar provinsi, tanpa dipilih satu per satu seperti di proyek sungguhan. */
function proyekContoh() {
  let n = 1;
  const rab = RAB.map(([uraian, satuan, ahsp, v]) => (ahsp ? itemBaru(n++, { uraian, satuan, ahsp, volume: Array.isArray(v) ? null : v, hitung: Array.isArray(v) ? v.map(([u, jumlah, p, l, t]) => barisHitung({ uraian: u, jumlah, p, l, t })) : [] }) : judulBaru(n++, uraian)));
  const p = { ...proyekBaru('2026-01-01'), nama: 'Rumah contoh', rab, ahsp: Object.fromEntries(rab.filter((b) => b.ahsp).map((b) => [b.ahsp, salinAhsp(analisis.get(b.ahsp))])) };
  for (const h of hargaPerlu(p)) {
    const { calon } = usulkanHarga(wilayah, h, 1);
    if (calon.length) p.harga[h.kunci] = jadikanHarga(wilayah, h, calon[0]); else console.log(`Tanpa harga contoh: ${h.nama} (${h.satuan})`);
  }
  return JSON.stringify({ isi: buatBerkas(p, '2026-01-01T00:00:00Z'), berubah: false, berkas: '2026-01-01T00:00:00Z' });
}

mkdirSync(folder, { recursive: true });
const server = await jalankan(0), browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: process.env.UJI_BROWSER || 'msedge' });
const alamat = `http://localhost:${server.port}/estimate/app`, pengubah = await browser.newPage(), isi = proyekContoh();

/** PNG dari layar ke WebP, dikerjakan browser supaya tidak perlu pustaka gambar. */
async function simpan(nama, png, lebar, tinggi, tipe = 'webp') {
  const b64 = await pengubah.evaluate(async ([d, w, t, jenis]) => {
    const g = new Image(); g.src = `data:image/png;base64,${d}`; await g.decode();
    const k = Object.assign(document.createElement('canvas'), { width: w, height: t }), c = k.getContext('2d');
    c.imageSmoothingQuality = 'high'; c.drawImage(g, 0, 0, w, t);
    return k.toDataURL(`image/${jenis}`, 0.86).split(',')[1];
  }, [png.toString('base64'), lebar, tinggi, tipe]);
  writeFileSync(`${folder}/${nama}.${tipe}`, Buffer.from(b64, 'base64'));
}
for (const [tema, colorScheme] of [['terang', 'light'], ['gelap', 'dark']]) {
  const buka = async (lebar, tinggi, hash, denganProyek = true) => {
    const h = await (await browser.newContext({ viewport: { width: lebar, height: tinggi }, deviceScaleFactor: 2, colorScheme, locale: 'id-ID', timezoneId: 'Asia/Makassar' })).newPage();
    await h.addInitScript((s) => { if (s && !localStorage.getItem('estimasi:proyek')) localStorage.setItem('estimasi:proyek', s); }, denganProyek ? isi : null);
    await h.goto(alamat + hash);
    await h.locator('#isi').waitFor();
    return h;
  };
  /** Bingkai 16:10 yang dimulai dari elemen itu. */
  const foto = async (h, nama, pilih, lebar, { x = 0, y = 0, rasio = 0.625, keluar = [1200, 750], tipe } = {}) => {
    const k = await h.locator(pilih).first().boundingBox(), gulir = await h.evaluate(() => scrollY);
    await simpan(nama, await h.screenshot({ fullPage: true, clip: { x: k.x + x, y: k.y + gulir + y, width: lebar, height: lebar * rasio } }), ...keluar, tipe);
  };
  const rab = await buka(1320, 1400, '#/rab');
  await rab.locator('#lembar tr').first().waitFor();
  if (kartu) { await foto(rab, `estimasi-${tema}`, '#lembar', 1000, { rasio: 0.5625, keluar: [800, 450] }); continue; }
  await foto(rab, `utama-${tema}`, '#lembar', (await rab.locator('#lembar').boundingBox()).width);
  if (tema === 'terang') await foto(rab, 'tautan', '#lembar', 1238, { rasio: 0.525, keluar: [1200, 630], tipe: 'png' });
  const vol = await buka(1200, 1400, '#/rab');
  await vol.locator('#lembar [data-aksi="rinci"]').first().click();
  await vol.waitForTimeout(500); // panah tombolnya selesai berputar
  await foto(vol, `volume-${tema}`, '#lembar', 860);
  const ahsp = await buka(860, 1400, '#/ahsp/3.7.4');
  await foto(ahsp, `ahsp-${tema}`, 'table.analisis', 820);
  const cocok = await buka(680, 1200, '#/rab', false);
  await cocok.locator('#rab-impor').click();
  await cocok.locator('#dialog-impor textarea').fill('Beton 12,5 m3\nBeton sloof 3 m3\nTulangan 1.250 kg');
  await cocok.locator('#impor-lanjut').click();
  await cocok.locator('#impor-masuk').click();
  await cocok.locator('.kartu-tanya').waitFor();
  await cocok.locator('#tanya-item').evaluate((e) => e.blur());
  await foto(cocok, `cocok-${tema}`, '.kartu-tanya', 640);
}
await browser.close();
await server.tutup();
