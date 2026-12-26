/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Impor daftar item dari Excel: mengenali kolom, lalu mengusulkan AHSP untuk setiap item.
// Hanya usulan berstatus "cocok" yang dipasang otomatis sesudah impor; selebihnya pengguna yang memastikan.
import { bacaAngka, tebakFormat } from './angka.js';
import { bulat } from './ekspor.js';
import { gaya, itemBaru, judulBaru, satuanSama, TINGKAT_MAKS } from './rab.js';
import { rapikan } from './teks.js';

/* Kolom */
const KEPALA = {
  no: /^(no\.?|nomor|no urut)$/, uraian: /^(uraian|jenis|nama|item|deskripsi|pekerjaan)\b/, satuan: /^(sat\.?|satuan|unit)$/,
  volume: /^(vol\.?|volume|kuantitas|qty|quantity|perkiraan kuantitas)\b/, harga: /^harga\s*(sat|per)/,
};
const JUMLAH = /^(sub\s*-?\s*total|t\s*o\s*t\s*a\s*l|jumlah|grand\s*total|ppn\b|pembulatan|dibulatkan|terbilang)/i;
const terisi = (s) => s !== undefined && s !== null && String(s).trim() !== '';

/** Baris kepala tabel dan letak kolomnya; null bila tidak ada baris yang punya kolom uraian. */
function tebakKolom(baris) {
  let terbaik = null;
  baris.slice(0, 60).forEach((b, i) => {
    const kolom = kosongKolom();
    b.forEach((s, c) => { const t = rapikan(s); for (const k of Object.keys(KEPALA)) if (kolom[k] < 0 && t.length < 40 && KEPALA[k].test(t)) { kolom[k] = c; break; } });
    const n = Object.values(kolom).filter((c) => c >= 0).length;
    if (kolom.uraian >= 0 && n >= 2 && n > (terbaik?.n ?? 0)) terbaik = { n, kepala: i, kolom };
  });
  return terbaik && { kepala: terbaik.kepala, kolom: terbaik.kolom };
}

const SATUAN = /^(m|m1|m2|m3|m²|m³|m'|kg|bh|buah|unit|ls|lsn|lot|set|titik|ttk|ltr|liter|batang|btg|lbr|lembar|zak|hari|bln|bulan|oh|pcs|org|ton|pasang|psg)\.?$/;
const kosongKolom = () => ({ no: -1, uraian: -1, satuan: -1, volume: -1, harga: -1 });
/** Tanpa baris kepala: uraian adalah kolom dengan teks terpanjang, sisanya dikenali dari isinya. */
function tebakIsi(baris) {
  const lebar = Math.max(0, ...baris.map((b) => b.length)), kolom = kosongKolom(), isi = (c) => baris.map((b) => b[c]).filter(terisi);
  const bagian = (c, uji) => { const d = isi(c); return d.length ? d.filter(uji).length / d.length : 0; }, semua = Array.from({ length: lebar }, (_, c) => c);
  const panjang = semua.map((c) => isi(c).reduce((n, s) => n + (typeof s === 'string' && /[a-z]{3}/i.test(s) ? s.length : 0), 0));
  if (!lebar || !Math.max(...panjang)) return kolom;
  kolom.uraian = panjang.indexOf(Math.max(...panjang));
  kolom.satuan = semua.find((c) => c !== kolom.uraian && bagian(c, (s) => SATUAN.test(rapikan(s))) > 0.6) ?? -1;
  kolom.volume = semua.find((c) => c > kolom.uraian && c !== kolom.satuan && bagian(c, (s) => typeof s === 'number' || /\d/.test(s) && bacaAngka(s) !== null) > 0.6) ?? -1;
  kolom.no = semua.find((c) => c < kolom.uraian && bagian(c, (s) => gaya(String(s).trim()) !== null) > 0.6) ?? -1;
  return kolom;
}
/** Letak kepala dan kolom, dari baris kepala atau dari isinya. Kolom harga hanya dipakai bila pengguna memilihnya. */
export function tebakSusunan(baris) {
  const t = tebakKolom(baris) || { kepala: -1, kolom: tebakIsi(baris) };
  return { kepala: t.kepala, kolom: { ...t.kolom, harga: -1 } };
}

/** Gaya nomor yang ditulis di depan uraian ("A. Kolom", "1. K1", "a. Bekisting", "- Besi"); null bila tidak bernomor. */
const gayaDepan = (s) => { const m = /^(?:([a-z])[.)]|([A-Z]|[IVX]+|\d+(?:\.\d+)*)[.)]|[-•])\s*(?=\S)/.exec(s); return !m ? null : m[1] ? 'kecil' : m[2] ? gaya(m[2]) : 'garis'; };
const JUDUL_BERVOLUME = 3; // paling sedikit sebanyak ini, supaya satu dua item yang lupa bersatuan tidak ikut menjadi judul

