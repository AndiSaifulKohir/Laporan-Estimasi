# Spesifikasi Laporan-Estimasi

Aplikasi web untuk menyusun **backup volume**, **RAB**, dan **AHSP**. RAB yang selesai dipakai Laporan-Proyek untuk laporan progres. Alamat: `app.asaiko.work/estimate`.

## Kegunaan utama
Kontraktor harus bisa menunjukkan asal setiap harga di RAB. Untuk satu rumah tinggal, misalnya, ia mencari AHSP resmi untuk beton, pembesian, pintu, lantai, atap, dan pekerjaan lainnya. Aplikasi ini membantu menemukan analisa resmi itu dan menyimpan jejaknya di setiap item.

Jejak harga: **item RAB → kode AHSP dan halaman surat edaran → koefisien → harga dasar beserta sumber dan tanggalnya**.

Surat edaran hanya memuat koefisien, bukan rupiah. Harga satuan baru bisa dipertanggungjawabkan bila harga upah, bahan, dan alatnya juga punya sumber.

## Alur kerja
Satu RAB biasanya berisi ratusan item, jadi item dikumpulkan sekaligus dan harga diisi satu kali untuk semuanya.

1. **Impor daftar item** dari berkas `.xlsx`, `.csv`, `.txt`, tempelan, atau diketik satu pekerjaan per baris; ada templat kosong. Kolom dikenali otomatis dan bisa diganti, dan baris yang tidak dimasukkan ditampilkan. Harga di daftar tidak ikut kecuali kolomnya dipilih. Baris bervolume 1 tanpa satuan dan harga dibaca sebagai judul bila polanya ajek di seluruh daftar.
2. **Pastikan AHSP setiap item.** Aplikasi mengusulkan paling banyak enam analisis dengan tanda "Sesuai", "Perlu dipastikan", atau "Tidak ditemukan", dan menunjukkan satuan yang berbeda. Yang "Sesuai" dipasang otomatis sesudah impor (kecuali item yang membawa harga dari daftarnya), bertanda, dan bisa dilepas sekaligus; sisanya ditanyakan satu per satu dan tidak dipakai sebelum pengguna memilihnya. Item tanpa AHSP ditandai "harga sendiri". Baris yang sama di bawah judul yang sama diputuskan sekali; beton, tulangan, dan bekisting diputuskan sekali per unsur bangunan yang disebut judulnya. Mencari dan menambah satu per satu tetap bisa: tombol + di hasil pencarian memasukkan item ke judul yang dipilih tanpa meninggalkan pencarian.
3. **Periksa daftarnya** di RAB: susunan, volume, dan backup volume.
4. **Isi harga dasar.** Setiap upah, bahan, dan alat muncul sekali beserta jumlah item yang memakainya. Harga diketik, diambil dari berkas proyek lama, atau ditempel dari Excel. Yang ditempel hanya dipakai bila nama dan satuannya sama.
5. **Unduh satu berkas `.xlsx`** untuk seluruh proyek.

## Pembagian tugas
| Aplikasi | Memegang |
|---|---|
| Laporan-Estimasi | Volume, analisa harga satuan, dan RAB sampai pekerjaan dimulai |
| Laporan-Proyek | Progres, laporan, dan perubahan kontrak setelah pekerjaan dimulai (CCO/MC) |

Laporan-Proyek menolak Impor RAB biasa setelah kegiatan tercatat. Revisi sesudah itu diimpor sebagai CCO/MC.

## Cakupan
Mencari AHSP resmi didahulukan karena itu kebutuhan utamanya.

1. **Cari AHSP resmi (langkah 2).** Semua analisa Cipta Karya di Lampiran VI SE Dirjen Bina Konstruksi 47/SE/Dk/2026 bisa dicari menurut nama, kode, atau kelompok pekerjaan. Tiap analisa menampilkan koefisien, kode, dan halaman sumber. Harga dasar diisi pengguna; biaya umum dan keuntungan 10%–15% dipilih per proyek.
2. **Volume dan RAB (langkah 3).** Judul maksimal tiga tingkat, lalu item. Item mengambil harga dari AHSP yang dipilih. Harga yang diketik manual tetap boleh, tetapi ditandai "tanpa analisa". Tiap item punya baris hitungan: keterangan, jumlah, panjang, lebar, tinggi, dan tanda tambah atau kurang. Baris juga bisa mengalikan volume item lain (urugan kembali = 0,333 × galian). Pajak ditampilkan di rekap, tarifnya bisa diubah.
   Layar kerjanya seperti lembar kerja: mengetik langsung di sel, berpindah dengan Tab, Enter, dan panah, serta menempel beberapa baris dari Excel. Rumus bebas di sembarang sel tidak termasuk.
