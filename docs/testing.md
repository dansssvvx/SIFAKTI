# SIFAKTI — Dokumentasi Pengujian

## 1. Lapisan Pengujian

| Lapisan | Alat | Lokasi | Cakupan |
|---|---|---|---|
| Unit | Vitest | `server/tests/images.test.js` | Deteksi tipe gambar dari magic bytes (`detectImage`). |
| Integrasi HTTP + database | Vitest + `fetch` + Express in-process | `server/tests/*.test.js` | Route Express asli, middleware, service, Prisma, dan MySQL 8 asli pada database `sifakti_test`; cookie dikelola manual seperti browser. |
| Constraint & seed database | Vitest | `server/tests/db/constraints.test.js`, `server/tests/db/seed.test.js` | `UNIQUE`, `CHECK`, `ON DELETE RESTRICT`, dan sifat idempoten seed. |
| End-to-end browser | Playwright (Chromium) | `e2e/*.spec.js` | Alur pengguna nyata melewati UI Vue hasil build yang disajikan Express pada `http://127.0.0.1:3100` dengan database `sifakti_e2e`. |

Tidak ada mocking database pada pengujian integrasi: setiap test memakai MySQL asli.

## 2. Isolasi Database dan Environment

| Environment | File | Database | Dipakai oleh |
|---|---|---|---|
| Pengembangan/demo | `server/.env` | `sifakti` | `npm run dev:server`, `npm run start -w server` |
| Test Vitest | `server/.env.test` | `sifakti_test` | `npm test` |
| E2E Playwright | `server/.env.e2e` | `sifakti_e2e` | `npm run test:e2e` |

- Ketiga database dibuat oleh `server/prisma/create-databases.sql`; database test/E2E **terpisah** dari database demo sehingga pengujian tidak menghapus data demo.
- `server/vitest.config.js` memuat `server/.env.test`; `server/tests/global-setup.js` menjalankan `prisma generate` dan `prisma migrate deploy` sebelum seluruh suite.
- Setiap file test memanggil `resetDatabase()` (`server/tests/helpers/db.js`) di `beforeEach` untuk mengosongkan tabel dengan urutan aman terhadap FK; `fileParallelism: false` membuat file test berjalan berurutan.
- `npm run test:e2e` menjalankan `scripts/e2e-setup.js` lebih dulu: memuat `server/.env.e2e`, generate client, `prisma migrate deploy`, menghapus `server/storage/e2e-uploads`, mereset seluruh tabel `sifakti_e2e`, lalu menjalankan `seed()`.
- `scripts/e2e-server.js` memuat `server/.env.e2e` dan menjalankan Express dengan `NODE_ENV=test`, `PORT=3100`, `BCRYPT_ROUNDS=4`, `CLIENT_ORIGIN=http://127.0.0.1:3100`, dan `UPLOAD_DIR=./storage/e2e-uploads`; Playwright menyalakan/mematikannya lewat `webServer` (`reuseExistingServer: false`).
- `playwright.config.js` memakai `workers: 1`, `fullyParallel: false`, `retries: 0`, `baseURL: 'http://127.0.0.1:3100'`, `testDir: './e2e'`; browser yang dipakai adalah Chromium bawaan Playwright (tanpa override `channel`).
- Test upload Vitest menulis ke `server/storage/test-uploads`; test E2E ke `server/storage/e2e-uploads`; keduanya diabaikan git.

## 3. Perintah

Jalankan dari root repositori:

```bash
npm test              # Vitest (15 file, 84 tes pada run terakhir)
npm run test:e2e      # build client + reset/seed DB e2e + Playwright (9 tes)
npm run build         # build produksi client
npm run build -w client
```

Prasyarat:

- MySQL berjalan dan ketiga database sudah dibuat (`mysql -u root -p < server/prisma/create-databases.sql`).
- File `server/.env.test` dan `server/.env.e2e` sudah disalin dari contohnya.
- Untuk E2E, browser Playwright terpasang: `npx playwright install chromium` (cukup sekali).

Menjalankan sebagian test:

```bash
# Satu file Vitest (dari server/)
npm test -w server -- tests/auth.test.js

# Satu spec Playwright (setelah build dan setup manual)
npx playwright test e2e/auth.spec.js
```

> `npm run test:e2e -- e2e/auth.spec.js` juga meneruskan argumen ke `playwright test`, tetapi `scripts/e2e-setup.js` tetap mereset database E2E terlebih dahulu.

## 4. Hasil Verifikasi Terakhir