/**
 * Baris tanpa satuan dan volume dibaca sebagai judul, kecuali nomornya bergaya sama dengan nomor item (satuannya lupa diisi).
 * Daftar tender sering memberi volume 1 pada judulnya. Baris begitu dibaca sebagai judul hanya bila polanya ajek: judul yang volumenya kosong jarang, dan baris terakhirnya item.
 * @param baris larik sel (teks atau angka) satu sheet
 * @returns { baris RAB tanpa id, item, judul, judulBervolume, dilewati: [teks], format }
 */
export function bacaDaftar(baris, { kepala, kolom }) {
  const data = baris.slice(kepala + 1), sel = (b, k) => (kolom[k] < 0 || !terisi(b[kolom[k]]) ? '' : b[kolom[k]]), hasil = [], urutan = [], dilewati = [];
  const format = tebakFormat(data.flatMap((b) => [sel(b, 'volume'), sel(b, 'harga')]).filter((s) => typeof s === 'string'));
  const angka = (s) => (typeof s === 'number' ? (s >= 0 && s < 1e12 ? bulat(s, 6) : null) : bacaAngka(String(s).replace(/^\s*-+\s*$/, ''), format));
  const nomor = (b) => String(sel(b, 'no')).trim(), berisi = (b) => terisi(sel(b, 'satuan')) || angka(sel(b, 'volume')) !== null;
  const angkaItem = data.some((b) => berisi(b) && gaya(nomor(b)) === 'angka'), namaSaja = kolom.satuan < 0 && kolom.volume < 0;
  const bukanNama = (b) => !terisi(sel(b, 'uraian')) || JUMLAH.test(String(sel(b, 'uraian')).trim()), nama = data.filter((b) => !bukanNama(b));
  const tubuh = nama.slice(nama.findIndex(berisi), nama.findLastIndex(berisi) + 1); // tanpa pembuka di atas dan tanda tangan di bawah
  // Angka lain di barisnya, misalnya harga, berarti barisnya item yang lupa bersatuan.
  const volumeSatu = (b) => !terisi(sel(b, 'satuan')) && angka(sel(b, 'volume')) === 1 && !(angkaItem && gaya(nomor(b)) === 'angka') && !b.some((s, c) => ![kolom.no, kolom.uraian, kolom.volume].includes(c) && terisi(s) && angka(s));
  const satu = kolom.satuan < 0 ? [] : tubuh.filter(volumeSatu), kosong = tubuh.filter((b) => !berisi(b)).length;
  const ajek = satu.length >= JUDUL_BERVOLUME && satu.length < tubuh.length && !volumeSatu(tubuh.at(-1)) && kosong * 5 <= satu.length;
  let judulBervolume = 0;
  for (const b of data) {
    if (!b.some(terisi)) continue;
    const no = nomor(b), satuan = String(sel(b, 'satuan')).trim().slice(0, 40), volume = angka(sel(b, 'volume')), harga = angka(sel(b, 'harga')) || null, mentah = sel(b, 'uraian'), g = gaya(no);
    let uraian = String(mentah).replace(/\s+/g, ' ').trim().slice(0, 500);
    if (!uraian && g === null && no.length > 3) uraian = no; // judul yang ditulis di kolom nomor
    if (!uraian || typeof mentah === 'number' || /^\d+$/.test(uraian) || JUMLAH.test(uraian) || (KEPALA.uraian.test(rapikan(uraian)) && /^sat/.test(rapikan(satuan)))) { dilewati.push(b.filter(terisi).join(' | ').slice(0, 200)); continue; }
    const lupaSatuan = g === 'angka' && angkaItem && uraian !== uraian.toUpperCase() && !/^pekerjaan\b/i.test(uraian);
    const berjudul = ajek && volumeSatu(b);
    if (berjudul) judulBervolume += 1;
    else if (satuan || volume !== null || lupaSatuan || (namaSaja && !['romawi', 'huruf'].includes(g))) { hasil.push(itemBaru(0, { uraian, satuan, volume, harga })); continue; }
    const depan = no ? null : gayaDepan(uraian), tanda = no ? g : depan && `${depan}${uraian === uraian.toUpperCase() ? ' besar' : ''}`; // "B. STRUKTUR" memuat "A. Kolom"
    if (!urutan.includes(tanda)) urutan.push(tanda);
    hasil.push(judulBaru(0, uraian, Math.min(urutan.indexOf(tanda), TINGKAT_MAKS)));
  }
  return { baris: hasil, item: hasil.filter((b) => b.jenis === 'item').length, judul: hasil.filter((b) => b.jenis === 'judul').length, judulBervolume, dilewati, format };
}

/** Sheet yang paling mungkin berisi daftar item: yang berkepala tabel dan berkolom volume didahulukan, baru jumlah itemnya. */
export function pilihLembar(lembar) {
  const s = lembar.map((l) => tebakSusunan(l.baris)), hasil = s.map((x, i) => (x.kolom.uraian < 0 ? 0 : bacaDaftar(lembar[i].baris, x).item));
  const nilai = hasil.map((n, i) => n + (s[i].kepala >= 0 ? 1e6 : 0) + (s[i].kepala >= 0 && s[i].kolom.volume >= 0 ? 1e6 : 0));
  return { hasil, pilih: nilai.indexOf(Math.max(...nilai)) };
}

