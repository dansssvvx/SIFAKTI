# SIFAKTI — Design

Tanggal: 2026-12-23
Status: Disetujui untuk implementasi.

## 1. Intent

SIFAKTI adalah prototipe akademik sistem informasi pelaporan dan monitoring kerusakan fasilitas Fakultas Teknik Universitas Mataram. Aplikasi memungkinkan mahasiswa melaporkan kerusakan, admin memverifikasi dan menugaskan petugas, petugas memperbarui penanganan, dan mahasiswa memantau serta menilai hasilnya.

Ini bukan sistem resmi Universitas Mataram dan tidak terintegrasi dengan sistem akademik kampus.

## 2. Goals, non-goals, anti-goals

**Goals**

- Alur laporan yang dapat dilacak dari `PENDING` sampai `COMPLETED` atau `REJECTED`.
- RBAC dan pembatasan kepemilikan data di backend, bukan hanya di UI.
- Upload foto bukti dan foto penanganan yang aman.
- Dashboard statistik sesuai scope pengguna.
- Dokumentasi, pengujian, dan kode yang dapat dijelaskan dalam demonstrasi akademik.

**Non-goals (MVP)**

- Reassignment laporan, reopen laporan, atau penggantian foto bukti.
- Export PDF/CSV, notifikasi, pencarian lanjutan, chat, AI, pembayaran, atau integrasi eksternal.
- Deployment publik. Target berjalan adalah demonstrasi lokal di laptop pengembang.

**Anti-goals**

- Microservices, abstraksi berlapis tanpa kebutuhan, atau library besar tanpa alasan jelas.
- Mengandalkan penyembunyian menu frontend sebagai kontrol keamanan.
- Menghapus data yang merusak riwayat laporan.

## 3. Constraints

- Stack: Node.js LTS, Express 5, MySQL 8, Prisma 7, Vue 3, Vite, JavaScript ES Modules, JWT, bcrypt, Fetch API, Vitest, Playwright.
- Prisma 7 memakai generator `prisma-client`, adapter `@prisma/adapter-mariadb`, dan driver `mariadb`.
- Dukungan browser: Chrome, Firefox, Edge modern. Lebar minimum 360 px.
- Tidak ada dokumen/rubrik EAS tambahan. Tidak ada target hosting.
- Semua data waktu disimpan UTC dan dikirim sebagai ISO 8601.

## 4. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| Modular monolith, Vue SPA dan Express API satu origin | Deployment lokal sederhana; cookie dan gambar langsung bekerja; modul tetap terpisah | Dipilih |
| SPA dan API origin terpisah dengan Bearer token di `localStorage` | Perlu CORS, penanganan token di frontend, dan URL file khusus | Ditolak |
| Microservices | Tidak sebanding dengan scope akademik | Ditolak |

Library pendukung: `vue-router`, `multer`, `cookie-parser`, `express-rate-limit`, dan `dotenv`. Tidak memakai Pinia, UI kit, library chart, Supertest, atau Zod.

## 5. Architecture

```text
Vue view -> client/src/lib/api.js -> Express route
  -> authenticate -> authorize(role) -> validate/upload
  -> controller -> service (policy + Prisma transaction) -> MySQL
```

- Development: Vite mem-proxy `/api` ke Express.
- Production/lokal: `npm run build -w client`, lalu Express menyajikan `client/dist`, API, dan SPA fallback dari origin yang sama.
- Modul backend per domain: `auth`, `users`, `categories`, `locations`, `reports`, `attachments`, `dashboard`.
- Tidak ada lapisan repository. Service langsung memakai Prisma. Aturan yang mudah diuji diletakkan di fungsi policy murni.
- File upload disimpan di `server/storage/uploads/` dengan nama acak dan hanya dilayani lewat endpoint terautentikasi.
- Frontend memakai reactive auth store sederhana, komponen UI reusable, dan grafik SVG/CSS.

## 6. Database

Enum: `Role = STUDENT | OFFICER | ADMIN`; `ReportStatus = PENDING | VERIFIED | REJECTED | ASSIGNED | IN_PROGRESS | COMPLETED`.

| Model | Field utama | Constraint / relasi |
|---|---|---|
| User | id, name, email, passwordHash, role, isActive, tokenVersion, timestamps | email unik; index `(role, isActive)`; 1-N Report sebagai reporter; 1-N ReportUpdate sebagai aktor; 1-N Assignment sebagai officer dan assignedBy |
| Category | id, name, description?, isActive, timestamps | name unik; index isActive; 1-N Report |
| Location | id, name, building, floor?, description?, isActive, timestamps | unik `(building, name)`; index isActive; 1-N Report |
| Report | id, title, description, status, reporterId, categoryId, locationId, timestamps | FK Restrict; index `(status, createdAt)`, `(reporterId, createdAt)`, categoryId, locationId; 1-0..1 Assignment, 1-N ReportUpdate, 1-0..1 Feedback |
| Assignment | id, reportId, officerId, assignedById, assignedAt | reportId unik; FK Restrict; index officerId |
| ReportUpdate | id, reportId, actorId, fromStatus?, toStatus, note?, createdAt | FK Restrict; index `(reportId, createdAt)`; 1-N Attachment |
| Attachment | id, reportUpdateId, originalName, storedName, mimeType, sizeBytes, createdAt | storedName unik; FK Restrict; sizeBytes > 0 |
| Feedback | id, reportId, rating, comment?, createdAt | reportId unik; FK Restrict; check rating 1..5 |

