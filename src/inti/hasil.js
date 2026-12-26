/* © 2026 Andi Saiful Kohir. SPDX-License-Identifier: AGPL-3.0-only */
// Isi berkas .xlsx hasil jadi. Rumusnya berantai: Harga Dasar → AHSP → RAB ← Backup Volume, lalu Rekap.
// Hanya fungsi yang ada di Excel dan Google Sheets. Harga atau volume yang kosong menghasilkan sel kosong, bukan nol.
import { BAGIAN, hitung, tanpaPpn } from './harga.js';
import { EDARAN, lampiranAnalisis } from './bidang.js';
import { lembarPenafian } from './penafian.js';
import { hargaPerlu, UKURAN } from './rab.js';
import { sumberResmi } from './rujukan.js';
import { bedaSetelan } from './wilayah.js';

const g = (gaya, v = null, f) => ({ g: gaya, v, f });
const kepala = (...nama) => nama.map((n) => g('kepala', n));
const atauKosong = (alamat) => `IF(${alamat}="","",${alamat})`;
const NAMA_BAGIAN = { T: ['Tenaga Kerja', 'Jumlah Harga Tenaga Kerja'], B: ['Bahan', 'Jumlah Harga Bahan'], P: ['Peralatan', 'Jumlah Harga Alat'] };
/* Desimal koefisien seperti tertulis di lampiran (1,650), tanpa memotong nilainya. */
const desimal = (b) => Math.min(6, Math.max((/,(\d+)$/.exec(b.tertulis) || ['', ''])[1].length, (String(b.koef).split('.')[1] || '').length));
const PESAN = { putar: 'Volume saling mengacu', hilang: 'Item yang diacu sudah dihapus', negatif: 'Volume di bawah nol' };