/** Unsur bangunan yang disebut dalam teks: "Kolom K1" berarti kolom. */
export const unsur = (teks) => { const s = rapikan(teks); return [['telapak', /telapak|foot\s*plat/], ['sloof', /slo+e?f/], ['kolom', /kolom/], ['balok', /(?<!ring\s?)balok/], ['ringbalk', /ring\s*bal[ko]/], ['pelat', /(?<!po+e?r\s)\b(slab|plat|pelat|dak)\b/], ['dinding', /shear\s*wall|\bdinding\b/], ['tangga', /tangga/]].filter(([, p]) => p.test(s)).map(([k]) => k); };
// Judul yang hanya menyebut tahap pekerjaannya ("b. Pembesian"); bagian bangunannya tertulis di judul di atasnya.
const TAHAP = new Set(['beton', 'tulangan', 'bekisting', 'galian', 'urugan', 'mutu', 'struktur']), STRUKTUR = ['beton', 'tulangan', 'bekisting'];
const hanyaTahap = (s) => [...kataKunci(s)].every((k) => TAHAP.has(k));
/** Item struktur yang analisisnya bergantung pada unsur bangunan di judulnya. */
export const itemStruktur = (uraian) => { const k = kataKunci(uraian); return STRUKTUR.some((x) => k.has(x)); };

/** Bolehkah pilihan lama `a` ditawarkan lagi untuk kelompok ini? Bekisting kolom bukan pilihan lama untuk bekisting balok, walaupun uraiannya sama. */
export function pilihanBerlaku({ uraian, unsur: dariJudul }, a) {
  const milik = unsur(a.nama), item = unsur(uraian);
  return !milik.length || !itemStruktur(uraian) || (item.length ? item : dariJudul).some((x) => milik.includes(x));
}

/** Judul yang memuat baris berikutnya: judul terdekat ditambah judul di atasnya, sampai bertemu unsur bangunannya. */
function letakJudul(judul) {
  const kini = judul.at(-1), jalur = [];
  let t = kini?.tingkat, tahap = true;
  for (const j of [...judul].reverse()) {
    // Tingkat paling banyak tiga, jadi "b. Pembesian" bisa setingkat dengan "1. Kolom K1" yang memuatnya; "a. Bekisting" di antaranya dilewati.
    const setara = tahap && j.tingkat === t;
    if (j !== kini && !(j.tingkat < t) && !setara) continue;
    if (j !== kini && setara && hanyaTahap(j.uraian)) continue;
    t = j.tingkat;
    tahap &&= hanyaTahap(j.uraian);
    jalur.unshift(j.uraian);
    if (unsur(j.uraian).length) return { jalur, unsur: unsur(j.uraian) };
  }
  // Tanpa unsur: cukup sampai judul pertama yang bukan tahap pekerjaan.
  const n = jalur.findLastIndex((s) => !hanyaTahap(s));
  return { jalur: jalur.slice(Math.max(n, 0)), unsur: [] };
}

/**
 * Item yang AHSP-nya belum diputuskan. Baris dengan uraian, satuan, dan letak yang sama digabung supaya cukup diputuskan sekali.
 * Beton, tulangan, dan bekisting digabung per unsur bangunan: bekisting kolom K1 dan K2 satu keputusan, bekisting balok keputusan lain.
 * @returns [{ kunci, id, uraian, satuan, judul: judul terdekat, letak: [judul sampai unsurnya], unsur, volume }]
 */
export function belumCocok(rab) {
  const kelompok = new Map(), judul = [];
  let di = letakJudul(judul);
  for (const b of rab) {
    if (b.jenis === 'judul') { judul.push(b); di = letakJudul(judul); continue; }
    if (b.ahsp || b.sendiri || !b.uraian) continue;
    // Item yang menyebut tahapnya sendiri ("c. Cor beton") tidak memerlukan judul "b. Pembesian" di atasnya.
    const bertahap = [...kataKunci(b.uraian)].some((k) => TAHAP.has(k)), inti = bertahap ? di.jalur.filter((s) => !hanyaTahap(s)) : di.jalur, letak = (inti.length ? inti : di.jalur).join(' › ');
    const kunci = [b.uraian, b.satuan, di.unsur.length && itemStruktur(b.uraian) ? `#${di.unsur}` : letak].map(rapikan).join('|');
    if (!kelompok.has(kunci)) kelompok.set(kunci, { kunci, id: [], uraian: b.uraian, satuan: b.satuan, judul: judul.at(-1)?.uraian || '', letak: [], unsur: di.unsur, volume: [] });
    const k = kelompok.get(kunci);
    if (letak && !k.letak.includes(letak)) k.letak.push(letak);
    k.id.push(b.id);
    k.volume.push(b.hitung.length ? null : b.volume);
  }
  return [...kelompok.values()];
}

