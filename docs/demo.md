# SIFAKTI — Runbook Demonstrasi (5–7 Menit)

Dokumen ini memandu demonstrasi lokal SIFAKTI dari persiapan sampai skrip presentasi, termasuk pemeriksaan RBAC negatif.

## 1. Persiapan Sebelum Demo

1. Pastikan MySQL berjalan di `127.0.0.1:3306` dan database sudah disiapkan:
   ```bash
   mysql -u root -p < server/prisma/create-databases.sql
   ```
2. Pastikan `server/.env` sudah ada dan mengarah ke database demo `sifakti`.
3. Pasang dependensi, migrasi, dan seed (bila belum):
   ```bash
   npm install
   npm run db:generate -w server
   npm run db:migrate -w server
   npm run db:seed -w server
   ```
4. Build dan jalankan aplikasi satu origin:
   ```bash
   npm run build -w client
   npm run start -w server
   ```
   Buka `http://localhost:3000`.
5. Siapkan file gambar contoh untuk diunggah saat demo: `e2e/fixtures/bukti.png` (atau JPEG/PNG/WebP lain ≤ 5 MB).
6. Pastikan browser dalam keadaan logout (atau buka jendela incognito).
7. Catatan: `npm run db:seed -w server` bersifat idempoten dan memulihkan akun/kategori/lokasi, termasuk **mengembalikan nama, role, status aktif, dan password akun demo** ke nilai awal, tetapi **tidak menghapus laporan lama**. Statistik dashboard akan mengakumulasi laporan dari demo sebelumnya; bila ingin angka mulai dari nol, gunakan database demo yang masih bersih.

## 2. Akun Demo

Semua akun memakai password `Password123!`.

| Peran | Email | Nama |
|---|---|---|
| Mahasiswa | `mahasiswa1@sifakti.test` | Mahasiswa Satu |
| Mahasiswa | `mahasiswa2@sifakti.test` | Mahasiswa Dua |
| Petugas | `petugas1@sifakti.test` | Petugas Satu |
| Petugas | `petugas2@sifakti.test` | Petugas Dua |
| Admin | `admin@sifakti.test` | Admin SIFAKTI |

## 3. Alur Demo

| Waktu | Peran | Langkah |
|---|---|---|
| 0:00–0:30 | – | Perkenalkan SIFAKTI sebagai prototipe akademik pelaporan kerusakan fasilitas; sebutkan stack singkat dan bahwa otorisasi ditegakkan di backend. |
| 0:30–1:45 | Mahasiswa | Login `mahasiswa1@sifakti.test`. Tunjukkan beranda mahasiswa (ringkasan laporan sendiri). Klik **Buat laporan**. Isi **Judul laporan**: `Lampu koridor lantai dua mati`. Isi **Deskripsi**: `Lampu koridor lantai dua mati sejak kemarin sore.` Pilih **Kategori**: `Listrik`; **Lokasi**: `Ruang A101 — Gedung A`; unggah `e2e/fixtures/bukti.png` pada **Foto bukti** (tunjukkan pratinjau). Klik **Kirim laporan**. Di halaman detail tunjukkan badge `Menunggu verifikasi`, stepper status, timeline `Laporan dibuat`, dan foto bukti. (Opsional: klik **Ubah laporan** untuk menunjukkan edit hanya saat `PENDING`.) Catat URL `/laporan/<id>`. Klik **Keluar**. |
| 1:45–3:15 | Admin | Login `admin@sifakti.test`. Di **Dashboard** tunjukkan kartu statistik (Total laporan, Menunggu verifikasi, Dalam proses, Selesai, Ditolak) serta grafik **Laporan per status** dan **Laporan per kategori**. Buka menu **Laporan**, cari judul tadi di **Cari laporan**, klik **Terapkan**, lalu **Lihat detail** pada baris laporan. Klik **Verifikasi** → (opsional isi **Catatan** `Data sesuai`) → **Verifikasi laporan**; tunjukkan badge `Terverifikasi` dan catatan di timeline. Klik **Tugaskan petugas** → pilih **Petugas** `Petugas Satu` → **Tugaskan**; tunjukkan badge `Ditugaskan` dan petugas pada panel detail. |
| 3:15–4:30 | Petugas | Klik **Keluar**, login `petugas1@sifakti.test`. Di halaman **Tugas** tunjukkan tiga kartu ringkasan (`Ditugaskan`, `Sedang ditangani`, `Selesai`), tab filter, dan baris laporan tadi. Klik **Lihat tugas**. Di panel **Aksi penanganan**, klik **Mulai penanganan**, isi **Catatan** `Pengecekan awal` (foto progres opsional), klik **Mulai sekarang**; tunjukkan badge `Sedang ditangani` dan catatan di timeline. Klik **Selesaikan penanganan**. (Opsional: langsung klik **Tandai selesai** untuk memperlihatkan validasi catatan minimal 10 karakter dan foto minimal 1.) Isi **Catatan penyelesaian** `Proyektor sudah diganti, koridor terang kembali`, unggah `e2e/fixtures/bukti.png` pada **Foto hasil penanganan**, klik **Tandai selesai**. Tunjukkan badge `Selesai`, catatan, dan foto hasil di timeline. |
| 4:30–5:30 | Mahasiswa | Klik **Keluar**, login kembali `mahasiswa1@sifakti.test`. Tunjukkan beranda mahasiswa memperlihatkan laporan berstatus selesai. Buka laporan tadi lewat daftar/detail. Pada kartu **Beri penilaian**: (opsional klik **Kirim penilaian** tanpa rating untuk memperlihatkan validasi), pilih **Bintang 5**, isi **Komentar** `Penanganan cepat`, klik **Kirim penilaian**. Tunjukkan kartu berubah menjadi **Penilaian Anda** dengan `5 dari 5` dan komentar; muat ulang halaman untuk membuktikan penilaian tersimpan permanen dan form/radio sudah tidak ada (satu feedback per laporan). |
| 5:30–6:30 | RBAC negatif | Keluar dari mahasiswa1, login `mahasiswa2@sifakti.test`. Buka langsung (ketik di address bar) URL `/laporan/<id>` milik mahasiswa1 dari langkah sebelumnya → backend mengembalikan di luar scope sehingga tampil **Laporan tidak ditemukan**. Lalu coba buka `/admin` → route guard mengalihkan ke `/mahasiswa`. (Opsional di terminal: `curl -i http://localhost:3000/api/users` tanpa cookie → `401 UNAUTHENTICATED`; login sebagai mahasiswa dengan `curl -c cookies.txt ... /api/auth/login` lalu `curl -b cookies.txt -i http://localhost:3000/api/users` → `403 FORBIDDEN`.) Tutup dengan ringkasan bahwa pembatasan berlaku di backend, bukan sekadar menyembunyikan menu. |
| 6:30–7:00 | Admin (opsional) | Jika waktu tersisa, login admin dan tunjukkan menu **Pengguna**, **Kategori**, **Lokasi** untuk memperlihatkan pengelolaan master data (buat/ubah/nonaktifkan/aktifkan kembali, reset password) dan bahwa data master tidak dihapus permanen. |

