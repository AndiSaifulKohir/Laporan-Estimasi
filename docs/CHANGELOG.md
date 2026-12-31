# Changelog

## Belum dirilis
- **Riwayat versi wajib diisi**: commit dan merge di `development` serta `npm run versi -- rilis` berhenti bila `public/changelog/index.html` belum memuat versi barunya, dengan petunjuk entri yang perlu ditambah.
- **Riwayat versi** di `/estimate/changelog/` (ID | EN), ditautkan dari kaki halaman. Berkasnya `public/changelog/`; versi baru perlu entri baru di sana.
- **Setelan PPN harga daftar** per proyek, di rekap dan di Harga dasar: semua harga daftar Sulawesi Selatan dianggap sudah atau belum termasuk PPN, termasuk yang diisi kemudian. Harga ketikan dan pemasok tidak ikut. Setelannya tertulis di sheet Rekap. Berkas proyek versi 7; versi 1 sampai 6 tetap bisa dibuka.
- Harga daftar Sulawesi Selatan awalnya dianggap belum termasuk PPN: dipakai utuh, dan PPN ditambahkan sekali di rekap. Total proyek lama tidak berubah sampai pengguna menyamakan harganya dengan setelan.
- Impor: judul yang diberi volume 1 tanpa satuan, seperti di daftar tender, dibaca sebagai judul bila polanya ajek; jumlahnya disebutkan sebelum dimasukkan. Nomor yang ditulis di depan uraian ("A.", "1.", "a.") ikut menentukan tingkat judulnya.
- Pencocokan: beton, tulangan, dan bekisting dipisah per unsur bangunan yang tertulis di judulnya, sehingga jawaban untuk kolom tidak lagi terpasang di balok, pelat, atau tangga. Kartunya menyebut semua judul yang terkena.
- Mutu beton yang tertulis dalam MPa menang atas mutu K: "K-300 (f'c 26,4 MPa)" menawarkan 25 dan 28 MPa. Bila tidak ada mutu yang cukup kuat, semuanya ditampilkan.
- Item yang membawa harga dari daftarnya tidak lagi dipasangi AHSP otomatis, supaya harganya tidak hilang dari total.
- Deploy bisa langsung dari `development`, asalkan bersih dan sudah di GitHub; tidak perlu merge ke `main`.

## 0.5.0 (2026-12-25)
- **Kode sumber terbuka** di GitHub (AGPL-3.0). Tautannya ada di menu, bagian Cakupan, dan kaki halaman; masukan juga bisa ditulis di GitHub.
- Tautan `/estimate?...` yang ditambahi kode pelacak tidak lagi berakhir di halaman 404.

## 0.4.0 (2026-12-25)
- Lembar RAB dan tabel yang lebih lebar dari layar memudar di tepinya dan diberi tulisan "Geser ke samping".
- Versi tampil di footer halaman depan. Tombol kembali memakai panah tipis.
- **Tombol masukan** di kepala halaman depan dan aplikasi: email dan WhatsApp yang sama dengan asaiko.work. Pilihan GitHub tampil otomatis sesudah repo dibuka untuk umum. Pesan memuat versi dan halaman, bukan data proyek.

## 0.3.0 (2026-12-25)
- **Jam kerja per hari** per proyek, mulai dari 7 (SE 47/2026, Lampiran I hal. 111). Upah per jam yang berasal dari upah harian ikut dihitung ulang; upah yang diketik, sewa alat, dan koefisien tetap. Di Excel jamnya bisa diubah di sheet Harga Dasar.
- **AHSP Bina Marga** (Lampiran V): 1.101 analisis jalan dan jembatan; kodenya diawali `BM.` dan nomor mata pembayarannya ikut di nama. 35 ditandai belum diperiksa dan tidak dihitung, antara lain pasangan batu DS dan DV yang semennya di lampiran tertulis kurang dari 1 kg per meter. 36 kode daftar isi tidak punya formulir harga di lampiran.
- **AHSP Sumber Daya Air** (Lampiran IV): 1.239 analisis, dipilih lewat **Bidang** di halaman pencarian. 112 di antaranya ditandai belum diperiksa dan tidak dihitung: angka di lampirannya tidak konsisten, atau susunan barisnya tidak terbaca pasti. Analisis informatif diberi keterangan. Pencocokan otomatis dari daftar item tetap untuk Cipta Karya.
- Berkas proyek versi 6; versi 1 sampai 5 tetap bisa dibuka.