Diobservasi pada **2026-12-23** (Windows, Node.js v22.23.4, MySQL 8.4.9):

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | **15 file test lulus, 84 tes lulus** |
| `npm run test:e2e` | **9 tes Playwright lulus** (6 spec) |
| `npm run build` | Build Vite berhasil |
| `npm run start -w server` + `GET /api/health` | `200 { "status": "ok" }` |
| `GET /` (Accept: text/html) | `200` HTML aplikasi |

## 5. Cakupan per Fitur

Jumlah tes per file dihitung dari test yang didefinisikan (`it`/`test`).

### Backend (Vitest: 15 file, 84 tes)

| Fitur | File | Jumlah | Yang diverifikasi |
|---|---|---|---|
| Health & fallback API | `health.test.js` | 2 | `GET /api/health` 200; route API tak dikenal → envelope `404 NOT_FOUND`. |
| Auth & sesi | `auth.test.js` | 8 | Registrasi selalu `STUDENT` (role diabaikan); email duplikat beda kapitalisasi; password salah/user nonaktif → `401 INVALID_CREDENTIALS`; cookie `httpOnly`+`SameSite=Lax` dan `/auth/me`; tanpa cookie `401`; logout menghapus cookie & token lama tidak berlaku; pemeriksaan `Origin`; rate limiter dinonaktifkan di test. |
| Pengguna (admin) | `users.test.js` | 8 | RBAC non-admin `403`; buat petugas & email duplikat; filter/paginasi tanpa field sensitif; reset password membatalkan cookie & password lama; nonaktifkan/reaktivasi; larangan nonaktifkan diri; dua admin saling menonaktifkan secara konkuren menyisakan satu admin aktif (`LAST_ADMIN`); hanya `name`/`isActive` yang diproses. |
| Kategori | `categories.test.js` | 7 | Auth & baca semua role; mutasi hanya admin; trim/validasi; duplikat case-insensitive; daftar termasuk nonaktif urut nama; update/reactivate/404; soft-delete idempoten. |
| Lokasi | `locations.test.js` | 7 | Auth & baca semua role; mutasi hanya admin; trim/validasi; unik `(building,name)`; daftar termasuk nonaktif urut gedung lalu nama; update/reactivate/404; soft-delete idempoten. |
| Upload gambar | `images.test.js` | 4 | Deteksi PNG/JPEG/WebP dari magic bytes; tolak teks/signature tak dikenal; 415 tanpa meninggalkan file; file > 5 MB → 413 tanpa meninggalkan file. |
| Laporan: buat & detail | `reports-create.test.js` | 6 | Buat laporan dengan PNG/JPEG + update awal + lampiran; tolak foto hilang/berlebih/palsu/MIME palsu/terlalu besar; validasi field & master aktif tanpa file sisa; hanya mahasiswa terautentikasi; detail hanya pemilik/petugas terkait/admin; file tidak terekspos lewat jalur statis publik. |
| Laporan: daftar & edit | `reports-list-edit.test.js` | 5 | Scope daftar/total per role & urutan terbaru; kombinasi filter + validasi query/paginasi; edit hanya pemilik saat `PENDING`; tolak edit non-`PENDING` & bentuk field salah; master nonaktif tetap terlihat tetapi tak bisa dipilih lagi. |
| Workflow admin | `reports-workflow-admin.test.js` | 6 | Verifikasi dengan catatan opsional; tolak dengan alasan wajib & final; verifikasi kedua `409 INVALID_TRANSITION`; dua verifikasi konkuren → satu sukses satu `409`; role/auth/validasi/id tak dikenal; assign hanya ke petugas aktif, tidak bisa dua kali. |
| Workflow petugas | `reports-workflow-officer.test.js` | 6 | Mulai tanpa catatan/foto; catatan + hingga 3 foto pada update start & tolak upload buruk; scope petugas & role; tolak complete sebelum start dan bersihkan file saat transisi gagal; complete wajib catatan 10–1000 + 1–3 foto lalu final; dua complete konkuren hanya satu sukses. |
| Lampiran | `attachments.test.js` | 2 | File disajikan dengan header aman hanya ke pemilik/admin/petugas terkait; respons `404 NOT_FOUND` identik untuk lampiran tak dikenal, di luar scope, dan file hilang di disk. |
| Feedback | `feedback.test.js` | 6 | Feedback pemilik pada laporan selesai tampil di detail; komentar kosong jadi `null` dan boleh tanpa komentar; dua feedback konkuren hanya satu tersimpan; validasi rating/komentar; scope pemilik & auth; tolak laporan belum selesai/tak dikenal. |
| Dashboard | `dashboard.test.js` | 3 | Database kosong → nol, semua status, tanpa kategori; agregasi ter-scope per role; tie-break kategori & wajib auth. |
| Constraint database | `db/constraints.test.js` | 9 | Unique email/kategori/lokasi/feedback/assignment; `CHECK` rating 1–5; `RESTRICT` untuk kategori/lokasi/user yang direferensikan; `sizeBytes > 0`. |
| Seed | `db/seed.test.js` | 1 | Seed dua kali idempoten: 5 user, 8 kategori, 6 lokasi. |