3. **Ekspor dan uji (langkah 4).** Satu berkas `.xlsx`, dibuka di Excel dan Google Sheets: sheet rekap, RAB, backup volume, AHSP, dan harga dasar. Rumusnya tetap hidup: volume mengambil dari backup, harga satuan dari AHSP, dan AHSP dari harga dasar. Hanya fungsi yang ada di Excel dan Google Sheets. Halamannya siap cetak bila klien meminta kertas atau PDF; aplikasi sendiri tidak mencetak. Satu analisis juga bisa diunduh sebagai `.xlsx`.
   Sheet RAB di berkas yang sama dibaca Impor RAB Laporan-Proyek.

Belum termasuk: pencocokan otomatis untuk Sumber Daya Air dan Bina Marga; jadwal; penawaran pemasok.

## Mutu data AHSP
2.841 analisis terbaca. 27 di antaranya ditandai "belum diperiksa": 23 lembar perhitungan produktivitas dan 4 analisis yang memakai harga satuan pekerjaan lain. Lima kode ada di daftar lampiran tetapi tidak punya tabel dengan nomor itu, dan 21 analisis bernomor beda antara daftar dan halamannya; aplikasi menampilkan keduanya bila padanannya ketemu.

Bina Marga: 1.101 analisis dari 1.137 kode di daftar isi; 36 kode tidak punya formulir harga. Setiap baris diperiksa (kuantitas × harga contoh = jumlah, lalu jumlah per bagian dan A + B + C), dan koefisiennya dicocokkan dengan pembacaan kedua dari letak huruf. 35 analisis ditandai: jumlah di lampirannya tidak cocok, catatan penyusun tertinggal di tabel, atau kuantitas semennya tidak masuk akal terhadap pasirnya (BM.B.3 sampai BM.B.8, BM.I.191, dan BM.I.192). Komponen "Alat Bantu" Rp0 tidak dimuat; komponen yang kuantitasnya tertulis 0,0000 disebut di catatan analisisnya.

## Aturan data
- Analisa yang tidak terbaca otomatis dengan pasti ditandai "belum diperiksa" dan tidak dipakai sampai dicocokkan dengan PDF.
- Harga dasar dicocokkan dengan **nama dan satuan**. Kerikil per kg dan per m³ adalah dua harga berbeda.
- Setiap harga dasar menyimpan daerah, sumber, dan tanggal. Standar harga pemerintah hanya pembanding menurut SE 47/2026, bukan sumber harga pasar.
- Proyek menyimpan salinan koefisien dan harga yang dipakai. Memperbarui data AHSP tidak mengubah RAB lama.
- Volume dibulatkan 3 desimal, harga satuan dan jumlah 2 desimal.
- Buku kerja AHSP pihak ketiga hanya pembanding. Datanya tidak disalin ke aplikasi.
- Data proyek asli tidak boleh masuk repo, tes, atau tangkapan layar.

## Penyimpanan proyek
Halaman web statis. Data hanya ada di perangkat pengguna dan tidak pernah dikirim ke server. Satu proyek dipegang satu orang; tidak ada kolaborasi di versi pertama.
- **Simpan ke berkas** mengunduh proyek sebagai `.json`. **Buka berkas** melanjutkan pekerjaan dari berkas itu, di perangkat mana pun.
- Isian juga tersimpan otomatis di browser. Aplikasi menandai perubahan yang belum masuk berkas.
- Sebelum berkas menggantikan proyek yang terbuka, aplikasi meminta persetujuan, dan memberi tahu bila berkasnya lebih lama.
- Tanpa login, ini bukan pengaman: siapa pun yang memakai browser yang sama atau memegang berkasnya bisa membuka proyek. Login dan berbagi menyusul bila diperlukan, dengan server dan database.

## Sambungan ke Laporan-Proyek
Tidak ada berkas khusus: Impor RAB membaca sheet RAB dari `.xlsx` biasa dan mengabaikan sheet lain serta kolom AHSP, Sumber, dan Catatan. Harga yang masuk belum termasuk PPN.

Yang bisa salah terbaca disebutkan sesudah mengunduh: item yang belum berharga atau bervolume, judul yang diawali kata seperti "Total" atau "Jumlah", dan lebih dari 20 judul utama. Uraian ganda di judul yang sama diberi akhiran (2) oleh Laporan-Proyek.