/** Sheet AHSP dan Harga Dasar untuk sejumlah analisis. @returns { lembar, hargaAhsp: kode → baris harga satuannya } */
function susunAnalisis(proyek, analisisProyek, kode, letakPajak = null) {
  const analisis = kode.map((k) => hitung(analisisProyek[k], proyek.harga, proyek.persen, proyek.pajak));
  const HARGA0 = 4, letakHarga = new Map();
  for (const h of analisis) for (const b of h.baris) if (b.kunci && !letakHarga.has(b.kunci)) letakHarga.set(b.kunci, { baris: HARGA0 + letakHarga.size, b });

  const adaHarian = [...letakHarga.values()].some(({ b }) => b.data?.harian), jam = adaHarian ? [null, null, null, null, null, g('teks', 'Jam kerja per hari'), g('isianUmum', proyek.jam)] : [];
  const sumberHarga = (d) => (d.harian ? d.sumber.replace(/ ÷ [\d,]+ jam$/, ' ÷ jam kerja (sel H1)') : d.sumber); // jamnya bisa diubah di berkas ini
  const harga = [[g('judul', 'HARGA DASAR'), ...jam], [g('ket', `Ubah harga di kolom kuning; semua sheet lain ikut berubah. "Ya" di kolom G berarti PPN dikeluarkan dulu.${adaHarian ? ' Upah per jam = kolom I ÷ jam kerja di H1.' : ''}`), null, null, null, null, null, g('teks', 'Tarif PPN (%)'), letakPajak ? g('umum', proyek.pajak, letakPajak) : g('isianUmum', proyek.pajak)], kepala('Uraian', 'Satuan', 'Harga (Rp)', 'Sumber', 'Tanggal', 'Wilayah', 'Termasuk PPN', 'Harga dipakai (Rp)', ...(adaHarian ? ['Upah per hari (Rp)'] : [])),
    ...[...letakHarga.values()].map(({ b, baris: r }) => [g('teks', b.namaHarga), g('tengah', b.satuan), b.data?.harian ? g('rupiah', b.data.harga, `IF(I${r}="","",ROUND(I${r}/$H$1,2))`) : g('isian', b.data?.harga), b.data ? g(b.data.sumber ? 'teks' : 'perlu', sumberHarga(b.data) || 'Sumber belum diisi') : g('perlu', 'Harga belum diisi'), g('tengah', b.data?.tanggal), g('teks', b.data?.wilayah), g('tengah', b.data ? (b.data.ppn ? 'Ya' : 'Tidak') : null), g('rupiah', b.data ? tanpaPpn(b.data, proyek.pajak) : null, `IF(C${r}="","",IF(G${r}="Ya",ROUND(C${r}/(1+$H$2/100),2),C${r}))`), ...(b.data?.harian ? [g('isian', b.data.harian)] : [])])];

  /* Susunan tabel mengikuti lampirannya: No, Uraian, Kode, Satuan, Koefisien, Harga Satuan, Jumlah Harga; bagian A sampai F. Kolom H di luar tabel. */
  const ahsp = [[g('judul', 'ANALISIS HARGA SATUAN PEKERJAAN')], [g('ket', `Susunan dan koefisien dari ${EDARAN}. Harga satuan diambil dari sheet Harga Dasar, tanpa PPN.`)],
    [g('grup'), g('grup', 'Biaya Umum dan Keuntungan, 10 sampai 15 (%)'), g('isianUmum', proyek.persen)], []], hargaAhsp = new Map(), gabung = [], tinggi = {};
  kode.forEach((k, n) => {
    const a = analisisProyek[k], h = analisis[n], judul = `${k} ${a.nama}`, jumlah = {};
    const kosong = (berapa, gaya = 'teks') => Array.from({ length: berapa }, () => g(gaya)), lebar = (dari, ke) => gabung.push(`${dari}${ahsp.length}:${ke}${ahsp.length}`);
    ahsp.push([g('namaAnalisis', judul)]);
    lebar('A', 'G');
    tinggi[ahsp.length] = 15.5 * Math.ceil(judul.length / 108); // sel gabungan tidak meninggi sendiri
    ahsp.push([g('ket', `Satuan: ${a.satuan}. Lampiran ${lampiranAnalisis(a)}${a.hal ? ` hal. ${a.hal} (PDF hal. ${a.pdf})` : `, PDF hal. ${a.pdf}`}`)], kepala('No', 'Uraian', 'Kode', 'Satuan', 'Koefisien', 'Harga Satuan (Rp)', 'Jumlah Harga (Rp)'));
    BAGIAN.forEach((bagian, i) => {
      const [nama, jumlahnya] = NAMA_BAGIAN[bagian], isi = h.baris.filter((b) => b.bagian === bagian), awal = ahsp.length + 2;
      ahsp.push([g('tengah', 'ABC'[i]), g('teks', nama), ...kosong(5)]);
      for (const b of isi) {
        const r = ahsp.length + 1, asal = letakHarga.get(b.kunci)?.baris;
        if (b.koef === null) ahsp.push([g('teks'), g('teks', b.nama), ...kosong(5)]);
        else ahsp.push([g('teks'), g(b.sub ? 'anak' : 'teks', b.nama), g('tengah', b.kode), g('tengah', b.satuan), g(`koef${desimal(b)}`, b.koef), g('rupiah', b.data ? tanpaPpn(b.data, proyek.pajak) : null, atauKosong(`'Harga Dasar'!H${asal}`)), g('rupiah', b.jumlah, `IF(F${r}="","",ROUND(E${r}*F${r},2))`),
          g('ket', b.data?.ppn ? 'PPN sudah dikeluarkan' : '', `IF('Harga Dasar'!G${asal}="Ya","PPN sudah dikeluarkan","")`)]);
      }
      const akhir = ahsp.length, lengkap = isi.every((b) => b.koef === null || b.data);
      ahsp.push([g('kananTeks', jumlahnya), ...kosong(5), isi.length ? g('rupiah', lengkap ? h.jumlah[bagian] : null, `IF(COUNT(G${awal}:G${akhir})<COUNT(E${awal}:E${akhir}),"",ROUND(SUM(G${awal}:G${akhir}),2))`) : g('rupiah', 0)]);
      lebar('A', 'F');
      jumlah[bagian] = `G${ahsp.length}`;
    });
    const { T, B, P } = jumlah, r = ahsp.length + 1;
    ahsp.push([g('tengah', 'D'), g('teks', 'Jumlah Harga Tenaga Kerja, Bahan dan Peralatan (A+B+C)'), ...kosong(4), g('rupiah', h.dasar, `IF(OR(${T}="",${B}="",${P}=""),"",ROUND(${T}+${B}+${P},2))`)]);
    lebar('B', 'F');
    ahsp.push([g('tengah', 'E'), g('teks', 'Biaya Umum dan Keuntungan (10% - 15%) x D'), ...kosong(3), g('persenD', proyek.persen, '$C$3'), g('rupiah', h.umum, `IF(G${r}="","",ROUND(G${r}*F${r + 1}/100,2))`)]);
    lebar('B', 'E');
    ahsp.push([g('grupTengah', 'F'), g('grup', 'Harga Satuan Pekerjaan (D+E)'), ...kosong(4, 'grup'), g('grupRupiah', h.total, `IF(G${r}="","",ROUND(G${r}+G${r + 1},2))`)]);
    lebar('B', 'F');
    hargaAhsp.set(k, r + 2);
    ahsp.push([]);
  });
  return { hargaAhsp, dipakai: [...letakHarga.values()].map(({ b }) => b.data).filter(Boolean), lembar: [
    { nama: 'AHSP', kolom: [6, 46, 9, 10, 12, 18, 19, 22], baris: ahsp, gabung, tinggi },
    { nama: 'Harga Dasar', kolom: [52, 10, 18, 34, 13, 24, 19, 19, 19], baris: harga, beku: 3, datar: true },
  ] };
}