## 0.2.0 (2026-12-25)
- **Sheet Disclaimer** di akhir setiap `.xlsx`: asal berkas, versi, tanggal unduh, lampiran AHSP, sumber harga, larangan memperjualbelikan berkas atau templatnya, dan hal yang perlu diperiksa.
- **Penting sebelum dipakai:** penjelasan batas dan tanggung jawab di halaman depan, di bawah tombol unduh RAB, dan di README.
- **Tombol kembali** di kiri logo: halaman depan ke `app.asaiko.work`, halaman lain ke halaman depan.

## 0.1.0 (2026-12-25)
- Kolom No lebih tenang: saat diam hanya nomornya; centang dan titik seret muncul saat baris ditunjuk atau difokus, dan semua centang tampil selama ada pilihan. Judul yang isinya terpilih sebagian bertanda garis. Di layar sentuh selalu tampil. Kotak centang seragam di seluruh aplikasi.
- Lisensi menjadi AGPL-3.0; data pemerintah dan sumbernya disebut terpisah di README.
- Halaman depan untuk `app.asaiko.work/estimate` (ID dan EN), aplikasinya di `/estimate/app`. Alamat lokal `/estimasi/` dialihkan; proyek di browser tetap ada.
- Daftar polos: tulis satu pekerjaan per baris, tempel, atau impor `.txt` dan `.csv` selain `.xlsx`. Satuan dan volume dibaca bila ditulis ("Beton K-250 12,5 m3").
- AHSP dipasang otomatis sesudah impor, hanya untuk item yang nama, satuan, mutu, dan ukurannya persis sama dengan satu analisis. Bertanda **otomatis**, bisa dilihat, diubah, dan dilepas sekaligus.
- Item yang belum pasti ditanyakan satu per satu (mutu, jenis tulangan, bagian bangunan, dan sebagainya) sampai tinggal satu analisis. Jawaban yang sama bisa dipakai untuk item serupa. Tampilan daftar tetap ada.
- Item dikelompokkan ke bagian pekerjaan menurut urutan membangun bila daftarnya tidak berjudul; bila berjudul, hanya atas permintaan.
- Berkas proyek versi 4; versi 1 sampai 3 tetap bisa dibuka.
- Baris RAB seperti lembar kerja: pilih lewat centang atau nomor baris (Shift untuk rentang, Ctrl untuk menambah, judul beserta isinya), klik kanan atau tombol **Baris** untuk menyisipkan item dan judul di atas atau di bawah, menyalin, memotong, menempel, dan menggandakan. Baris yang disalin membawa rincian volume, harga, dan AHSP, juga ke proyek lain, dan bisa ditempel ke Excel.
- Ubah banyak baris sekaligus: pindah ke judul lain, satuan, volume, lepas AHSP, gandakan, hapus. Satu kali urungkan membatalkan semuanya.
- Perbaikan: item baru tidak lagi memakai nomor internal item terhapus yang masih diacu volume lain.
- Sebaris langkah kerja di RAB, pencocokan, dan Harga dasar: item, AHSP, volume, harga, unduh. Jumlah yang belum terisi dibaca dari isi proyek, dan menekannya membuka yang belum selesai. Tidak ada yang dikunci; bisa diringkas.
- Satu unduhan `.xlsx` saja: sheet RAB-nya dibaca langsung oleh Impor RAB Laporan-Proyek. Judul yang akan salah terbaca disebutkan sesudah mengunduh.
- **Rinci** menjadi tombol: saat terbuka terisi warna, panahnya berputar, dan tulisannya **Tutup**.
- RAB: item dan judul diseret lewat kolom No, ke judul mana pun; judul pindah beserta isinya. Dengan papan ketik: Alt + panah atas/bawah. Bisa diurungkan.
- Tombol tingkat judul menjadi **Jadikan subbagian** dan **Keluarkan satu tingkat** (Alt + Shift + panah kanan/kiri); subjudul di dalamnya ikut, dan alasan tampil bila tidak bisa.
- Sheet AHSP dan halaman analisis mengikuti tabel Lampiran VI: No, Uraian, Kode, Satuan, Koefisien, Harga Satuan, Jumlah Harga; bagian A Tenaga Kerja, B Bahan, C Peralatan dengan jumlahnya, lalu D, E, dan F.
- Nomor versi tampil di bagian bawah setiap halaman.
- PPN tidak lagi terhitung dua kali: harga dasar bertanda "Termasuk PPN" dibagi (1 + tarif) sebelum masuk AHSP, lalu PPN dihitung sekali di rekap. Bahan dan sewa alat dari daftar wilayah bertanda sejak awal, upah tidak. Rumusnya ikut di `.xlsx`. Total proyek lama tidak berubah sampai pengguna menekan "Keluarkan PPN dari harga itu".
- Harga dasar: **Hapus semua harga** dan **Ganti sumber harga** (harga lama dan baru dibandingkan dulu, ketikan sendiri dipertahankan, yang tidak ada di sumber baru ditandai). Keduanya bisa diurungkan.
- Berkas proyek versi 3; versi 1 dan 2 tetap bisa dibuka.
- Harga dasar diisi dengan cara yang sama di RAB dan layar Harga dasar: harga wilayah yang sama persis diisi sekaligus, sisanya di barisnya tanpa jendela terpisah. Tempel langsung di sel, sumber berlaku juga bagi harga yang sudah diketik, dan urungkan mencakup harga.
- Tabel RAB: No, Satuan, dan AHSP di tengah, isi baris sejajar. Kolom **Sumber** memuat halaman surat edaran dan rujukan Permen singkat, juga di `.xlsx`; rujukannya tidak lagi menempel di nama item, termasuk di proyek lama yang namanya belum disunting.
- Usulan AHSP mengenali lebih banyak istilah lapangan, imbuhan, dan salah ketik, serta membedakan tebal bata, kedalaman galian, dan diameter inci. Ejaan yang ditebak selalu ditandai ragu.
- Harga wilayah: harga bahan, upah, dan sewa alat Sulawesi Selatan 2026 (dua zona, mulai dari Zona 1) diusulkan untuk harga yang masih kosong; yang meragukan harus dipilih sendiri.
- Pilihan AHSP dari proyek sebelumnya di browser yang sama diusulkan lagi sebagai "Pernah Anda pilih".
- Impor daftar item dari `.xlsx` atau tempelan, templat kosong, dan layar pencocokan AHSP yang harus dipastikan pengguna.
- Spesifikasi satu halaman (`docs/SPESIFIKASI.md`).
- Susunan ekspor RAB untuk Laporan-Proyek (`src/inti/ekspor.js`) beserta uji sambungannya.
- Data 2.841 analisis Cipta Karya dari Lampiran VI SE 47/SE/Dk/2026, lengkap dengan halaman, dan alat penyusunnya (`tools/ahsp/`).
- Halaman pencarian AHSP, harga dasar dengan sumber, tanggal, dan wilayah, serta perhitungan harga satuan dengan biaya umum dan keuntungan 10%–15%.
- Proyek tersimpan otomatis di browser dan bisa disimpan atau dibuka sebagai berkas `.json`.
- `Buka Laporan-Estimasi.cmd`: klik dua kali untuk menjalankan aplikasi dan membukanya di browser.
- Versi otomatis: patch naik tiap commit di `development` (termasuk merge), minor naik saat merge ke `main`, tanpa tag git (`scripts/versi.cjs`).
- RAB dan backup volume seperti lembar kerja: judul sampai tiga tingkat, pindah sel dengan papan ketik, tempel dari Excel, urungkan, rekap dengan PPN.
- Tombol + di hasil pencarian mengumpulkan item ke judul yang dipilih.
- Harga dasar diisi sekali untuk semua item: diketik, dari proyek lama, atau ditempel dari Excel.
- Unduhan `.xlsx` seluruh proyek dengan rumus hidup, `.xlsx` untuk Laporan-Proyek, dan `.xlsx` satu analisis. Tombol cetak dihapus.
- Berkas proyek versi 2; berkas versi 1 tetap bisa dibuka.
