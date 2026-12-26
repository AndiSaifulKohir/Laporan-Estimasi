# Laporan-Estimasi

Menyusun backup volume, RAB, dan AHSP. RAB-nya diimpor ke Laporan-Proyek.

Alamat: https://app.asaiko.work/estimate. Bisa juga dijalankan di komputer sendiri. Harga Kota Makassar tidak tersedia (lampirannya tidak ada); isi sendiri bila perlu.

Alurnya: **Impor daftar item** (tulis atau tempel satu pekerjaan per baris, atau berkas `.xlsx`, `.csv`, `.txt`; ada templat kosong) → yang persis sama dicocokkan otomatis dan bertanda **otomatis**, sisanya dijawab satu per satu → periksa volume di RAB → isi harga dasar satu kali, langsung di RAB atau di layar **Harga dasar** (tekan **Isi … harga wilayah yang sama persis**, lalu lengkapi sisanya; bisa juga dari proyek lama atau tempelan Excel) → **Unduh RAB (.xlsx)**. Lihat [docs/SPESIFIKASI.md](docs/SPESIFIKASI.md).

Setiap `.xlsx` berakhir dengan sheet **Disclaimer**: berkas dan templatnya tidak boleh diperjualbelikan sebagai produk, tetapi boleh dipakai untuk penawaran, kontrak, dan pekerjaan dengan klien. Ketentuan ini untuk berkas hasilnya; kode aplikasinya tetap berlisensi AGPL-3.0.

Baris langkah di atas RAB menunjukkan yang belum terisi; tekan salah satunya untuk membukanya. Centang berarti terisi, bukan sudah benar.

Mengolah baris RAB: klik nomor baris, atau centang yang muncul saat baris ditunjuk, untuk memilih (Shift untuk rentang, Ctrl untuk menambah), lalu pakai bilah di bawah lembar untuk mengubah semuanya sekaligus. Klik kanan pada baris, atau tombol **Baris**, untuk menyisipkan item atau judul, menyalin, memotong, dan menempel; pintasannya tertulis di menu. Shift + klik kanan membuka menu bawaan browser.

Di RAB, seret nomor baris untuk memindahkan item atau judul beserta isinya (atau Alt + panah atas/bawah). Nomor versi ada di bagian bawah halaman.

Di layar **Harga dasar**: centang **Termasuk PPN** bila harganya sudah memuat PPN (PPN dikeluarkan dulu, lalu dihitung sekali di rekap), **Ganti sumber harga** untuk membandingkan lalu mengganti harga yang sudah terisi, dan **Hapus semua harga** untuk mulai lagi. Bila ada upah per jam (OJ), isi **Jam kerja per hari** sesuai proyek Anda; awalnya 7. Semuanya bisa diurungkan.

## Penting sebelum dipakai
- **Alat bantu, bukan dokumen resmi.** Dibuat sendiri oleh Andi Saiful Kohir; bukan produk Kementerian Pekerjaan Umum atau pemerintah daerah, dan tidak diperiksa atau disahkan oleh mereka.
- **Dokumen resmi yang berlaku.** AHSP dan harga disalin dari PDF resmi dengan bantuan program, jadi bisa ada yang salah baca. Bila berbeda, ikuti dokumen aslinya.
- **Harga wilayah bukan harga pasar.** Harga Sulawesi Selatan adalah harga tertinggi tahun 2026. Awalnya harganya dipakai utuh dan dianggap belum termasuk PPN. Peraturannya menyebut pajak tanpa jenisnya; bila itu PPN, PPN bahan dan alat terhitung dua kali. Ubah dengan centang **Harga daftar Sulawesi Selatan sudah termasuk PPN** di rekap.
- **Keputusan akhir di tangan pemakai.** Periksa lingkup pekerjaan, satuan, volume, dan harga sebelum RAB dipakai untuk penawaran, kontrak, atau pembayaran.
- **Tanpa jaminan.** Sejauh diizinkan hukum, pembuatnya tidak menanggung kerugian yang timbul dari pemakaian aplikasi atau hasilnya. Lihat juga [LICENSE](LICENSE).

