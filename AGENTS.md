# AGENTS.md — Laporan-Estimasi

Panduan untuk agen AI (Codex, Claude Code, dll.) yang bekerja di repo ini. Rancangan dan cakupan: `docs/SPESIFIKASI.md`. Bahasa UI, pesan, dan dokumen: **Bahasa Indonesia** (UI juga EN).

## Lingkungan pengguna (Windows)
- Pengguna memakai Windows; terminalnya Windows PowerShell 5.1.
- PowerShell 5.1 tidak mengenal `&&`/`||`: tulis perintah per baris, pisahkan dengan `;`, atau pakai opsi seperti `npm <cmd> --prefix <folder>`.
- Path di panduan pakai gaya Windows atau relatif; jangan anggap bash/Unix tersedia.
- Setiap perubahan perilaku/perintah: perbarui panduan di README.md.

## Cabang & versi
- Dua cabang: `development` untuk semua pekerjaan, `main` hanya untuk rilis. Jangan commit langsung ke `main`.
- Setiap commit di `development`, termasuk merge = patch naik otomatis (0.0.1, 0.0.2, ...) lewat hook `.githooks/pre-commit` dan `post-merge` → `scripts/versi.cjs`.
- `npm run versi -- rilis` = tes, minor naik (0.0.x → 0.1.0), merge `--no-ff` ke `main`, `development` disamakan, push. Coba dulu dengan `-- rilis --coba`.
- Jangan membuat atau mengirim tag git; pemilik membuatnya sendiri di GitHub bila perlu.
- Pekerjaan biasa, termasuk yang akan di-deploy, cukup di `development` (patch naik). Deploy bisa dari `main` atau `development`; jangan merge ke `main` hanya untuk deploy.
- Rilis ke `main` (minor naik) hanya untuk fitur yang betul-betul signifikan atau bila commit sudah banyak menumpuk; beri tahu pemilik.
- Merge lewat VS Code atau GitHub tidak menaikkan minor. Rilis tidak men-deploy; deploy tetap atas izin pemilik.
- Sekali per clone: `npm run versi -- pasang`. Jangan ubah versi manual.