/* Padanan */
// Kata yang tidak membedakan pekerjaan.
const ABAIKAN = new Set('pekerjaan pek pas pasang pasangan pemasangan memasang pembuatan membuat existing eksisting lengkap finishing sewa pengadaan dan atau untuk utk dengan dgn di ke dari per secara lihat permen pupr nomor tahun lampiran termasuk baru lama tebal ukuran uk tipe type jenis buah bh unit cm mm m m1 m2 m3 kg ls ky klas kelas biasa pengerjaan penyediaan kons konstruksi lapisan sekitar area bagian ex setara merk warna kw lt t toto jayaboard philips panasonic wika rucika dulux'.split(' '));
// Kata di nama analisis yang jarang ditulis di RAB, jadi tidak mengurangi nilai.
const NETRAL = new Set('manual semi mekanis cara sedalam volume lapis liat berpasir dasar penutup plamuur bidang pada gedung bangunan'.split(' '));
// Kata tempat: petunjuk lemah, bukan jenis pekerjaannya.
const TEMPAT = new Set('ruang ruangan toilet lift tangga teras balkon keliling janitor pantry entrance dapur sisi'.split(' '));
// Varian khusus: tidak didahulukan bila itemnya tidak menyebutnya.
const KHUSUS = ['pracetak', 'subur', 'lumpur', 'upvc', 'artistik', 'kembali', 'unpolish', 'beton'];
// Kata pertama nama analisis yang hanya menyebut letaknya, bukan bendanya.
const LETAK = new Set('lantai dinding atap plafon permukaan daun unit kusen instalasi titik'.split(' '));
// Ejaan lapangan dan istilah yang sama artinya, disatukan ke satu bentuk.
const SAMA = Object.entries({
  bekisting: 'begesting begisting bekesting bekisting bekisthing formwork', pondasi: 'fondasi pondasi foundation', galian: 'galian penggalian gali menggali excavation', urugan: 'mengurug pengurukan menguruk urugan urukan timbunan pengurugan penimbunan urug urugkan backfill',
  kembali: 'kembali', beton: 'beton cor pengecoran ngecor concrete', tulangan: 'tulangan penulangan pembesian besi baja-tulangan rebar reinforcement', plafon: 'plafond plafon pyan ceiling', gipsum: 'gypsum gipsum gipsun gypsumboard',
  genteng: 'genteng genting', nok: 'nok bubungan bubung', aluminium: 'aluminium alumunium almunium alluminium alummunium allumunium', cat: 'cat pengecatan mengecat cat-catan painting paint', unpolish: 'unpolish unpolished doff matt', polish: 'polish polished glossy glosy', railing: 'railing railling reling', stainless: 'stainless stainlessteel stainlesssteel', urinoir: 'urinoir urinal urinoar', kubikel: 'kubikel cubicle cubical', acian: 'acian pengacian aci', plesteran: 'plesteran plester pemlesteran plastering',
  kloset: 'kloset closet closed klosed wc', kran: 'kran keran', saklar: 'saklar sakelar', wastafel: 'wastafel washtafel washtafle washtafell westafel', lisplang: 'lisplang lisplank listplank', tripleks: 'tripleks triplek triplex multipleks multiplek multiplex plywood teakwood teacwood',
  pelat: 'pelat plat slab dak dag', telapak: 'telapak footplat footpalt foot-plat', ubin: 'ubin tegel', porselen: 'porselen porselin', homogen: 'homogen homogeneous homogenious homogenous granit granite', bata: 'bata batu-bata brick', ringan: 'ringan hebel aac', bening: 'bening polos', permukaan: 'permukaan lahan lokasi', pembumian: 'pembumian arde grounding pentanahan', angkur: 'angkur anker angker', kudakuda: 'kudakuda kap gording', grc: 'grc kalsiboard kalsiplank calsiboard calciboard', sampah: 'sampah', waterproofing: 'waterproofing waterprofing', partisi: 'partisi partition pembatas penyekat', pasir: 'pasir',
  skoning: 'skoning benangan', anstamping: 'anstamping aanstamping aanstampeng', kerikil: 'kerikil split', bongkar: 'bongkar bongkaran pembongkaran', kusen: 'kusen kosen kozen', grendel: 'grendel', papan: 'papan', pembersihan: 'pembersihan striping',
  belah: 'belah kali karang gunung', keramik: 'keramik', dinding: 'dinding tembok wall', lantai: 'lantai floor', pintu: 'pintu door', jendela: 'jendela window', atap: 'atap roof', kolom: 'kolom column', balok: 'balok beam', tanah: 'tanah soil', bouwplank: 'bouwplank bowplank bouwplang bowplang', rangka: 'rangka', plint: 'plint plin', floordrain: 'floordrain', talang: 'talang', geotekstil: 'geotextile geotekstil', engsel: 'engsel', sloof: 'sloof sloef', interior: 'interior dalam', eksterior: 'eksterior exterior luar', exhaust: 'exhaust ekhaust exhause', bjts: 'bjts ulir deform', bjtp: 'bjtp', ganda: 'ganda double dobel', roster: 'roster rooster ruster loster kerawang', spandrel: 'spandrel spandrell',
}).flatMap(([k, d]) => d.split(' ').filter(Boolean).map((x) => [x, k]));
const PETA_SAMA = new Map(SAMA);
const FRASA = [[/kayu lapis/g, 'tripleks'], [/langit\s*-\s*langit( \(plafon\))?/g, 'plafon'], [/\brk\b\.?/g, 'rangka'], [/\bty?pe\s+[a-z]{1,3}\W?\d*(\W?[a-z0-9])?\b(?=[\s,]|$)/g, ' '], [/step\s*nosing/g, 'stepnosing'], [/stainless\s*steel/g, 'stainless'], [/(calcium|calcy|calsi|kalsium)\s*(silica|silikat)?\s*board|serat semen\/grc/g, 'grc'], [/fire\s*(proof|rated|door)/g, 'tahan api'], [/wash\s*bak|kitchen sink|bak cuci piring/g, 'cucipiring'], [/jet (shower|washer)/g, 'jetwasher'], [/mono\s*blok|monoblock/g, ' '], [/spandek|metal menerus/g, 'metalmenerus'], [/aluminium strip|strip aluminium/g, 'aluminium spandrel'], [/kalsiplank/g, 'lisplang grc'], [/kunci(.*?)\bkm\b(\s*\/\s*wc)?/g, 'kunci$1kamar mandi'], [/\bu\s*-?\s*ditch|\bu\s*-?\s*(?=\d{2,3}\b)/g, ' uditch '], [/stop\s*kontak/g, 'stopkontak'], [/floor\s*drain/g, 'floordrain'], [/batu\s+bata/g, 'bata'], [/batu\s+kosong/g, 'anstamping'], [/kuda\s*-?\s*kuda/g, 'kudakuda'], [/ring\s*balk|ring\s*balok/g, 'ringbalk'], [/½|1\/2/g, ' setengah '], [/bata\s+beton/g, 'batako'], [/wire\s*mesh/g, 'wiremesh'], [/septi[ck]\s*tan[kg]k?/g, 'septictank'],
  [/water\s*-?\s*proofing/g, 'waterproofing'], [/closet|closed|kloset/g, 'kloset'], [/bawah (pondasi|lantai|plat)/g, ' '], [/\([^)]*permen[^)]*\([^)]*\)[^)]*\)|\([^)]*permen[^)]*\)/g, ' ']];