## Masukan
Tulis di [GitHub Issues](https://github.com/AndiSaifulKohir/Laporan-Estimasi/issues) (terbaca umum, jadi jangan sertakan data proyek), atau pakai tombol masukan di kanan atas aplikasi untuk email dan WhatsApp.

## Mencoba aplikasi
Perlu Node.js 22 atau lebih baru (unduh LTS dari https://nodejs.org).

**Di Windows:** klik dua kali `Buka Laporan-Estimasi.cmd` di folder ini. Berkas itu mengambil versi terbaru, memasang yang diperlukan saat pertama kali, lalu membuka aplikasi di browser. Biarkan jendela hitamnya terbuka selama memakai aplikasi; menutupnya menghentikan aplikasi. Untuk pintasan di desktop: klik kanan berkas itu, lalu **Kirim ke > Desktop (buat pintasan)**.

**Lewat PowerShell,** jalankan per baris:

```powershell
cd Laporan-Estimasi
npm install
npm run dev
```

Buka http://localhost:8791/estimate/ (halaman depan) atau http://localhost:8791/estimate/app (aplikasi) di browser. Alamat lama `/estimasi/` dialihkan, dan proyek yang tersimpan di browser tetap terbuka. Tekan Ctrl+C di PowerShell untuk berhenti.

- Isian tersimpan otomatis di browser itu saja dan tidak dikirim ke server.
- **Simpan ke berkas** mengunduh proyek sebagai `.json`; **Buka berkas** melanjutkannya, juga di komputer lain.

## Halaman app.asaiko.work/estimate
Commit atau rilis tidak memasang aplikasinya. Pemasangan dilakukan dari `development` (atau `main`), bersama pemilik. Perintahnya menolak bila ada perubahan yang belum di-commit atau belum dikirim ke GitHub:

```powershell
npx wrangler login
npm run deploy
```

Worker `laporan-estimasi` hanya mengambil alamat `app.asaiko.work/estimate`; `/progress/` dan `/model/` tidak berubah. Untuk membatalkan: `npx wrangler delete`. Semua hitungan dan proyek tetap di browser pengguna.

Gambar di halaman depan dibuat dari proyek contoh rekaan. Perbarui dengan `npm run tangkapan` bila tampilan aplikasi berubah.

## Menjalankan tes
Buka PowerShell, lalu jalankan per baris:

```powershell
cd Laporan-Estimasi
npm install
npm test
```

Uji sambungan membaca folder `Laporan-Proyek` di sebelahnya tanpa mengubahnya. Bila folder itu di tempat lain, setel dulu `$env:LAPORAN_PROYEK = "..\folder-lain\Laporan-Proyek"`. Bila tidak ditemukan, uji sambungan dilewati.

Uji di browser memakai Microsoft Edge. Untuk Chrome, setel dulu `$env:UJI_BROWSER = "chrome"`.

```powershell
npm run test:ui
```

## Versi
Setiap commit di `development` menaikkan patch (0.0.1, 0.0.2, ...). Merge ke `main` menaikkan minor (0.1.0, 0.2.0, ...), dan hanya dilakukan untuk pembaruan besar atau bila commit sudah banyak menumpuk. Tag git tidak dibuat; bila perlu, buat sendiri di GitHub. Aktifkan sekali per clone:

```powershell
npm run versi -- pasang
```

- `npm run versi -- status` menampilkan versi kedua cabang.
- `npm run versi -- rilis --coba` menampilkan rencana rilis; tanpa `--coba` rilis dijalankan dan dikirim ke GitHub.

## Data AHSP
`data/ahsp-cipta-karya.json`, `data/ahsp-sda.json`, dan `data/ahsp-bina-marga.json` dibaca dari PDF resmi Lampiran VI (Cipta Karya), Lampiran IV (Sumber Daya Air), dan Lampiran V (Bina Marga) SE Dirjen Bina Konstruksi 47/SE/Dk/2026. PDF-nya tidak disimpan di repo. Untuk menyusun ulang (perlu Python dan `pip install pdfplumber`):

```powershell
python -I tools/ahsp/baca_pdf.py "Lampiran VI.pdf" mentah.json
python -I tools/ahsp/susun.py mentah.json data/ahsp-cipta-karya.json
python -I tools/ahsp/baca_berharga.py "Lampiran IV.pdf" mentah-sda.json
pdftotext -layout "Lampiran IV.pdf" lampiran-iv.txt
python -I tools/ahsp/susun_berharga.py mentah-sda.json lampiran-iv.txt data/ahsp-sda.json
pdftotext -layout "Lampiran V.pdf" lampiran-v.txt
python -I tools/ahsp/susun_bm.py lampiran-v.txt "Lampiran V.pdf" data/ahsp-bina-marga.json
```

## Lisensi
© 2026 Andi Saiful Kohir. Kode, tampilan, dan dokumentasi aplikasi ini berlisensi **GNU Affero General Public License versi 3** (`AGPL-3.0-only`); teks lengkapnya di [LICENSE](LICENSE). Siapa pun boleh memakai, mengubah, dan membagikannya, termasuk untuk usaha, asalkan versi yang dibagikan, atau yang dijalankan sebagai layanan daring, tetap AGPL-3.0 dan kode sumbernya tersedia bagi pemakainya. Tanpa jaminan apa pun.

**Data pemerintah tidak termasuk lisensi itu** dan tidak diklaim sebagai milik pembuat aplikasi:

| Berkas | Sumber |
|---|---|
| `data/ahsp-cipta-karya.json` | Lampiran VI SE Dirjen Bina Konstruksi 47/SE/Dk/2026 |
| `data/ahsp-sda.json` | Lampiran IV SE Dirjen Bina Konstruksi 47/SE/Dk/2026 |
| `data/ahsp-bina-marga.json` | Lampiran V SE Dirjen Bina Konstruksi 47/SE/Dk/2026 |
| `data/harga-sulsel-2026.json` | Lampiran I Peraturan Gubernur Sulawesi Selatan 10/2025 |

Bila berbeda, dokumen resminya yang berlaku.

**Salinan dari repositori lain milik pembuat** (aslinya tetap "Seluruh hak dilindungi"; hanya salinan di sini yang AGPL-3.0): alat versi (`scripts/versi.cjs`, tesnya, dan `.githooks/pre-commit`), server lokal dan build, `scripts/tangkapan.js`, `server/`, gaya dan kerangka halaman (`public/*.css`, `index.html`, kepala halaman), serta `bahasa-init.js`, `theme-init.js`, dan `gulir.js`.

**Pustaka:** aplikasi yang terpasang tidak memuat pustaka, huruf, atau ikon pihak ketiga; hurufnya memakai yang ada di perangkat. Alat di bawah hanya dipakai untuk menyusun dan menguji, tidak disimpan di repo, dan lisensinya sejalan dengan AGPL-3.0: esbuild (MIT), pdfplumber (MIT), playwright-core (Apache-2.0), SheetJS `xlsx` (Apache-2.0).
