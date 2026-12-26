/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Usulan harga dasar dari daftar harga wilayah. Tidak ada yang dipakai tanpa ditekan pengguna;
// 'pasti' hanya bila bahannya, ukurannya, dan satuannya sama dengan yang tertulis di daftar.
import { bulat } from './ekspor.js';
import { JAM_AWAL, tulisJam } from './harga.js';
import { satuanSama } from './rab.js';
import { rapikan } from './teks.js';

export const ZONA = [1, 2], ZONA_AWAL = 1; // pilihan pemilik; zona lain tetap bisa dipilih
const BEDA_ZONA = 1.5; // harga kedua zona yang berselisih lebih dari ini perlu diperiksa dulu
// Berat isi lepas untuk Sulawesi, Lampiran II SE 47/SE/Dk/2026 Tabel A.2.a: titik tengah 1,280–1,353 dan 1,269–1,371 T/m³.
const PASIR = 1316.5, KERIKIL = 1320;

const teksDaftar = (s) => rapikan(s).replace(/(?<!\d),|,(?!\d)|[^\p{L}\p{N},]+/gu, ' ').replace(/ +/g, ' ').trim();
/** Penunjuk satu baris daftar: "nama|spesifikasi|satuan". */
export const tandaBaris = (b) => [b[1], b[2], b[3]].map(teksDaftar).join('|');

const TUKANG = 'tenaga tukang|7 jam hari|orang hari', KEPALA = 'tenaga kepala tukang|7 jam hari|orang hari', PEKERJA = 'tenaga pekerja|7 jam hari|orang hari', MANDOR = 'tenaga mandor|7 jam hari|orang hari';
const SEMEN = 'semen|berat 40 kg|zak', BESI = 'besi beton|polos ulir|kg', BATU = ['batu belah|tebal 1 cm|m3', 'batu kali gunung|ukuran 15 20 cm|m3'];
const balok = (k) => `kayu balok|kelas ${k}|m3`, papan = (k) => `kayu papan|kelas ${k}|m3`, paku = (u) => `paku|ukuran ${u}|kg`;

/**
 * Padanan yang disusun dengan tangan: [bagian, nama di AHSP, satuan, baris daftar, alasan ragu, pembagi].
 * Tanpa alasan berarti pasti. Alasan: umum, jenis, ukuran, isi, berat, jam (dibagi jam kerja per hari di proyek).
 */