- Pembuatan laporan dicatat sebagai `ReportUpdate(fromStatus = null, toStatus = PENDING)`.
- Semua foto terikat pada `ReportUpdate`: foto bukti pada update `CREATED`, foto penanganan pada update status terkait.
- Feedback tidak menyimpan `studentId`; pemilik adalah `Report.reporterId`.
- Semua foreign key `ON DELETE RESTRICT`. Tidak ada cascade delete.
- Normalisasi 3NF. Status terkini disimpan di `Report`; riwayat transisi tetap append-only di `ReportUpdate`.

**Kebijakan hapus:** pengguna dan master data dinonaktifkan; laporan tidak dapat dihapus; timeline, lampiran, feedback, dan assignment tidak dapat dihapus lewat API.

## 7. Roles, workflow, and security

**RBAC**

| Kemampuan | Mahasiswa | Petugas | Admin |
|---|---|---|---|
| Registrasi | Ya, role dipaksa STUDENT | - | - |
| Buat laporan | Ya | - | - |
| Lihat daftar/detail | Miliknya | Yang ditugaskan | Semua |
| Edit laporan `PENDING` | Pemilik | - | - |
| Verifikasi/tolak | - | - | Ya |
| Tugaskan | - | - | Ya |
| Mulai/selesaikan | - | Hanya yang ditugaskan | - |
| Feedback | Pemilik, setelah selesai | - | - |
| Kelola pengguna/master | - | - | Ya |
| Dashboard | Scope miliknya | Scope tugasnya | Semua |

**Workflow**

```text
(baru) -> PENDING --verify--> VERIFIED --assign--> ASSIGNED --start--> IN_PROGRESS --complete--> COMPLETED
             \--reject--> REJECTED
```

| Aksi | Transisi | Aktor | Aturan |
|---|---|---|---|
| create | baru -> PENDING | Mahasiswa | 1-3 foto bukti |
| verify | PENDING -> VERIFIED | Admin | note opsional |
| reject | PENDING -> REJECTED | Admin | reason wajib 10-1000 karakter |
| assign | VERIFIED -> ASSIGNED | Admin | officerId harus OFFICER aktif; buat Assignment |
| start | ASSIGNED -> IN_PROGRESS | Petugas yang ditugaskan | note opsional; 0-3 foto |
| complete | IN_PROGRESS -> COMPLETED | Petugas yang ditugaskan | note wajib 10-1000; 1-3 foto |
| edit | tetap PENDING | Pemilik | field metadata saja |

`REJECTED` dan `COMPLETED` final. Transisi tidak valid menghasilkan `409 INVALID_TRANSITION`. Aksi petugas pada laporan yang bukan tugasnya menghasilkan `404`. Aksi dengan role salah menghasilkan `403`.

Perubahan status memakai `updateMany` bersyarat `where: { id, status: from }` di dalam transaksi. Jika `count != 1`, transaksi dibatalkan dengan `409`.

**Auth**

- Registrasi publik selalu membuat `STUDENT`; field role diabaikan/dilarang.
- Password di-hash bcrypt cost 12; panjang 8-72 byte.
- JWT 8 jam, payload `{ sub, role, ver }`, cookie `sifakti_token` dengan `httpOnly`, `sameSite=lax`, `path=/`, `secure` saat production.
- Setiap request terautentikasi memuat user dari database, memeriksa `isActive` dan `tokenVersion`.
- Logout dan reset password menaikkan `tokenVersion`; semua token lama tidak berlaku.
- Request mutasi memeriksa header `Origin` jika ada terhadap allowlist `CLIENT_ORIGIN`.
- Login dibatasi rate limiter; dinonaktifkan saat test.

**Upload**

- JPEG/PNG/WebP, maksimal 5 MB per file, maksimal 3 file per request.
- Tipe file ditentukan dari signature bytes, bukan hanya MIME klien.
- Nama file: UUID + ekstensi. File ditulis sebelum transaksi; jika transaksi gagal, file dihapus.
- Akses file memakai pengecekan akses laporan yang sama.

## 8. API

Base `/api`. Daftar memakai `page` dan `limit` (default 10, maksimal 50). Error:

```json
{ "error": { "code": "INVALID_TRANSITION", "message": "...", "details": {} } }
```