## Struktur
- `src/inti/` — fungsi murni tanpa DOM. Perilaku baru wajib diberi tes di `tests/`.
- Repo ini terbuka untuk umum: jangan masukkan path laptop, berkas tanpa lisensi, atau rahasia.
- `src/inti/ekspor.js` — pembulatan dan nomor judul. Sheet RAB di `.xlsx` harus tetap terbaca `apps-script/PembacaRab.html` di Laporan-Proyek (`tests/impor-laporan-proyek.test.js`).
- `src/inti/pindah.js` aturan memindahkan baris RAB; `src/tampilan/seret.js` menyeretnya.
- `src/inti/cari.js` pencarian dan padanan istilah lapangan; `harga.js` harga satuan; `proyek.js` berkas proyek `.json` (format berubah: naikkan `VERSI` dan tetap baca versi lama).
- `src/inti/bacaxlsx.js` pembaca `.xlsx`; `daftar.js` impor daftar item dan usulan AHSP (`usulkan`). Status `cocok` hanya bila semua cirinya sama; ragu lebih baik daripada salah. Hanya `cocok` yang dipasang otomatis sesudah impor.
- `src/inti/bacateks.js` daftar polos dan `.csv`; `tanya.js` (inti dan tampilan) pertanyaan untuk item yang belum pasti; `bagian.js` pengelompokan menurut urutan membangun.
- `src/inti/wilayah.js` padanan harga wilayah ke nama AHSP (`PADANAN`); tanpa alasan ragu hanya bila nama, ukuran, dan satuannya sama.
- `src/inti/rab.js` RAB, volume, tempelan, dan harga yang diperlukan; `hasil.js` isi `.xlsx` (rumus); `xlsx.js` penulis berkasnya. `tests/hasil.test.js` menghitung ulang rumus dengan LibreOffice.
- `src/inti/papan.js` menyalin baris utuh lewat papan klip; `src/tampilan/baris.js` memilih dan mengubah banyak baris; `langkah.js` (inti dan tampilan) baris langkah.
- Layar RAB: gambar ulang lewat `samakan` (tampilan/elemen.js), jangan mengganti elemen saat mengetik.
- `src/app.js` + `src/tampilan/` — antarmuka; teks ID/EN di `teks.js`. `public/` halaman dan gaya; token warna mengikuti asaiko.work.
- `src/inti/bidang.js` — bidang, lampiran, dan berkas datanya; bidang selain Cipta Karya dimuat saat dipilih. Pencocokan otomatis hanya Cipta Karya.
- `data/ahsp-cipta-karya.json`, `data/ahsp-sda.json`, dan `data/ahsp-bina-marga.json` — hasil `tools/ahsp/`. Jangan diubah manual; perbaiki alatnya lalu susun ulang. Begitu pula `data/harga-sulsel-2026.json` (`tools/harga/`).
- `Buka Laporan-Estimasi.cmd` + `scripts/buka.js` — pembuka klik dua kali untuk Windows; `.cmd` wajib CRLF dan ASCII.
- `src/tampilan/masukan.js` tombol masukan; tujuan email dan WhatsApp di `SALURAN`, disamakan dengan asaiko.work.
- `public/index.html` + `src/halaman.js` halaman depan (teks di `tampilan/teks-halaman.js`, gambar dari `scripts/tangkapan.js`, proyek contoh rekaan); `public/app.html` aplikasinya. Klaim di halaman depan harus benar hari ini.
- `server/index.js` Worker `app.asaiko.work/estimate`, juga dipakai server lokal; deploy dari `development` atau `main` bersama pemilik (`scripts/periksa-deploy.js` menolak yang belum di-push).
- `scripts/` build dan server lokal; `server/keamanan.js` header CSP (tanpa skrip atau gaya inline).
- Catat perubahan di `docs/CHANGELOG.md` bagian "Belum dirilis".
- Versi naik: tambah entri ID + EN di `public/changelog/index.html` untuk pengguna (tanpa tanggal, nama klien, fitur khusus admin, atau rincian keamanan). Tes `changelog` memeriksa kedua bahasa dan urutan versinya. Tanpa entri untuk versi baru, commit dan merge di `development` serta `rilis` berhenti (hook); tulis entrinya di commit yang sama, atau di cabang fitur sebelum merge. Perubahan kecil cukup baris "di balik layar".

## Perintah
- `npm test` — wajib lulus sebelum commit. `npm run test:ui` setelah mengubah antarmuka.
- `npm run dev` — http://localhost:8791/estimate/ (halaman depan) dan `/estimate/app` (aplikasi)

## Aturan
- Lisensi AGPL-3.0-only: berkas kode baru diawali baris `© … SPDX-License-Identifier: AGPL-3.0-only`; pustaka baru harus sejalan dengannya. `SUMBER_TERBUKA` di `src/tampilan/kepala.js` menampilkan tautan repositori dan pilihan GitHub di tombol masukan; `false` bila repo ditutup.
- Data proyek asli tidak boleh masuk repo, tes, atau tangkapan layar.
- Harga dasar dicocokkan dengan nama dan satuan.
- Koefisien AHSP hanya dari lampiran resmi SE Dirjen Bina Konstruksi, bukan dari buku kerja pihak ketiga.

## Build Rule

Do not make any changes until you have 95% confidence in what you need to build. Ask me follow-up questions until you reach that confidence.

## Applied Learning

When something fails repeatedly, when user has to re-explain, or when a workaround is found for a platform/tool limitation, add a one-line bullet here. Keep each bullet under 15 words. No explanations. Only add things that will save time in future sessions.

- Lampiran VI: judul subbab 6 salah nomor; judul diikat ke kode analisis.
- Lampiran VI: `1.009` kg kerikil berarti 1009; titik ribuan.
- Lampiran IV: beberapa baris tergabung satu sel; baca letak kata, bukan sel.
- Pembulatan 12 digit merusak total di atas Rp10 miliar; pakai 15 digit.

## Response Style

Answer concisely.