/** Mutu beton dalam MPa. Yang tertulis dalam MPa didahulukan: "K-300 (f'c 26,4 MPa)" berarti 26,4. Tanpa itu K-250 = 0,083 × 250. */
export const kekuatan = (s) => {
  const k = /\bk\s*[-.]?\s*(\d{3})\b/.exec(s), f = /(\d+(?:[.,]\d+)?)\s*mpa/.exec(s) || /f'?c'?\s*=?\s*(\d+(?:[.,]\d+)?)/.exec(s), mpa = f && Number(f[1].replace(',', '.'));
  return mpa && (mpa < 100 || !k) ? mpa : k ? Number(k[1]) * 0.083 : null; // "f'c 300 kg/cm2" bukan MPa
};
/** Campuran semen dan pasir: "1 pc : 5 ps" dan "1SP : 5PP" menjadi "1:5" atau "1:2:3". */
const campuran = (s) => { const m = /1\s*(?:sp|pc|semen)?\s*:\s*(\d+)\s*(?:pp|psr|ps|pb|pasir)?(?:\s*:\s*(\d+))?/.exec(s); return m ? `1:${m[1]}${m[2] ? `:${m[2]}` : ''}` : null; };
const ukuran = (s) => [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*[x×/]\s*(\d+(?:[.,]\d+)?)(?!\s*bata)/g)].map((m) => [m[1], m[2]].map((n) => Number(n.replace(',', '.'))).sort((a, b) => a - b).join('x'));

/** Selisih luas ubin terdekat, 0 (hampir sama) sampai 1 (jauh), supaya ukuran terdekat tampil lebih dulu. */
const luas = (u) => u.split('x').reduce((a, b) => a * Number(b), 1) || 1;
const jauhUkuran = (q, x) => Math.min(...q.flatMap((a) => x.map((b) => 1 - Math.min(luas(a), luas(b)) / Math.max(luas(a), luas(b)))));
/** Dinding "1 bata" atau "½ batu": tebalnya 1 atau 0,5; null bila tidak ditulis. */
const tebalBata = (s) => (/(½|1\/2)\s*(bata|batu)/.test(s) ? 0.5 : /tebal\s*1\s*(bata|batu)/.test(s) ? 1 : null);
/** Kedalaman galian dalam meter: "sedalam 2 m" menjadi 2; pada rentang "> 1 m s.d. 2 m" batas atasnya. */
const kedalaman = (s) => { const m = /(?:sedalam|kedalaman|dalam)\s*(?:>\s*)?(?:\d+(?:[.,]\d+)?\s*m?\s*)?(?:s\.?d\.?\s*)?(\d+(?:[.,]\d+)?)\s*m\b/.exec(s); return m ? Number(m[1].replace(',', '.')) : null; };