| Method dan path | Akses | Keterangan |
|---|---|---|
| POST `/auth/register` | Publik | `name`, `email`, `password` |
| POST `/auth/login` | Publik | Set cookie JWT |
| POST `/auth/logout` | Auth | Hapus cookie, naikkan tokenVersion |
| GET `/auth/me` | Auth | Profil aktif |
| GET `/users` | Admin | Filter `role`, `isActive`, `q`, paginasi |
| POST `/users` | Admin | `name`, `email`, `password`, `role` |
| PATCH `/users/:id` | Admin | `name?`, `isActive?` |
| POST `/users/:id/reset-password` | Admin | `newPassword` |
| GET `/categories` | Auth | Semua kategori dengan isActive |
| POST `/categories` | Admin | `name`, `description?` |
| PATCH `/categories/:id` | Admin | `name?`, `description?`, `isActive?` |
| DELETE `/categories/:id` | Admin | Nonaktifkan |
| GET `/locations` | Auth | Semua lokasi dengan isActive |
| POST `/locations` | Admin | `name`, `building`, `floor?`, `description?` |
| PATCH `/locations/:id` | Admin | Ubah field atau aktifkan kembali |
| DELETE `/locations/:id` | Admin | Nonaktifkan |
| GET `/reports` | Auth, scope | Filter `status`, `categoryId`, `locationId`, `q`, `page`, `limit` |
| POST `/reports` | Mahasiswa | Multipart: `title`, `description`, `categoryId`, `locationId`, `photos[]` |
| GET `/reports/:id` | Auth, scope | Detail, timeline, assignment, feedback |
| PATCH `/reports/:id` | Pemilik, `PENDING` | `title?`, `description?`, `categoryId?`, `locationId?` |
| POST `/reports/:id/verify` | Admin | `note?` |
| POST `/reports/:id/reject` | Admin | `reason` wajib |
| POST `/reports/:id/assign` | Admin | `officerId`, `note?` |
| POST `/reports/:id/start` | Petugas terkait | Multipart: `note?`, `photos[]?` |
| POST `/reports/:id/complete` | Petugas terkait | Multipart: `note` wajib, `photos[]` 1-3 |
| POST `/reports/:id/feedback` | Pemilik, `COMPLETED` | `rating` 1-5, `comment?` |
| GET `/attachments/:id/file` | Auth, scope | Stream file |
| GET `/dashboard` | Auth, scope | `counts`, `byStatus`, `byCategory` |
| GET `/health` | Publik | `{ "status": "ok" }` |

Validasi: `title` 5-120, `description` 10-2000, note 0-1000, reason 10-1000, comment 0-1000. Email dinormalisasi lowercase dan harus valid. Password 8-72 byte.

Status code: `200`, `201`, `204`, `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `404 NOT_FOUND` (termasuk data di luar scope), `409 CONFLICT`/`INVALID_TRANSITION`, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_FILE_TYPE`, `500 INTERNAL_ERROR`.

Dashboard: `counts = { total, pending, inProgress, completed, rejected }`; `inProgress = VERIFIED + ASSIGNED + IN_PROGRESS`; `byStatus` memuat semua status; `byCategory` memuat nama kategori dan jumlah.

## 9. UI/UX

Karakter: dashboard administratif bersih, modern, minimalis, hierarki jelas, responsif. Font sistem, palet netral dengan satu warna aksen, komponen reusable.

- **Mahasiswa:** ringkasan laporan sendiri, tombol buat laporan, daftar dengan filter, form laporan + upload, detail dengan stepper dan timeline, edit saat PENDING, feedback setelah selesai.
- **Petugas:** ringkasan tugas, daftar tugas saja, detail dengan aksi mulai/selesaikan, catatan dan upload foto.
- **Admin:** dashboard dengan kartu statistik dan grafik, monitoring semua laporan dengan aksi verifikasi/tolak/tugaskan, pengelolaan pengguna, kategori, lokasi.
- Semua halaman memiliki loading, empty, error, dan success state. Navigasi memakai route guard; backend tetap sumber otorisasi.
- Komponen inti: tombol, input, select, textarea, modal, tabel, badge status, pagination, alert, stat card, bar chart, timeline, stepper, upload gambar, image gallery.

## 10. Testing and deployment

- **Vitest:** unit test policy/transisi/validasi; integration test HTTP terhadap Express + MySQL test asli; cookie diuji seperti browser.
- **Playwright:** alur registrasi/login, mahasiswa membuat laporan, admin verifikasi dan menugaskan, petugas menangani sampai selesai, mahasiswa memberi feedback, plus kasus RBAC negatif.
- Test database: `sifakti_test`; E2E database: `sifakti_e2e`. Keduanya terpisah dari database demo `sifakti`.
- Deployment lokal: MySQL 8 lokal, `.env`, migrasi, seed, build client, `npm start`, akses `http://localhost:3000`.
- Dokumentasi: README, API, ERD, pengujian, demo script, dan catatan wawancara kode.

## 11. Default decisions

- Target deployment lokal karena tidak ada target hosting.
- Tidak ada persyaratan EAS tambahan.
- Reassignment, reopen, dan penggantian foto bukti bukan bagian MVP.
- Foto penyelesaian minimal satu dan catatan penyelesaian wajib.
