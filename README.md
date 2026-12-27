# SIFAKTI

**SIFAKTI** adalah prototipe akademik sistem informasi pelaporan dan monitoring kerusakan fasilitas untuk Fakultas Teknik Universitas Mataram. Mahasiswa melaporkan kerusakan, admin memverifikasi dan menugaskan petugas, petugas mencatat penanganan sampai selesai, lalu mahasiswa memberikan penilaian.

> **Disclaimer:** Ini adalah prototipe akademik untuk tugas perkuliahan, bukan sistem resmi Universitas Mataram. Aplikasi tidak terintegrasi dengan sistem akademik kampus dan ditujukan untuk demonstrasi lokal.

## Fitur per Peran

| Peran | Fitur |
|---|---|
| **Mahasiswa (STUDENT)** | Registrasi publik (selalu menjadi `STUDENT`), login/logout, ringkasan laporan sendiri, daftar laporan dengan filter status/kategori/lokasi/pencarian dan paginasi, membuat laporan dengan 1–3 foto bukti, mengubah laporan selama status masih `PENDING`, melihat detail dengan stepper status, timeline append-only, dan galeri foto, serta memberi satu umpan balik (rating 1–5 dan komentar opsional) setelah laporan `COMPLETED`. |
| **Petugas (OFFICER)** | Ringkasan tugas sendiri (`Ditugaskan`, `Sedang ditangani`, `Selesai`), daftar tugas yang hanya berisi laporan yang ditugaskan kepadanya, filter tab status dan paginasi, detail tugas, mulai penanganan (`ASSIGNED → IN_PROGRESS`, catatan opsional dan 0–3 foto progres), selesaikan penanganan (`IN_PROGRESS → COMPLETED`, catatan wajib 10–1000 karakter dan 1–3 foto hasil). |
| **Admin (ADMIN)** | Dashboard seluruh laporan dengan kartu statistik dan grafik status/kategori, monitoring semua laporan dengan filter dan pencarian, verifikasi (`PENDING → VERIFIED`), tolak dengan alasan (`PENDING → REJECTED`), tugaskan ke petugas aktif (`VERIFIED → ASSIGNED`), kelola pengguna (buat, ubah nama, aktif/nonaktifkan, reset password), serta kelola kategori dan lokasi (buat, ubah, nonaktifkan/aktifkan kembali). |

Semua peran: otorisasi RBAC dan kepemilikan data ditegakkan di backend (bukan hanya di UI), password di-hash bcrypt, sesi memakai JWT dalam cookie `httpOnly`, histori laporan append-only, dan semua foreign key memakai `ON DELETE RESTRICT`.

Di luar cakupan MVP: reassignment, reopen, penggantian foto bukti, export PDF/CSV, notifikasi, pencarian lanjutan, chat, AI, pembayaran, dan integrasi eksternal.

## Teknologi

- **Frontend:** Vue 3 (`<script setup>`), Vite, Vue Router, Fetch API, CSS murni
- **Backend:** Node.js (ES Modules), Express 5, Prisma 7 (`prisma-client` generator, adapter `@prisma/adapter-mariadb`), `multer`, `jsonwebtoken`, `bcrypt`, `cookie-parser`, `express-rate-limit`, `dotenv`
- **Database:** MySQL 8.4
- **Pengujian:** Vitest (unit + integration HTTP terhadap MySQL asli), Playwright (E2E browser)
- **Persyaratan runtime:** Node.js **22.18+** (diuji pada 22.23.4) dan MySQL 8.x

## Struktur Direktori