export const METER = /^m['1]?$/;

/** Kata yang tersambung karena spasinya hilang: "SaklarGanda" menjadi "Saklar Ganda". */
const pisah = (s) => String(s ?? '').replace(/([a-z]{3})([A-Z][a-z-])/g, '$1 $2');
export function kataKunci(teks) {
  let s = ` ${rapikan(pisah(teks))} `;
  for (const [p, g] of FRASA) s = s.replace(p, g);
  const kata = s.replace(/[^a-z0-9-]+/g, ' ').split(' ').map((k) => k.replace(/^-+|-+$/g, '')).filter((k) => (k.length > 2 || ['ac', 'wc', 'tl'].includes(k)) && !/^\d/.test(k) && !/^[pjkfb]\d*$/.test(k) && !ABAIKAN.has(k));
  return new Set(kata.map((k) => PETA_SAMA.get(k) || k));
}
/** Angka bersatuan, misalnya "5 mm" atau "40 Watt", dan jumlahnya "2x18 watt". */
const besaran = (s) => [...s.replace(/(\d) x (?=\d)/g, '$1x').matchAll(/(\d+x)?(\d+(?:[.,]\d+)?)\s*(mm|watt|w|cm)(?!\d|\w)/g)].map((m) => ({ kali: m[1] ? parseInt(m[1], 10) : 1, n: Number(m[2].replace(',', '.')), s: m[3] === 'w' ? 'watt' : m[3] }))
  // Diameter dalam inci; pecahan (1/2", 1 1/2") dilewati supaya tidak terbaca sebagai 2".
  .concat([...s.matchAll(/(?<![\d/.,½¼¾])(\d+(?:[.,]\d+)?)\s*(?:"|”|″|''|inch\b|inci\b|inc\b)/g)].map((m) => ({ kali: 1, n: Number(m[1].replace(',', '.')), s: 'inci' })));
/** 1 sama, 0 tidak bisa dibandingkan, negatif bila satuannya sama tetapi angkanya beda (makin jauh makin kecil). */
function samaBesaran(q, x) {
  let nilai = 0;
  for (const a of q) {
    const lawan = x.filter((b) => b.s === a.s);
    if (!lawan.length) continue;
    const beda = Math.min(...lawan.map((b) => Math.min(1, Math.abs(a.n - b.n) / Math.max(a.n, b.n) + (a.kali === b.kali ? 0 : 0.5))));
    nilai += beda === 0 ? 1 : -beda;
  }
  return Math.max(-1, Math.min(1, nilai));
}
/** Unsur beton yang di RAB ditulis per bagian bangunan, padahal analisisnya per mutu beton. */
const UNSUR = ['kolom', 'sloof', 'balok', 'pelat', 'telapak', 'ringbalk', 'latei', 'tangga', 'neut', 'pondasi', 'meja'];
/** Baca maksud item seperti orang lapangan: "Kolom 30/30 (K250)" per m3 berarti beton K-250; "plesteran tembok" berarti plesteran. */
function tafsir(q, satuan, konteks) {
  const ada = (k) => q.kata.has(k), hapus = (...d) => d.forEach((k) => q.kata.delete(k));
  if (ada('plesteran') || ada('acian')) hapus('dinding', 'bata', 'beton', 'pondasi', 'trasraam');
  else if (ada('dinding') && q.campuran && !['keramik', 'cat', 'ringan', 'batako'].some(ada)) { hapus('trasraam'); q.kata.add('bata'); q.kata.add('merah'); q.kata.add('setengah'); }
  else if (ada('bata') && !['ringan', 'batako'].some(ada)) q.kata.add('merah');
  if (ada('stopkontak')) hapus('tunggal', 'dinding');
  if (ada('acian')) hapus('mortar', 'siap', 'pakai', 'expose');
  if (ada('instalasi') && ['lampu', 'penerangan', 'stopkontak'].some(ada)) { hapus('kabel', 'nym', 'nyy', 'nya', 'penerangan'); if (!ada('stopkontak')) q.kata.add('lampu'); }
  if (ada('tulangan') && ada('bening')) { hapus('bening'); q.kata.add('bjtp'); }
  if (ada('kudakuda')) { if (ada('baja') && ada('ringan')) { hapus('kudakuda'); q.kata.add('rangka'); q.kata.add('atap'); } else hapus('rangka'); }
  if (ada('plafon') && ada('rangka') && ['gipsum', 'grc', 'tripleks'].some(ada)) hapus('rangka', 'hollow', 'galvalum', 'galvanis'); // papannya yang dicari; rangkanya analisis lain
  if (ada('cat') && ada('seng')) { hapus('seng'); q.kata.add('galvanis'); }
  if (ada('pembersihan') && ada('permukaan')) q.kata.add('tanah');
  if (['keramik', 'porselen', 'homogen', 'mozaik'].some(ada)) hapus('ubin', 'bening');
  const m3 = satuanSama(satuan, 'm3'), rabat = m3 && !q.mpa && (ada('rabat') || (ada('lantai') && ada('kerja'))), betonan = rabat || ada('beton') || q.mpa || konteks.has('beton');
  if (rabat) q.mpa = 10; // rabat dan lantai kerja: beton mutu rendah
  if (m3 && betonan && !['bongkar', 'belah', 'pasir', 'bekisting', 'kayu'].some(ada) && (rabat || UNSUR.some(ada) || ada('beton'))) {
    if (!q.mpa && q.campuran === '1:2:3') q.mpa = 14.5; // campuran 1:2:3 kira-kira K-175
    q.kata = new Set(['beton', 'mutu']);
    q.beton = true;
  }
  return q;
}
export const ciri = (teks) => { const s = rapikan(teks); return { kata: kataKunci(teks), angka: new Set((s.replace(/\([^)]*\)/g, ' ').match(/\d+(?:[.,]\d+)?/g) || []).map((n) => Number(n.replace(',', '.')))), mpa: kekuatan(s), campuran: campuran(s), ukuran: ukuran(s), besaran: besaran(s), tebal: tebalBata(s), dalam: kedalaman(s) }; };

/** Tanda sebuah pekerjaan untuk mengingat pilihan pengguna: kata, mutu, campuran, ukuran, angka, dan satuannya harus sama; urutan kata dan ejaan tidak. */
export function tandaItem({ uraian, satuan }) {
  const c = ciri(uraian), urut = (s) => [...s].sort().join(' ');
  return [urut(c.kata), c.mpa ?? '', c.campuran ?? '', urut(c.ukuran), urut(c.angka), rapikan(satuan).replace(/^bh$/, 'buah')].join('|');
}
/** Pilihan pengguna di RAB ini: tanda → kode, yang terakhir menang. */
export const pilihanRab = (rab) => new Map(rab.filter((b) => b.ahsp && !b.otomatis && b.uraian).map((b) => [tandaItem(b), b.ahsp]));

/** Bentuk dasar kasar: imbuhan dibuang, "pengurukan" dan "menguruk" sama-sama "uruk". */
const dasar = (k) => { const d = k.replace(/^(?:meng|peng|mem|pem|men|pen|me|pe|di|ber|ter)(?=[a-z]{4})/, '').replace(/(?:kan|an)$/, ''); return d.length >= 4 ? d : k; };
/** Jarak ejaan paling banyak `batas`: huruf kurang, lebih, berganti, atau bertukar tempat. */
function jarakEjaan(a, b, batas) {
  if (Math.abs(a.length - b.length) > batas) return Infinity;
  let lama = [], kini = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const baru = [i];
    for (let j = 1; j <= b.length; j++) {
      baru[j] = Math.min(kini[j] + 1, baru[j - 1] + 1, kini[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) baru[j] = Math.min(baru[j], lama[j - 2] + 1);
    }
    if (Math.min(...baru) > batas) return Infinity;
    [lama, kini] = [kini, baru];
  }
  return kini[b.length] <= batas ? kini[b.length] : Infinity;
}
/** Kata yang tidak dikenal dicarikan kata terdekat: bentuk dasarnya sama, atau salah ketik satu huruf (dua pada kata panjang). Seri berarti tidak ditebak. */
function perbaiki(kata, kosa) {
  if (kata.length < 6) return null; // kata pendek terlalu mudah tertukar: "puing" bukan "puring"
  const batas = kata.length >= 9 ? 2 : 1, d = dasar(kata);
  let dekat = Infinity, hasil = new Set();
  for (const [k, baku] of kosa) {
    if (k.length < 5) continue;
    const j = d !== kata && d === dasar(k) ? 0 : k[0] === kata[0] ? jarakEjaan(kata, k, batas) : Infinity;
    if (j < dekat) { dekat = j; hasil = new Set([baku]); } else if (j === dekat && j < Infinity) hasil.add(baku);
  }
  return hasil.size === 1 ? [...hasil][0] : null;
}

export function siapkanPadanan(data) {
  const daftar = data.analisis.filter((a) => !a.ragu).map((a) => ({ a, ...ciri(a.nama), pokok: [...kataKunci(a.nama)][0], isi: kataKunci(a.baris.map((b) => b[1]).join(' ')) }));
  const muncul = new Map();
  for (const x of daftar) for (const k of x.kata) muncul.set(k, (muncul.get(k) || 0) + 1);
  const letak = new Map();
  daftar.forEach((x, i) => { for (const k of new Set([...x.kata, ...x.isi])) { if (!letak.has(k)) letak.set(k, []); letak.get(k).push(i); } });
  const kosa = new Map([...PETA_SAMA, ...[...muncul.keys()].map((k) => [k, k])]);
  return { daftar, letak, kosa, ejaan: new Map(), bobot: (k) => Math.log((daftar.length + 1) / ((muncul.get(k) || 0) + 1)) };
}

/**
 * Usulan AHSP untuk satu item.
 * @param judul uraian judul di atasnya, hanya sebagai petunjuk lemah
 * @returns { calon: [{ a, nilai }], status: 'cocok'|'ragu'|'tidak' }; 'cocok' berarti semua cirinya sama dan tidak ada analisis lain yang setara
 */
export function usulkan(padanan, { uraian, satuan }, judul = '', maks = 6) {
  const konteks = kataKunci(judul), q = tafsir(ciri(uraian), satuan, konteks), kurung = kataKunci((uraian.match(/\([^)]*\)/g) || []).join(' ')), { daftar, letak, kosa, ejaan, bobot } = padanan;
  let ditebak = false;
  for (const k of [...q.kata]) if (!letak.has(k) && !TEMPAT.has(k)) {
    if (!ejaan.has(k)) ejaan.set(k, perbaiki(k, kosa));
    if (ejaan.get(k)) { q.kata.delete(k); q.kata.add(ejaan.get(k)); ditebak = true; }
  }
  const berat = [...q.kata].map((k) => [k, (letak.has(k) ? Math.min(bobot(k), 5) : 2.5) * (kurung.has(k) && !q.beton ? 0.3 : 1) * (TEMPAT.has(k) ? 0.3 : 1)]), total = berat.reduce((s, [, w]) => s + w, 0);
  if (!total) return { calon: [], status: 'tidak' };
  const kandidat = new Set(berat.flatMap(([k]) => letak.get(k) || []));
  const mauBongkar = q.kata.has('bongkar') || konteks.has('bongkar'), hasil = [];
  for (const i of kandidat) {
    const x = daftar[i];
    let kena = 0, semua = true;
    for (const [k, w] of berat) if (x.kata.has(k)) kena += w; else { semua = false; if (x.isi.has(k)) kena += w * 0.35; }
    let nilai = kena / total;
    if (nilai < 0.3) continue;
    let lebih = 0, isi = 0;
    for (const k of x.kata) { if (NETRAL.has(k) && !q.kata.has(k)) continue; const w = Math.min(bobot(k), 5); isi += w; if (!q.kata.has(k)) lebih += w * (konteks.has(k) ? 0.4 : 1); }
    nilai -= 0.25 * (lebih / (isi || 1));
    const satuanCocok = satuan ? satuanSama(satuan, x.a.satuan) : null;
    if (satuanCocok === false) nilai -= new RegExp(`^\\d+\\s*${rapikan(x.a.satuan)}$`).test(rapikan(satuan)) ? 0.1 : 0.3; // "10 kg" tetap ditandai berbeda, tetapi pekerjaannya sama
    // "Engsel Pintu" bukan "Pintu P-1": benda di awal nama analisis harus ada di itemnya.
    if (!q.beton && x.pokok && !LETAK.has(x.pokok) && !q.kata.has(x.pokok) && !konteks.has(x.pokok)) nilai -= 0.2;
    const sama = samaBesaran(q.besaran, x.besaran);
    nilai += sama * 0.1;
    let beda = sama < 0;
    if (q.campuran && x.campuran) { if (q.campuran === x.campuran) nilai += 0.15; else { nilai -= 0.15; beda = true; } }
    if (q.mpa && x.mpa) { const d = Math.abs(q.mpa - x.mpa); nilai += d < 1 ? 0.15 - d * 0.03 : -Math.min(0.25, d / 40); if (d >= 1) beda = true; }
    if (q.ukuran.length && x.ukuran.length) { if (q.ukuran.some((u) => x.ukuran.includes(u))) nilai += 0.12; else { nilai -= 0.08 + 0.05 * jauhUkuran(q.ukuran, x.ukuran); beda = true; } }
    if (q.tebal && x.tebal && q.tebal !== x.tebal) { nilai -= 0.2; beda = true; }
    if (q.dalam && x.dalam && q.kata.has('galian')) { if (q.dalam === x.dalam) nilai += 0.1; else { nilai -= 0.1; beda = true; } }
    if (!mauBongkar && x.kata.has('bongkar')) nilai -= 0.4;
    if (q.kata.has('bongkar') && !x.kata.has('bongkar')) nilai -= 0.25;
    if (KHUSUS.some((k) => x.kata.has(k) && !q.kata.has(k))) nilai -= 0.15;
    hasil.push({ a: x.a, nilai, semua, beda, satuanCocok, pasti: semua && !ditebak && !q.beton && satuanCocok === true && !beda && [...q.angka].every((n) => x.angka.has(n)), lebih: lebih / (isi || 1) });
  }
  hasil.sort((p, r) => r.nilai - p.nilai);
  const [satu, dua] = hasil;
  if (!satu || satu.nilai < 0.42) return { calon: hasil.slice(0, 3), status: 'tidak', beton: Boolean(q.beton) };
  // m dan m' dipakai lampiran untuk pekerjaan yang berbeda (pipa di luar dan di dalam gedung), padahal di RAB sering tertukar.
  const tertukar = METER.test(rapikan(satuan)) && hasil.some((x) => x.semua && !x.beda && !x.satuanCocok && METER.test(rapikan(x.a.satuan)) && satu.nilai - x.nilai < 0.45);
  const cocok = satu.pasti && !tertukar && satu.lebih < 0.12 && (!dua || satu.nilai - dua.nilai > 0.04);
  return { calon: hasil.slice(0, maks), status: cocok ? 'cocok' : 'ragu', beton: Boolean(q.beton) };
}