## 4. Hal yang Ditekankan Saat Menjelaskan

- **RBAC dan kepemilikan data di backend:** mahasiswa hanya melihat laporannya, petugas hanya tugasnya, admin semua; data di luar scope dijawab `404` agar keberadaannya tidak bocor.
- **Alur status terkendali:** `PENDING → VERIFIED → ASSIGNED → IN_PROGRESS → COMPLETED` atau `PENDING → REJECTED`; `REJECTED` dan `COMPLETED` final. Transisi bersamaan diamankan transaksi + `updateMany` bersyarat status (`409 INVALID_TRANSITION`).
- **Keamanan upload:** tipe file dideteksi dari magic bytes (JPEG/PNG/WebP), maksimal 5 MB per file dan 3 file, file tidak disajikan lewat static publik melainkan endpoint terautentikasi.
- **Sesi aman:** password bcrypt, JWT di cookie `httpOnly` `SameSite=Lax`, logout/reset/nonaktifkan menaikkan `tokenVersion`.
- **Riwayat append-only:** semua perubahan status dan foto tercatat di timeline; tidak ada hapus laporan/master data (soft-delete untuk master data, semua FK `ON DELETE RESTRICT`).

## 5. Kontingensi Cepat

- **Laporan tidak muncul di daftar admin:** pastikan filter status kosong; gunakan **Cari laporan** dengan potongan judul unik lalu **Terapkan**.
- **Foto gagal diunggah:** gunakan file JPEG/PNG/WebP asli ≤ 5 MB (mis. `e2e/fixtures/bukti.png`), bukan PDF/teks yang di-rename.
- **Tidak bisa login setelah `npm start`:** pastikan `NODE_ENV` tidak diset `production` saat memakai HTTP lokal (cookie `Secure` tidak dikirim lewat HTTP), dan `server/.env` sudah benar.
- **Port 3000 dipakai:** hentikan proses lain atau ubah `PORT` di `server/.env` (dan sesuaikan `CLIENT_ORIGIN` bila memakai port baru; build client tetap same-origin).
- **Ingin mengulang penilaian:** feedback tidak dapat diubah/dihapus; gunakan laporan baru untuk demo berikutnya.