```text
.
├─ client/                        Vue 3 + Vite SPA
│  ├─ src/
│  │  ├─ components/              Komponen UI, dashboard, dan laporan
│  │  ├─ layouts/                 AppLayout (shell + sidebar) dan AuthLayout
│  │  ├─ views/                   Halaman per peran (auth, student, officer, admin, reports)
│  │  ├─ router/index.js          Definisi route + guard autentikasi/role
│  │  ├─ stores/auth.js           Store reaktif autentikasi
│  │  ├─ lib/                     api.js (wrapper fetch), status.js, format.js
│  │  └─ styles/main.css          Design system dan styling responsif
│  └─ vite.config.js              Port 5173 + proxy /api ke localhost:3000
├─ server/                        Express 5 API + Prisma
│  ├─ src/
│  │  ├─ modules/                 auth, users, categories, locations, reports, attachments, dashboard
│  │  ├─ middlewares/             auth, error, origin, upload
│  │  ├─ lib/                     prisma, errors, validation, token, password, images
│  │  ├─ config/env.js            Pembacaan dan validasi environment
│  │  ├─ app.js                   Rakit Express, API, dan penyajian client/dist
│  │  └─ server.js                Entry point HTTP server
│  ├─ prisma/
│  │  ├─ schema.prisma            Skema database
│  │  ├─ migrations/              Migrasi SQL (init)
│  │  ├─ seed.js                  Seed akun demo, kategori, lokasi
│  │  └─ create-databases.sql     Membuat 3 database (demo, test, e2e)
│  ├─ tests/                      Vitest (unit, integration HTTP, db)
│  ├─ storage/                    File upload (tidak di-commit)
│  ├─ generated/                  Prisma Client hasil generate (tidak di-commit)
│  └─ .env.example                Contoh konfigurasi
├─ e2e/                           Spesifikasi Playwright, helpers, fixtures
├─ scripts/                       e2e-setup.js dan e2e-server.js
├─ docs/                          Dokumentasi API, database, testing, demo, interview
├─ docs/superpowers/              Spec dan rencana implementasi
├─ playwright.config.js
└─ package.json                   npm workspaces + skrip root
```

## Menyiapkan Database MySQL

1. Pasang MySQL 8.x (misalnya MySQL 8.4) dan pastikan server berjalan di `127.0.0.1:3306`.
2. Buat tiga database menggunakan skrip yang tersedia:

   ```bash
   mysql -u root -p < server/prisma/create-databases.sql
   ```

   Atau jalankan isi `server/prisma/create-databases.sql` lewat MySQL Workbench/klien lain. Skrip membuat `sifakti` (demo/pengembangan), `sifakti_test` (Vitest), dan `sifakti_e2e` (Playwright).

3. Siapkan file environment di direktori `server/`:

   ```bash
   cp server/.env.example server/.env
   cp server/.env.test.example server/.env.test
   cp server/.env.e2e.example server/.env.e2e
   ```

   Di PowerShell gunakan `Copy-Item server/.env.example server/.env` dan seterusnya.
   Sesuaikan `DATABASE_URL` dengan kredensial MySQL lokal Anda (default: `root` / `password` di `127.0.0.1:3306`).
   Ganti `JWT_SECRET` di `server/.env` dengan string acak minimal 32 karakter.

   Jika password MySQL mengandung karakter khusus (`@`, `:`, `/`, `?`, `#`, `%`, `&`, `+`, spasi), **percent-encode** karakter tersebut di `DATABASE_URL`. Contoh: password `p@ss#1` menjadi `p%40ss%231` pada URL. Ini juga berlaku di Windows/PowerShell maupun Command Prompt.

4. Pasang dependensi dari root repositori:

   ```bash
   npm install
   ```

5. Generate Prisma Client, jalankan migrasi, dan isi data seed:

   ```bash
   npm run db:generate -w server
   npm run db:migrate -w server
   npm run db:seed -w server
   ```

   `db:migrate` menjalankan `prisma migrate dev` dan menerapkan migrasi yang sudah ada. Untuk lingkungan yang hanya perlu menerapkan migrasi tanpa membuat migrasi baru, gunakan `npm run db:deploy -w server`.

## Menjalankan Aplikasi