/** Satu analisis dari halaman pencarian, dengan rumus yang sama seperti di berkas RAB. */
export function susunSatu(proyek, a, info) {
  const { lembar, dipakai } = susunAnalisis(proyek, { [a.kode]: a }, [a.kode]);
  return [...lembar, lembarPenafian([a], dipakai, info)];
}

/** @param info { versi, tanggal } untuk sheet disclaimer */
export function susunHasil(proyek, hasil, info) {
  const nama = proyek.nama || 'RENCANA ANGGARAN BIAYA', item = hasil.baris.filter((b) => b.jenis === 'item'), menurutId = new Map(hasil.baris.map((b) => [b.id, b]));
  const kodeDipakai = [...new Set(item.map((b) => b.ahsp).filter(Boolean))];
  const { lembar, hargaAhsp, dipakai } = susunAnalisis(proyek, proyek.ahsp, kodeDipakai, `Rekap!C${5 + hasil.baris.filter((b) => b.jenis === 'judul' && b.tingkat === 0).length}`);
  const RAB0 = 4, letakRab = new Map(hasil.baris.map((b, i) => [b.id, RAB0 + i])); // letak dihitung dulu karena sheet saling mengacu

  /* Kode lengkap (A.I.1.2) supaya backup volume mudah dicocokkan dengan RAB. */
  const jalur = [], kodeLengkap = new Map();
  for (const b of hasil.baris) {
    if (b.jenis === 'judul') { jalur.length = Math.min(jalur.length, b.tingkat); jalur.push(b.no); }
    kodeLengkap.set(b.id, b.jenis === 'judul' ? jalur.join('.') : [...jalur, b.no].join('.'));
  }

  const volume = [[g('judul', 'BACKUP VOLUME')], [g('ket', 'Volume = tanda × jumlah × panjang × lebar × tinggi × volume acuan. Kolom kosong tidak ikut dikalikan.')], kepala('No', 'Uraian', '+/−', 'Jumlah', 'Panjang', 'Lebar', 'Tinggi', 'Volume acuan', 'Volume', 'Satuan')], letakVolume = new Map();
  for (const b of item.filter((x) => x.hitung.length)) {
    const atas = volume.length + 1, awal = atas + 1, akhir = atas + b.hitung.length, acuan = [];
    const rusak = b.hitung.some((h) => h.dari !== null && !letakRab.has(h.dari)) || b.vol.galat === 'putar';
    const isi = b.hitung.map((h, i) => {
      const r = awal + i, sumber = h.dari !== null && !rusak;
      if (sumber) acuan.push(`H${r}=""`);
      const asal = h.dari === null ? '' : `volume ${kodeLengkap.get(h.dari) || '?'}`;
      return [g('teks'), g('teks', [h.uraian, asal && (h.uraian ? `(${asal})` : asal)].filter(Boolean).join(' ')), g('tengah', h.tanda), ...UKURAN.map((k) => g('umum', h[k])),
        sumber ? g('volume', menurutId.get(h.dari).vol.nilai, atauKosong(`RAB!D${letakRab.get(h.dari)}`)) : g('umum'),
        rusak ? g('volume') : g('volume', b.vol.baris[i], `IF(${sumber ? `H${r}=""` : `COUNT(D${r}:H${r})=0`},"",ROUND(C${r}*PRODUCT(D${r}:H${r}),6))`), g('teks')];
    });
    const jumlah = `SUM(I${awal}:I${akhir})`, syarat = [`COUNT(I${awal}:I${akhir})=0`, `ROUND(${jumlah},3)<0`, ...acuan].join(',');
    volume.push([g('grup', kodeLengkap.get(b.id)), g('grup', b.uraian), ...Array.from({ length: 6 }, () => g('grup')), rusak ? g('grupVolume') : g('grupVolume', b.vol.nilai, `IF(OR(${syarat}),"",ROUND(${jumlah},3))`), g('grup', b.satuan)], ...isi);
    letakVolume.set(b.id, atas);
  }

  /* Anak langsung tiap judul: rentang item, lalu jumlah subjudul. */
  const anak = new Map([[null, []]]), induk = [];
  for (const b of hasil.baris) {
    const r = letakRab.get(b.id);
    if (b.jenis === 'judul') { while (induk.length && induk.at(-1).tingkat >= b.tingkat) induk.pop(); }
    const daftar = anak.get(induk.at(-1)?.id ?? null);
    if (b.jenis === 'judul') { daftar.push([r, r, true]); anak.set(b.id, []); induk.push(b); }
    else if (daftar.length && !daftar.at(-1)[2] && daftar.at(-1)[1] === r - 1) daftar.at(-1)[1] = r;
    else daftar.push([r, r, false]);
  }
  const jumlahAnak = (id) => { const d = anak.get(id); return d.length ? `ROUND(${d.map(([a, z, j]) => (j ? `F${a}` : `SUM(F${a}:F${z})`)).join('+')},2)` : '0'; };
  const catatan = (b) => (b.vol.galat ? PESAN[b.vol.galat] : b.bedaSatuan ? `Satuan AHSP: ${b.bedaSatuan}` : b.vol.nilai === null ? 'Volume belum diisi' : b.kurang ? 'Harga dasar belum lengkap' : b.hargaSatuan === null ? 'Harga belum diisi' : b.ahsp ? '' : 'Tanpa analisa');
  const sumber = (kode) => { const s = sumberResmi(proyek.ahsp[kode]); return [s.edaran, s.permen].filter(Boolean).join('; '); };
  const rab = [[g('judul', nama)], [g('ket', 'RENCANA ANGGARAN BIAYA')], kepala('No', 'Uraian Pekerjaan', 'Satuan', 'Volume', 'Harga Satuan (Rp)', 'Jumlah Harga (Rp)', 'AHSP', 'Sumber', 'Catatan'),
    ...hasil.baris.map((b, i) => {
      const r = RAB0 + i;
      if (b.jenis === 'judul') return [g('grup', b.no), g('grup', b.uraian), g('grup'), g('grup'), g('grup'), g('grupRupiah', b.jumlah, jumlahAnak(b.id)), g('grup'), g('grup'), g('grup')];
      return [g('tengah', b.no), g('teks', b.uraian), g('tengah', b.satuan),
        letakVolume.has(b.id) ? g('volume', b.vol.nilai, atauKosong(`'Backup Volume'!I${letakVolume.get(b.id)}`)) : g('volume', b.vol.nilai),
        b.ahsp ? g('rupiah', b.hargaSatuan, atauKosong(`AHSP!G${hargaAhsp.get(b.ahsp)}`)) : g('rupiah', b.hargaSatuan),
        g('rupiah', b.jumlah, `IF(OR(D${r}="",E${r}=""),"",ROUND(D${r}*E${r},2))`), g('teks', b.ahsp), g('teks', b.ahsp ? sumber(b.ahsp) : null), g(b.jumlah === null || b.bedaSatuan ? 'perlu' : 'teks', catatan(b))];
    })];
  const total = RAB0 + hasil.baris.length;
  rab.push([g('grup'), g('grup', 'JUMLAH'), g('grup'), g('grup'), g('grup'), g('grupRupiah', hasil.total, jumlahAnak(null)), g('grup'), g('grup'), g('grup')]);

  const utama = hasil.baris.filter((b) => b.jenis === 'judul' && b.tingkat === 0), rekap = [[g('judul', nama)], [g('ket', 'REKAPITULASI')], kepala('No', 'Uraian Pekerjaan', 'Jumlah Harga (Rp)'),
    ...utama.map((b) => [g('tengah', b.no), g('teks', b.uraian), g('rupiah', b.jumlah, `RAB!F${letakRab.get(b.id)}`)])], r = rekap.length + 1;
  rekap.push([g('grup'), g('grup', 'Jumlah tanpa PPN'), g('grupRupiah', hasil.total, `RAB!F${total}`)], [g('teks'), g('teks', 'Tarif PPN efektif (%)'), g('isianUmum', proyek.pajak)],
    [g('teks'), g('teks', 'PPN'), g('rupiah', hasil.ppn, `ROUND(C${r}*C${r + 1}/100,2)`)], [g('grup'), g('grup', 'Total termasuk PPN'), g('grupRupiah', hasil.akhir, `ROUND(C${r}+C${r + 2},2)`)]);
  const beda = bedaSetelan(proyek, hargaPerlu(proyek)).length;
  rekap.push([], [null, g('ket', `Harga daftar Sulawesi Selatan ${proyek.daftarPpn ? 'dianggap sudah termasuk PPN: PPN dikeluarkan dulu dari bahan dan sewa alat' : 'dianggap belum termasuk PPN: dipakai utuh'}${beda ? `, kecuali ${beda} harga yang ditandai berbeda` : ''}. Tanda tiap harga ada di sheet Harga Dasar.`)]);
  if (item.length) rekap.push([], [null, g('ket', 'Item yang belum lengkap dan belum ikut dijumlahkan'), g('umum', hasil.belum, `ROWS(RAB!F${RAB0}:F${total - 1})-COUNT(RAB!F${RAB0}:F${total - 1})`)]);

  return [
    { nama: 'Rekap', kolom: [6, 56, 24], baris: rekap, beku: 3 },
    { nama: 'RAB', kolom: [7, 56, 10, 14, 19, 21, 14, 34, 24], baris: rab, beku: 3, datar: true },
    { nama: 'Backup Volume', kolom: [12, 48, 6, 11, 11, 11, 11, 14, 14, 9], baris: volume, beku: 3, datar: true },
    ...lembar,
    lembarPenafian(kodeDipakai.map((k) => proyek.ahsp[k]), dipakai, info),
  ];
}