Diuji di `tests/impor-laporan-proyek.test.js` dengan kode impor asli Laporan-Proyek. Google Sheets sungguhan belum diuji.

## Tampilan dan teknologi
Mengikuti **Asaiko-Model**: sudah berjalan di `app.asaiko.work`, sudah punya halaman depan dan ruang kerja, dan memakai token warna yang sama dengan asaiko.work.
- HTML, CSS, dan JavaScript tanpa framework; esbuild; Cloudflare Worker dengan rute `/estimate` (halaman depan) dan `/estimate/app` (aplikasi).
- Token dari `assets/css/shared.css` asaiko.work, huruf Inter, tema terang dan gelap, bahasa ID dan EN, CSP ketat.
- Angka di tabel rata kanan dengan lebar digit tetap. Tabel lebar bisa digeser di HP.
- `src/inti/` berisi hitungan murni tanpa DOM dan wajib diberi tes; `src/tampilan/` berisi antarmuka.

## Harga wilayah
- **Provinsi, dimuat:** Pergub Sulawesi Selatan 10/2025 (30 Juni 2025), Lampiran I, tahun anggaran 2026. `data/harga-sulsel-2026.json` disusun `tools/harga/pergub_sulsel.py`: 711 bahan, 9 upah, 70 sewa alat, masing-masing dengan halaman PDF.
- **Kota Makassar, belum dimuat:** Perwali 22/2025. Berkas yang ada hanya batang tubuh 5 halaman, tanpa lampiran harganya, dan pemilik tidak punya lampirannya. Harga Makassar diketik atau ditempel sendiri.

Aturannya:
- Zona 1 terpilih lebih dulu dan bisa diganti; Pergub tidak menjelaskan pembagian daerahnya. Upah dan sewa alat hanya ada untuk Zona 1.
- Hanya harga yang sama nama dan satuannya yang diisi sekaligus, dengan satu tombol. Yang dikonversi (semen dari zak 40 kg, pasir dan kerikil dari m³), berbeda ukuran, tanpa zona, atau berselisih lebih dari 1,5 kali antarzona harus ditekan satu per satu di barisnya.
- Sewa alat per jam tidak diubah menjadi per hari.
- Upah per jam (OJ) = upah harian ÷ jam kerja per hari di proyek itu. Awalnya 7: formulir upah SE 47/2026 menulis "1 Hari = 7 JAM" (Lampiran I hal. 111), dan Lampiran VI hal. 5134 menjelaskannya sebagai 8 jam dengan istirahat paling lama 1 jam. Pergub juga menulis upahnya untuk 7 jam per hari.
- Mengubah jam kerja tidak mengubah koefisien. Analisis per jam menghitungnya dari produksi per jam, dan analisis per hari (OH) memakai upah harian utuh.
- Harga daftar adalah harga tertinggi yang sudah ditambah "perkiraan inflasi, pajak, dan pembulatan ke atas" (Pasal 3 ayat 2). Jenis dan tarif pajaknya tidak disebut.

## PPN
- Harga dasar bertanda "Termasuk PPN" masuk analisis sebesar harga ÷ (1 + tarif). PPN dihitung sekali di rekap. Tarif 0%: harga dipakai utuh.
- Setelan per proyek: harga daftar wilayah sudah atau belum termasuk PPN, awalnya belum (`DAFTAR_PPN_AWAL` di `src/inti/proyek.js`). Berlaku untuk bahan dan sewa alat, juga harga daftar yang masuk kemudian; upah, harga ketikan, dan harga pemasok tidak ikut. Tandanya tetap bisa diubah per harga. Setelannya tertulis di rekap dan di `.xlsx`.
- Tarif awal 11% = 12% × 11/12 (PMK 131/2024); bisa diganti.
- Proyek lama yang harga daftarnya bertanda "Termasuk PPN" totalnya tetap; rekap menyebut harga yang berbeda dari setelan dan menawarkan tombol untuk menyamakannya. Bisa diurungkan.

## Pembandingan dengan RAB contoh
Satu RAB publik (69 item, 14 judul) disusun ulang dengan inti aplikasi di luar repo. Dari 46 item yang perhitungannya tertulis, 44 volumenya sama (selisih paling banyak 0,005). Dua lainnya berbeda di dokumen itu sendiri. Setelah keduanya disamakan, jumlah akhirnya berselisih di bawah Rp3.000 dari Rp548,7 juta, karena pembulatan volume.

## Belum diputuskan
1. **Uji AHSP** dengan RAB asli; contoh publik hanya menguji volume dan jumlah. Berkasnya tidak disimpan di repo karena lisensinya tidak disebut.