export const PADANAN = [
  ['T', /^pekerja$/, 'oh', PEKERJA], ['T', /^mandor$/, 'oh', MANDOR], ['T', /^tukang$/, 'oh', TUKANG], ['T', /^kepala ?tukang$/, 'oh', KEPALA],
  ['T', /^juru ukur$/, 'oh', 'tenaga juru ukur|7 jam hari|orang hari'], ['T', /^pembantu juru ukur$/, 'oh', 'tenaga pembantu juru ukur|7 jam hari|orang hari'],
  ['T', /^tukang ./, 'oh', TUKANG, 'umum'], ['T', /^kepala tukang ./, 'oh', KEPALA, 'umum'],
  ['T', /^pekerja$/, 'oj', PEKERJA, 'jam'], ['T', /^mandor$/, 'oj', MANDOR, 'jam'], ['T', /^tukang/, 'oj', TUKANG, 'jam'], ['T', /^kepala ?tukang/, 'oj', KEPALA, 'jam'],

  ['T', /^(pekerja ?\(.*|pekerja (penganyam|pengisi).*)$/, 'oh', PEKERJA, 'umum'],

  ['B', /^(pc ?[:/] ?)?portland cement$/, 'kg', SEMEN, 'isi', 40], ['B', /^batu alam\/batu kali 12-25 ?cm$/, 'm3', BATU, 'ukuran'], ['B', /^kawat las \(elektroda\)$/, 'kg', 'kawat las listrik|dia 3,2 mm|kg', 'jenis'],
  ['B', /^(semen( \(pc\))?|pc)$/, 'kg', SEMEN, 'jenis', 40], ['B', /^semen portland( \((pc|sp)\))?$/, 'kg', SEMEN, 'isi', 40], ['B', /^semen warna$/, 'kg', 'semen warna|uk 1 kg|kg'],
  ['B', /^pasir pasang( ?[:(].*)?$/, 'm3', 'pasir|pasang|m3'], ['B', /^pasir beton$/, 'm3', 'pasir|beton|m3'], ['B', /^pasir beton$/, 'kg', 'pasir|beton|m3', 'berat', PASIR],
  ['B', /^(pasir uru[gk]|urukan pasir uruk)$/, 'm3', 'pasir|urug|m3'], ['B', /^pasir$/, 'm3', ['pasir|pasang|m3', 'pasir|beton|m3', 'pasir|urug|m3'], 'jenis'],
  ['B', /^batu kerikil uk\. 2-3 cm$/, 'm3', 'kerikil|ukuran 2x3 cm|m3'], ['B', /^(batu pecah ?\/ ?)?kerikil$/, 'm3', ['kerikil|ukuran 2x3 cm|m3', 'batu pecah mesin|ukuran 2 3 cm|m3'], 'ukuran'],
  ['B', /^kerikil$/, 'kg', 'kerikil|ukuran 2x3 cm|m3', 'berat', KERIKIL], ['B', /^agregat kasar$/, 'kg', 'batu pecah mesin|agregat pecah kasar|m3', 'berat', KERIKIL],
  ['B', /^batu belah$/, 'm3', BATU, 'ukuran'], ['B', /^batu uk\. 12-25 cm$/, 'm3', [BATU[1], 'batu pecah mesin|ukuran 10 25 cm|m3'], 'ukuran'],
  ['B', /^tanah (biasa|liat)/, 'm3', ['tanah|urug|m3', 'tanah|liat|m3'], 'jenis'], ['B', /^tanah subur/, 'm3', 'tanah|taman|m3', 'jenis'],
  ['B', /^air( bersih)?$/, 'liter', 'air tawar|uk 1 liter|liter'], ['B', /^air( bersih)?$/, 'm3', 'air tawar|uk 1 liter|liter', 'isi', 0.001],
  ['B', /^bata merah$/, 'buah', 'bata merah|kelas 1|buah', 'jenis'], ['B', /^bata pelapis uk\. 3 x 7 x 24 cm$/, 'buah', 'bata pelapis|ukuran 3x7x24 cm|buah'],

  ['B', /^(baja tulangan|besi beton)/, 'kg', BESI, 'jenis'], ['B', /^kawat (tali beton|beton|bendrat)$/, 'kg', 'kawat ikat bendrat besi|kawat beton|kg'], ['B', /^wiremesh/, 'kg', 'wiremesh|ukuran 5 mm ulir kotak 10 cm|kg', 'ukuran'],
  ['B', /^besi strip tebal 5 mm$/, 'kg', 'besi strip|tebal 5 mm|kg'], ['B', /^besi strip$/, 'kg', ['besi strip|tebal 5 mm|kg', 'baja strip|ukuran 0,2x2 cm|kg'], 'ukuran'],
  ['B', /^baja profil( siku)?$/, 'kg', ['besi profil|l 50x50x5|kg', 'besi siku l|ukuran 50x50x5 cm|kg', 'besi baja iwf|ukuran 200x100|kg'], 'ukuran'],
  ['B', /^kawat las listrik$/, 'kg', 'kawat las listrik|dia 3,2 mm|kg'], ['B', /^kawat las$/, 'kg', 'kawat las listrik|dia 3,2 mm|kg', 'jenis'], ['B', /^kawat ø ?4 mm$/, 'kg', 'kawat|diameter 4 mm|kg'],
  ['B', /^kawat bronjong/, 'kg', ['kawat bronjong|diameter 2,0 mm|kg', 'kawat bronjong|diameter 2,7 mm|kg', 'kawat bronjong|diameter 3 mm|kg'], 'ukuran'], ['B', /^kawat nyamuk$/, 'm2', 'kawat nyamuk|panjang 20 m|m2'],

  ['B', /^paku 7 cm$/, 'kg', paku('7 cm')], ['B', /^paku 10 cm$/, 'kg', paku('10 cm')], ['B', /^paku 12 cm$/, 'kg', paku('12 cm')], ['B', /^paku biasa 5 inch$/, 'kg', 'paku biasa|ukuran 5 inch|kg'], ['B', /^paku biasa 1"$/, 'kg', 'paku biasa|ukuran 1 inch|kg'],
  ['B', /^paku pancing 6x23$/, 'kg', 'paku pancing|ukuran 6x23 cm|kg'], ['B', /^paku pancing$/, 'kg', 'paku pancing|ukuran 6x23 cm|kg', 'ukuran'], ['B', /^paku tripleks$/, 'kg', 'paku tripleks|ukuran 4 cm|kg'],
  ['B', /^paku se?krup 3,5”?"?$/, 'buah', 'paku skrup|ukuran 3,5 inch|buah'], ['B', /^paku se?krup 10 cm$/, 'kg', 'paku skrup|ukuran 10 cm|kg'], ['B', /^paku se?krup 1 cm – 2,5 cm$/, 'buah', 'paku skrup|ukuran 1 2,5 cm|buah'],
  ['B', /^paku (biasa )?(1|½)/, 'kg', [paku('2,5 cm'), 'paku biasa|ukuran 1 inch|kg'], 'ukuran'], ['B', /^paku( biasa| campuran)?( \(?[257].*)?$/, 'kg', [paku('6 cm'), paku('7 cm'), paku('7 12 cm'), 'paku biasa|ukuran 1 kg|kg'], 'ukuran'],

  ...[[1, 'i'], [2, 'ii'], [3, 'iii']].flatMap(([k, r]) => [
    ['B', new RegExp(`^balok kayu kelas ${r}$`), 'm3', balok(k)], ['B', new RegExp(`^papan kayu kelas (${r}|${k})$`), 'm3', papan(k)], ['B', new RegExp(`^kayu kelas ${r}$`), 'm3', [balok(k), papan(k)], 'jenis'],
    ['B', new RegExp(`^((kayu )?kaso.*|(kaso|reng) .*|balok kayu.* )(kayu )?kelas (${r}|${k})$`), 'm3', balok(k), 'ukuran']]),
  ['B', /^(balok kayu|kaso|kayu kaso).*kelas ii atau iii$/, 'm3', [balok(2), balok(3)], 'jenis'], ['B', /^papan kayu kelas i atau (kelas )?ii$/, 'm3', [papan(1), papan(2)], 'jenis'], ['B', /^papan kayu kelas ii atau iii$/, 'm3', [papan(2), papan(3)], 'jenis'],
  ['B', /^(kayu )?kaso 5\/\d+( cm)?$/, 'm3', [balok(2), balok(3)], 'jenis'], ['B', /^dolken kayu (dia\. )?8- ?10 cm panjang 4 m$/, 'batang', 'dolken kayu|diameter 8 10x400 cm|batang'],
  ['B', /^plywood (tebal )?4 ?mm/, 'lembar', 'plywood|tebal 4 mm|lembar', 'ukuran'], ['B', /^plywood.* 6 mm$/, 'lembar', 'plywood|tebal 6 mm|lembar', 'ukuran'], ['B', /^multiplek tebal 9 mm$/, 'lembar', ['multipleks|ukuran 120x240 cmx9 mm|lembar', 'plywood|tebal 9 mm|lembar'], 'ukuran'],
  ['B', /^papan gypsum 120x240 cm tebal 9 mm$/, 'lembar', 'gypsum board|tebal 9 mm ukuran 120x240|lembar'],

  ['B', /^genteng beton$/, 'buah', 'genteng|beton|buah'], ['B', /^genteng palentong$/, 'buah', 'genteng|palentong|buah'], ['B', /^genteng palentong /, 'buah', 'genteng|palentong|buah', 'ukuran'], ['B', /^genteng kodok/, 'buah', 'genteng|kodok|buah', 'jenis'], ['B', /^genteng aspal/, 'buah', 'genteng|aspal|buah', 'ukuran'],
  ['B', /^nok genteng beton$/, 'buah', 'nok genteng|beton|buah'], ['B', /^nok genteng aspal$/, 'buah', 'nok genteng|aspal|buah'], ['B', /^nok genteng metal/, 'buah', 'nok genteng|metal|buah', 'ukuran'], ['B', /^nok paten 92 cm$/, 'lembar', 'nok paten|ukuran 92 cm|lembar'],
  ['B', /^seng pelat/, 'lembar', ['seng pelat|bjls 28 3x6 inch|lembar', 'seng pelat|bjls 28 lebar 90 cm|lembar'], 'ukuran'], ['B', /^asbes gelombang$/, 'lembar', 'asbes gelombang|ukuran 92x250 cm|lembar', 'ukuran'],

  ['B', /^minyak bekisting$/, 'liter', 'minyak|bekisting|liter'], ['B', /^residu( atau ter)?$/, 'liter', 'residu|uk 1 liter|liter'], ['B', /^teak oil$/, 'liter', 'teak oil|uk 1 liter|liter'], ['B', /^vernis$/, 'liter', 'vernis|uk 1 liter|liter'], ['B', /^kapur padam$/, 'kg', 'kapur|padam|kg'], ['B', /^kapur$/, 'kg', ['kapur|padam|kg', 'kapur|ukuran 1 kg|kg'], 'jenis'],
  ['B', /^lem kayu$/, 'kg', 'lem|kayu|kg'], ['B', /^ampelas$/, 'lembar', 'amplas|halus dan kasar|lembar'], ['B', /^plamur kayu$/, 'kg', 'plamir|pelapis kayu|kg'], ['B', /^dempul kayu$/, 'kg', 'dempul|uk 1 kg|kg', 'jenis'], ['B', /^floor hardener$/, 'kg', 'floor harderner|pelapis lantai|kg'],
  ['B', /^cat dasar tembok$/, 'kg', ['cat|tembok dasar alkali|kg', 'cat|dasar|kg'], 'jenis'], ['B', /^cat dasar (kayu|plafond)/, 'kg', 'cat|dasar|kg', 'jenis'], ['B', /^cat (tembok|plafond) (interior|eksterior)$/, 'kg', 'cat|penutup|kg', 'jenis'], ['B', /^cat (penutup )?kayu$/, 'kg', ['cat kayu|bahan pelapis|kg', 'cat|penutup|kg'], 'jenis'],

  ['B', /^ubin pc abu-abu uk\. (\d0) x \1 ?cm$/, 'buah', 'ubin abu abu|ukuran $1x$1 cm|buah'], ['B', /^ubin (warna|granit|teraso|teralux marmer) uk\. (\d0) (?:cm )?x \2 cm$/, 'buah', 'ubin $1|ukuran $2x$2 cm|buah'],
  ['B', /^keramik dinding artistik uk\. (\d+) cm x 20 cm$/, 'buah', 'keramik artistik|ukuran $1x20 cm|buah'], ['B', /^keramik dinding uk\. (\d+) cm x 20 cm$/, 'buah', ['porselen dinding|ukuran $1x20 cm|buah', 'ubin keramik|ukuran $1x20 cm|buah'], 'jenis'], ['B', /^porselen 11x11$/, 'buah', 'porselen dinding|ukuran 11x11 cm|buah'], ['B', /^ubin porselen 20x20cm$/, 'buah', 'ubin porselen|ukuran 20x20 cm|buah'],
  ['B', /^paving block tebal ([68]) cm/, 'm2', ['paving block|ukuran $1 cm|m2', 'paving block|ukuran $1 cm natural|m2'], 'jenis'],

  ['B', /^kunci tanam$/, 'buah', 'kunci tanam biasa|ukuran 20 cm|buah', 'jenis'], ['B', /^kunci tanam (antik|biasa|kamar mandi)$/, 'buah', 'kunci tanam $1|ukuran 20 cm|buah'], ['B', /^kunci silinder$/, 'buah', 'kunci silinder|ukuran 60 mm|buah', 'ukuran'], ['B', /^kunci slot jendela$/, 'buah', 'kunci slot|ukuran 3 inch|buah', 'ukuran'],
  ['B', /^engsel (pintu|angin)$/, 'buah', 'engsel|$1|buah'], ['B', /^engsel jendela kupu-kupu$/, 'buah', 'engsel|kupu kupu|buah'], ['B', /^engsel tanam/, 'buah', 'engsel|tanam di las|buah', 'jenis'],
  ['B', /^kaca tebal ([358]) mm$/, 'm2', 'kaca tebal|tebal $1 mm|m2'], ['B', /^kaca tebal 6 mm$/, 'm2', 'kaca polos bening|ukuran 6 mm|m2', 'jenis'], ['B', /^kaca polos$/, 'm2', ['kaca polos|tebal 3 mm|m2', 'kaca polos bening|ukuran 6 mm|m2'], 'ukuran'], ['B', /^kaca cermin ([58]) mm$/, 'm2', 'kaca cermin|tebal $1 mm|m2'], ['B', /^kaca patri 5 ?mm$/, 'm2', 'kaca patri|tebal 5 mm|m2'], ['B', /^kaca wireglassed 5 mm$/, 'm2', 'kaca wireglassed|tebal 5 mm|m2'],
  ['B', /^kloset (duduk|jongkok)$/, 'unit', 'closet|$1|unit'], ['B', /^wastafel lengkap$/, 'unit', 'wastafel|ukuran 20x30 cm|unit', 'ukuran'], ['B', /^floor drain$/, 'buah', 'floor drain|uk 2 4 inch|unit', 'ukuran'], ['B', /^kran air diameter (1\/2|3\/4) inch$/, 'buah', 'kran air|bahan logam ukuran $1 inch|buah'],
  ...[['1/2', '1 2'], ['1', '1'], ['1- ?1/2', '11 2'], ['2', '2'], ['2- ?1/2', '21 2'], ['3', '3']].map(([dn, d]) => ['B', new RegExp(`^pipa pvc( aw ;| d ;|,)? (dn\\. |ø )${dn}"`), "m'", `pipa pvc|diameter ${d} inch|m`, 'pipa']),
];

const kataPokok = (s) => rapikan(s).replace(/[^\p{L}\s]/gu, ' ').trim().split(/\s+/).filter((k) => k.length > 2 && !['sewa', 'alat', 'tebal', 'ukuran', 'dan', 'dia', 'uk', 'tipe', 'dengan', 'fitting', 'aksesoris', 'material', 'bantu'].includes(k));

export function siapkanWilayah(data) {
  const peta = new Map(data.baris.map((b) => [tandaBaris(b), b]));
  return { ...data, peta };
}

/** Harga satu baris di zona yang dipilih; bila zona itu tidak ada, harga zona lain dengan catatan. */
export function hargaZona(b, zona) {
  const [umum, lain] = [b[4], b[4 + (zona === 1 ? 2 : 1)]], ini = b[4 + zona];
  if (ini) { const r = lain ? ini[0] / lain[0] : 1; return { harga: ini[0], hal: ini[1], zona, catatan: r > BEDA_ZONA || r < 1 / BEDA_ZONA ? 'selisih-zona' : null }; }
  if (umum) return { harga: umum[0], hal: umum[1], zona: 0, catatan: 'tanpa-zona' };
  return { harga: lain[0], hal: lain[1], zona: zona === 1 ? 2 : 1, catatan: 'zona-lain' };
}

/**
 * Usulan harga untuk satu harga dasar ({ bagian, nama, satuan }).
 * @param jam jam kerja per hari di proyek, pembagi upah harian
 * @returns { status: 'pasti'|'ragu'|'tidak', calon: [{ baris, harga, asli, bagi, hal, zona, alasan: [kunci] }] }
 */
export function usulkanHarga(wilayah, { bagian, nama, satuan }, zona, jam = JAM_AWAL, maks = 6) {
  const n = rapikan(nama).replace(/\s*\*+\s*\)?$/, ''), s = rapikan(satuan).replace(/^m$/, "m'").replace(/^jam$/, bagian === 'T' ? 'oj' : 'jam'); // Lampiran V menulis upah "jam", lampiran lain "OJ"
  const jadikan = (b, alasan, bagi = 1) => {
    const h = hargaZona(b, zona);
    return { baris: b, harga: bulat(h.harga / bagi, 2), asli: h.harga, bagi, hal: h.hal, zona: h.zona, alasan: [alasan, h.catatan].filter(Boolean) };
  };
  for (const [g, pola, sat, tujuan, alasan, bagi] of PADANAN) {
    if (g !== bagian || (sat !== s && !(sat === 'buah' && satuanSama(sat, s)))) continue;
    const m = n.match(pola);
    if (!m) continue;
    const calon = [tujuan].flat().map((x) => wilayah.peta.get(teksPenunjuk(x, m))).filter(Boolean).map((b) => jadikan(b, alasan, alasan === 'jam' ? jam : bagi));
    if (calon.length) return { calon, status: calon[0].alasan.length ? 'ragu' : 'pasti' };
  }
  // Tanpa padanan: baris bersatuan sama dengan sedikitnya dua kata yang sama, sebagai pilihan saja.
  const kata = kataPokok(n), calon = kata.length ? wilayah.baris.filter((b) => b[0] === bagian && satuanSama(b[3].replace(/^M1?$/, "m'"), s)).map((b) => {
    const milik = new Set(kataPokok(`${b[1]} ${b[2]}`));
    return { b, nilai: kata.filter((k) => milik.has(k)).length };
  }).filter((x) => x.nilai >= Math.min(2, kata.length)).sort((p, q) => q.nilai - p.nilai).slice(0, maks).map((x) => jadikan(x.b, 'mirip')) : [];
  return { calon, status: calon.length ? 'ragu' : 'tidak' };
}
const teksPenunjuk = (x, m) => x.replace(/\$(\d)/g, (_, i) => teksDaftar(m[Number(i)]));

/** Bagian yang bisa memuat PPN; upah tidak, karena upah pekerja bukan objek PPN. */
export const kenaPpn = (bagian) => bagian === 'B' || bagian === 'P';

/** Harga dari daftar wilayah, bukan yang diketik atau dari pemasok. */
const dariDaftar = (d) => !d.ketik && /^Pergub Sulsel /.test(d.sumber);
/** Harga daftar wilayah untuk bahan dan sewa alat. Harga yang tidak lagi dipakai RAB tidak punya bagian; upahnya dikenali dari satuan orang. */
function hargaBisaPpn(harga, perlu) {
  const bagian = new Map(perlu.map((h) => [h.kunci, h.bagian]));
  return Object.keys(harga).filter((k) => dariDaftar(harga[k]) && (bagian.has(k) ? kenaPpn(bagian.get(k)) : !harga[k].harian && !/^(oh|oj)$/i.test(harga[k].satuan)));
}
/** Harga daftar yang dipakai RAB tetapi tandanya berbeda dari setelan proyek (`daftarPpn`), misalnya dari proyek lama. @param perlu hasil hargaPerlu */
export const bedaSetelan = (proyek, perlu) => { const bisa = new Set(hargaBisaPpn(proyek.harga, perlu)); return perlu.filter((h) => bisa.has(h.kunci) && Boolean(h.data.ppn) !== proyek.daftarPpn); };
/**
 * Samakan tanda PPN harga daftar wilayah dengan setelan proyek; harga ketikan dan pemasok tidak disentuh.
 * @param lama harga sebelumnya: hanya harga daftar yang baru masuk yang disamakan. Tanpa itu, semuanya.
 */
export function samakanPpn(harga, perlu, daftarPpn, lama = null) {
  const ubah = hargaBisaPpn(harga, perlu).filter((k) => harga[k].ppn !== daftarPpn && (!lama || lama[k]?.sumber !== harga[k].sumber));
  return ubah.length ? { ...harga, ...Object.fromEntries(ubah.map((k) => [k, { ...harga[k], ppn: daftarPpn }])) } : harga;
}

/** @param daftarPpn setelan proyek: harga daftar sudah termasuk PPN
 * Isi harga proyek dari satu calon; asalnya memuat halaman, baris daftar, dan hitungan satuannya. */
export function jadikanHarga(wilayah, { bagian, nama, satuan }, c, daftarPpn = false) {
  const angka = (x) => x.toLocaleString('id-ID', { maximumFractionDigits: 3 });
  const harian = c.alasan.includes('jam');
  const hitungan = harian ? tulisJam(c.bagi) : c.bagi === 1 ? '' : c.bagi < 1 ? ` × ${angka(1 / c.bagi)}` : ` ÷ ${angka(c.bagi)}`;
  const asal = `${wilayah.sumber}, hal. PDF ${c.hal}: ${[c.baris[1], c.baris[2]].filter(Boolean).join(', ')}`, ekor = `, Rp${angka(c.asli)}/${c.baris[3]}${hitungan}`;
  return { nama, satuan, harga: c.harga, ...(harian ? { harian: c.asli } : {}), sumber: asal.slice(0, 200 - ekor.length) + ekor, tanggal: wilayah.tanggal, wilayah: `${wilayah.wilayah}, ${c.zona ? `Zona ${c.zona}` : 'tanpa zona'}`, ketik: false, ...(kenaPpn(bagian) ? { ppn: daftarPpn } : {}) };
}