Helper pengujian: `server/tests/helpers/api.js` (HTTP client + cookie jar + `startTestServer`), `auth.js` (login helper), `db.js` (`resetDatabase`), `factories.js` (data uji), `reports.js` (form/multipart laporan), `workflow.js` (alur siap uji).

### End-to-End (Playwright: 6 spec, 9 tes)

| Spec | Tes | Yang diverifikasi di browser |
|---|---|---|
| `e2e/auth.spec.js` | 3 | Registrasi mahasiswa baru → beranda mahasiswa → route `/admin` dialihkan → logout; login tiap akun seed di beranda role-nya; password salah menampilkan alert error dan tetap di `/login`. |
| `e2e/student-reporting.spec.js` | 2 | Login mahasiswa → buat laporan dengan foto bukti → lihat detail → edit laporan `PENDING`; validasi form kosong saat membuat laporan. |
| `e2e/admin-workflow.spec.js` | 1 | Dashboard admin (statistik, grafik status/kategori) → daftar laporan + pencarian → verifikasi → tugaskan petugas → tolak laporan lain dengan alasan. |
| `e2e/master-data.spec.js` | 1 | CRUD kategori (buat/ubah/nonaktif/aktifkan + efek visibilitas di form laporan mahasiswa); lokasi (buat, error duplikat, nonaktif/aktif); pengguna (buat petugas, ubah nama, reset password, nonaktif/aktifkan, tombol nonaktifkan diri dinonaktifkan, login petugas baru dengan password hasil reset). |
| `e2e/officer-workflow.spec.js` | 1 | Daftar tugas petugas hanya berisi laporan ditugaskan kepadanya; mulai penanganan; validasi complete kosong; selesaikan dengan catatan + foto; foto selesai tampil di timeline; laporan petugas lain → `Laporan tidak ditemukan`; logout. |
| `e2e/lifecycle.spec.js` | 1 | Alur penuh: registrasi mahasiswa → buat laporan → admin verifikasi & tugaskan → petugas mulai & selesaikan → mahasiswa login melihat laporan selesai → validasi feedback kosong → kirim feedback 5 bintang + komentar → tampilan `Penilaian Anda` tetap setelah reload tanpa form/radio → mahasiswa lain tidak melihat laporan tersebut. |

Helper & fixture: `e2e/helpers.js` (`login`, `logout`, `uniqueEmail`, `createReportViaApi`, `assignReportViaApi`) dan `e2e/fixtures/bukti.png`.

## 6. Catatan Troubleshooting Pengujian

- **`ECONNREFUSED 127.0.0.1:3306` / `P1001`**: MySQL belum berjalan; nyalakan MySQL lalu ulangi. Pastikan database `sifakti_test` dan `sifakti_e2e` sudah dibuat.
- **`Executable doesn't exist` pada Playwright**: jalankan `npx playwright install chromium`.
- **Port 3100 sudah dipakai**: `webServer` Playwright memakai `reuseExistingServer: false`; hentikan proses lain di port 3100. Server demo di port 3000 tidak bentrok dengan E2E.
- **Kegagalan karena data lama**: jalankan ulang `npm run test:e2e`; skrip `e2e-setup.js` mereset dan men-seed ulang `sifakti_e2e` serta menghapus `server/storage/e2e-uploads`. Untuk Vitest, `resetDatabase()` dipanggil di `beforeEach`.
- **`Cannot find module ... generated/prisma/client.ts`**: generate ulang dengan `npm run db:generate -w server` (dilakukan otomatis oleh global setup Vitest dan skrip E2E).
- **Login di E2E gagal setelah mengubah env**: pastikan `server/.env.e2e` memuat `CLIENT_ORIGIN=http://127.0.0.1:3100` dan `PORT=3100`.