### Cara Cepat Demo (Windows/PowerShell)

Setelah persiapan database, dependensi, `.env`, dan build selesai, cara tercepat saat demo adalah menyalakan MySQL lalu menjalankan server dari root repositori. Matikan MySQL XAMPP terlebih dahulu jika sedang berjalan karena aplikasi memakai MySQL di `127.0.0.1:3306`.

```powershell
$base = 'C:\Users\ASUS\mysql84\SourceDir\PFiles64\MySQL\MySQL Server 8.4'
$data = 'C:\Users\ASUS\mysql84-data'
$argLine = "--basedir=`"$base`" --datadir=`"$data`" --port=3306 --bind-address=127.0.0.1 --log-error=`"$data\mysql-error.log`""

if (-not (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
  Start-Process -FilePath "$base\bin\mysqld.exe" -ArgumentList $argLine -WindowStyle Hidden
  Start-Sleep -Seconds 3
}

npm run start -w server
```

Buka `http://localhost:3000`, lalu login dengan akun di bagian [Akun Demo](#akun-demo-hasil-seed). Tekan `Ctrl+C` untuk menghentikan server.

- Blok `if` di atas melewati langkah start MySQL jika port `3306` sudah listen.
- Jika MySQL terpasang di lokasi lain, sesuaikan `$base` dan `$data` dengan instalasi lokal.
- Jika frontend diubah, jalankan `npm run build -w client` sebelum `npm run start -w server`.
- Jika akun demo perlu dipulihkan, jalankan `npm run db:seed -w server` (seed tidak menghapus laporan yang sudah ada).

### Mode Pengembangan (dua terminal)

Terminal 1 — API Express di `http://localhost:3000`:

```bash
npm run dev:server
```

Terminal 2 — Vite dev server di `http://localhost:5173` (mem-proxy `/api` ke port 3000):

```bash
npm run dev:client
```

Buka `http://localhost:5173`.

### Mode Lokal Produksi (satu origin)

```bash
npm run build -w client
npm run start -w server
```

Buka `http://localhost:3000`. Express menyajikan API di `/api`, aset hasil build dari `client/dist`, dan fallback SPA untuk route Vue.

> Untuk demo lokal lewat HTTP, biarkan `NODE_ENV` tidak diset (default development). Jika `NODE_ENV=production`, cookie sesi diberi atribut `Secure` sehingga browser tidak akan menyimpannya lewat HTTP biasa.

## Akun Demo (hasil seed)

Semua akun memakai password yang sama: `Password123!`

| Email | Nama | Peran |
|---|---|---|
| `admin@sifakti.test` | Admin SIFAKTI | ADMIN |
| `petugas1@sifakti.test` | Petugas Satu | OFFICER |
| `petugas2@sifakti.test` | Petugas Dua | OFFICER |
| `mahasiswa1@sifakti.test` | Mahasiswa Satu | STUDENT |
| `mahasiswa2@sifakti.test` | Mahasiswa Dua | STUDENT |

Seed juga membuat 8 kategori (Listrik, Elektronik, Perabot, Kebersihan, Struktur Bangunan, Jaringan, Pendingin Ruangan, Keamanan) dan 6 lokasi di Gedung A/B/C. Seed bersifat idempoten (menggunakan `upsert`) dan tidak menghapus laporan atau akun lain. Menjalankan seed ulang **memulihkan nama, role, status aktif, dan password** kelima akun demo di atas ke nilai awal (termasuk mengaktifkan kembali akun demo yang dinonaktifkan dan mengganti password yang diubah).

## Pengujian

```bash
npm test            # Vitest: 15 file, 84 tes (unit, integrasi HTTP, constraint DB)
npm run test:e2e    # build client, reset+seed DB e2e, jalankan 9 tes Playwright
npm run build       # build produksi Vite ke client/dist
```

- `npm test` membutuhkan `server/.env.test` dan database `sifakti_test`.
- `npm run test:e2e` membutuhkan `server/.env.e2e`, database `sifakti_e2e`, dan browser Chromium Playwright. Jika browser belum terpasang, jalankan `npx playwright install chromium`.
- Detail cakupan, isolasi database test, dan hasil pengamatan ada di [docs/testing.md](docs/testing.md).

## Dokumentasi

- [docs/api.md](docs/api.md) — referensi seluruh endpoint, autentikasi, error, upload, dan paginasi.
- [docs/database.md](docs/database.md) — ERD, tabel, constraint, indeks, kebijakan hapus, dan catatan transaksi/konkurensi.
- [docs/testing.md](docs/testing.md) — lapisan pengujian, isolasi database, perintah, dan cakupan fitur.
- [docs/demo.md](docs/demo.md) — runbook demonstrasi 5–7 menit dan skenario RBAC negatif.
- [docs/interview.md](docs/interview.md) — pemetaan konsep ke file sumber untuk tanya jawab akademik.

## Troubleshooting Umum

### Koneksi / autentikasi MySQL gagal

- Pastikan MySQL berjalan dan dapat diakses:
  ```bash
  mysqladmin -u root -p ping
  mysql -u root -p -e "SELECT VERSION();"
  ```
- **`P1000 Authentication failed` / `Access denied for user`**: periksa password di `server/.env`, `server/.env.test`, atau `server/.env.e2e`. Jika ada karakter khusus, percent-encode di `DATABASE_URL`. Jika lupa password root, atur ulang dari akun admin MySQL lalu perbarui `.env`:
  ```sql
  ALTER USER 'root'@'localhost' IDENTIFIED BY 'password';
  FLUSH PRIVILEGES;
  ```
- **`P1001 Can't reach database server` / `ECONNREFUSED`**: pastikan layanan MySQL berjalan di port 3306 dan bind ke `127.0.0.1`. Di Windows cek `Get-Service *mysql*` atau `netstat -ano | findstr :3306`. Jika MySQL memakai port lain, ubah port di `DATABASE_URL`.
- **`Unknown database`**: jalankan ulang `mysql -u root -p < server/prisma/create-databases.sql`.
- Pastikan file `.env` berada di direktori `server/` (bukan root) karena skrip workspace berjalan dengan working directory `server/`.

### Prisma / migrasi

- Error `Cannot find module ... generated/prisma/client.ts` atau tipe tidak sinkron: jalankan `npm run db:generate -w server`.
- Jika `migrate dev` mengeluh drift pada database pengembangan: gunakan `npm run db:deploy -w server` untuk menerapkan migrasi yang sudah ada, atau buat database `sifakti` baru. `prisma migrate reset` akan **menghapus seluruh data**.
- Runtime error terkait TypeScript di Prisma Client berarti Node.js lebih lama dari 22.18; perbarui Node.js.

### Login / sesi

- Login selalu kembali ke halaman login padahal kredensial benar: pastikan `NODE_ENV` bukan `production` saat mengakses lewat HTTP lokal (cookie `Secure` tidak dikirim browser pada HTTP), dan pastikan `CLIENT_ORIGIN` memuat origin yang Anda pakai (default `http://localhost:5173,http://localhost:3000`; untuk E2E `http://127.0.0.1:3100`).
- Mutasi (`POST`/`PATCH`/`DELETE`) dari origin lain ditolak `403 FORBIDDEN`; tambahkan origin tersebut ke `CLIENT_ORIGIN` bila memang diperlukan.

### Port / upload

- Port 3000, 5173, 3100, atau 3306 sedang dipakai: hentikan proses yang memakai port tersebut atau ubah `PORT`/konfigurasi terkait.
- Upload ditolak: hanya JPEG/PNG/WebP asli (terdeteksi dari magic bytes), maksimal 5 MB per foto dan maksimal 3 foto per kiriman.
