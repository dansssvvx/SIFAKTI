# SIFAKTI — Dokumentasi API

Dokumen ini menjelaskan seluruh endpoint yang diimplementasikan di `server/src/modules/**/*.routes.js` dan dirangkai di `server/src/app.js`.

## 1. Gambaran Umum

- **Base URL:** `/api` pada origin aplikasi yang sama.
  - Pengembangan: browser membuka `http://localhost:5173`, Vite mem-proxy `/api` ke `http://localhost:3000`.
  - Lokal produksi: `http://localhost:3000` (Express menyajikan API dan `client/dist`).
- **Format:** JSON untuk request/response non-file. Semua waktu adalah ISO 8601 dalam UTC.
- **Autentikasi:** cookie sesi `sifakti_token` (bukan Bearer token). Browser mengirim otomatis karena request bersifat same-origin (`credentials: 'same-origin'` di `client/src/lib/api.js`).
- **Envelope sukses:**
  - Daftar: `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }` (khusus laporan dan pengguna) atau `{ "data": [...] }` (kategori dan lokasi, tanpa paginasi).
  - Resource tunggal: `{ "report": {...} }`, `{ "category": {...} }`, `{ "location": {...} }`, `{ "user": {...} }`, `{ "feedback": {...} }`.
  - Autentikasi: `{ "user": {...} }`.
  - Dashboard: `{ "counts": {...}, "byStatus": [...], "byCategory": [...] }`.
  - `204 No Content` tidak memiliki body.

### Envelope error

Semua error API (kecuali file yang sudah mulai dikirim) memakai bentuk:

```json
{
  "error": {
    "code": "INVALID_TRANSITION",
    "message": "Laporan tidak dapat diubah dari status PENDING ke ASSIGNED",
    "details": { "field": "photos" }
  }
}
```

`details` hanya ada bila error membawa detail; untuk error validasi, `details.field` menunjuk field yang bermasalah.

## 2. Autentikasi, Sesi, dan Keamanan Request

- **Registrasi publik** (`POST /api/auth/register`) selalu membuat `STUDENT`; field `role` dari body diabaikan.
- **Password:** minimal 8 byte dan maksimal 72 byte, di-hash bcrypt (cost 12; cost 4 saat `NODE_ENV=test`).
- **Login:** memverifikasi email + password terhadap hash; user nonaktif dan kredensial salah sama-sama menghasilkan `401 INVALID_CREDENTIALS` dengan pesan generik `Email atau password salah`.
- **JWT:** payload `{ sub, role, ver }`, ditandatangani `JWT_SECRET` (wajib ≥ 32 karakter), kedaluwarsa 8 jam.
- **Cookie `sifakti_token`:** `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=8 jam`; atribut `Secure` hanya saat `NODE_ENV=production`.
- **Validasi sesi setiap request:** middleware `authenticate` memverifikasi JWT, memuat user dari database, lalu menolak dengan `401 UNAUTHENTICATED` jika user tidak ada, `isActive = false`, atau `tokenVersion` di database berbeda dari `ver` di token.
- **Invalidasi sesi:** `logout`, reset password, dan penonaktifan user menaikkan `tokenVersion`, sehingga semua token lama langsung tidak berlaku. Reaktivasi tidak mengembalikan token lama.
- **Rate limit login:** 20 permintaan per IP per 15 menit → `429 TOO_MANY_REQUESTS`; limiter dinonaktifkan saat `NODE_ENV=test`.
- **Pemeriksaan Origin:** untuk `/api` dengan method `POST`, `PUT`, `PATCH`, atau `DELETE`, bila header `Origin` ada dan tidak termasuk daftar `CLIENT_ORIGIN`, request ditolak `403 FORBIDDEN` (`Origin tidak diizinkan`). Bila header `Origin` tidak ada (mis. `curl`), pemeriksaan dilewati.
- **Password hash, `tokenVersion`, dan `storedName` file tidak pernah dikirim di response.**

## 3. Kode Status dan Kode Error

| Status | `error.code` | Kapan muncul |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Field tidak valid, JSON rusak (`Invalid JSON body`), upload ditolak multer (selain ukuran), atau `details.field` tertentu. |
| `400` | `INVALID_OFFICER` | `assign` dengan `officerId` yang bukan `OFFICER` aktif (`details.field = "officerId"`). |
| `401` | `UNAUTHENTICATED` | Tidak ada cookie, token tidak valid/kedaluwarsa, user nonaktif, atau `tokenVersion` tidak cocok. |
| `401` | `INVALID_CREDENTIALS` | Email/password salah atau akun nonaktif saat login. |
| `403` | `FORBIDDEN` | Role tidak diizinkan (RBAC) atau `Origin` tidak diizinkan. |
| `404` | `NOT_FOUND` | Endpoint API tidak dikenal, resource pengguna/kategori/lokasi/lampiran tidak ditemukan, file lampiran hilang di disk, atau lampiran berada di luar scope pemanggil (respons lampiran dibuat identik). |
| `404` | `REPORT_NOT_FOUND` | Laporan tidak ada, berada di luar scope pemanggil, atau aksi petugas pada laporan yang bukan ditugaskan kepadanya. Pesan: `Laporan tidak ditemukan`. |
| `409` | `EMAIL_TAKEN` | Email sudah terdaftar (`details.field = "email"`). |
| `409` | `CATEGORY_NAME_TAKEN` | Nama kategori sudah ada, tidak peka huruf besar/kecil (`details.field = "name"`). |
| `409` | `LOCATION_EXISTS` | Pasangan `building` + `name` sudah ada (`details.field = "name"`). |
| `409` | `SELF_DEACTIVATION` | Admin mencoba menonaktifkan akunnya sendiri. |
| `409` | `LAST_ADMIN` | Menonaktifkan admin aktif terakhir. |
| `409` | `INVALID_TRANSITION` | Status laporan tidak sesuai transisi yang diminta, termasuk percobaan kedua pada transisi yang sama dan edit laporan non-`PENDING`. |
| `409` | `REPORT_NOT_COMPLETED` | Memberi umpan balik pada laporan yang belum `COMPLETED`. |
| `409` | `FEEDBACK_EXISTS` | Laporan sudah memiliki umpan balik. |
| `413` | `FILE_TOO_LARGE` | Salah satu file melebihi 5 MB (`Ukuran file terlalu besar. Maksimal 5 MB per foto.`). |
| `415` | `UNSUPPORTED_FILE_TYPE` | Isi file bukan JPEG/PNG/WebP asli (`details.field = "photos"`). |
| `429` | `TOO_MANY_REQUESTS` | Rate limit login terlampaui. |
| `500` | `INTERNAL_ERROR` | Error tak terduga (`Terjadi kesalahan pada server`). |

## 4. Validasi Umum

- **String wajib** (`requireString`): harus string, di-trim, panjang karakter antara `min` dan `max`.
- **String opsional** (`optionalString`): `undefined`/`null`/string kosong setelah trim menjadi `null`; string lain di-trim dan maksimal `max` karakter.
- **ID** (`positiveInt`): bilangan bulat positif; number JSON atau string digit (mis. dari query/multipart) diterima.
- **Paginasi:** `page` default `1`, `limit` default `10`, keduanya bilangan bulat positif; `limit > 50` → `400` (`field: "limit"`, pesan `limit maksimal 50`). `meta.totalPages = ceil(total / limit)`.
- **Email:** di-trim, di-lowercase, maksimal 255 karakter, harus cocok `^[^\s@]+@[^\s@]+\.[^\s@]+$`.

### Aturan field per fitur

| Konteks | Field | Aturan |
|---|---|---|
| Nama (user) | `name` | Wajib, 1–100 karakter. |
| Registrasi | `name`, `email`, `password` | `name` seperti di atas; `password` string 8–72 byte (`Password minimal 8 karakter` / `Password maksimal 72 byte`, `field: "password"`). |
| Buat user (admin) | `name`, `email`, `password`, `role` | Semua wajib; `role` ∈ `STUDENT`, `OFFICER`, `ADMIN`. |
| Update user | `name?`, `isActive?` | `isActive` harus boolean; minimal satu field yang diizinkan; field lain diabaikan jika ada `name`/`isActive`. |
| Reset password | `newPassword` | Wajib, 8–72 byte. |
| Kategori | `name`, `description?` | `name` wajib 2–100 karakter; `description` opsional maks 255; `isActive` boolean hanya saat update. |
| Lokasi | `name`, `building`, `floor?`, `description?` | `name` dan `building` wajib 2–100 karakter; `floor` opsional maks 20; `description` opsional maks 255; `isActive` boolean hanya saat update. |
| Buat laporan | `title`, `description`, `categoryId`, `locationId`, `photos` | `title` 5–120; `description` 10–2000; ID harus kategori/lokasi **aktif**; 1–3 foto. |
| Edit laporan | `title?`, `description?`, `categoryId?`, `locationId?` | Minimal satu field; batas sama dengan buat laporan; kategori/lokasi pengganti harus aktif. |
| Verifikasi | `note?` | Opsional, maks 1000. |
| Tolak | `reason` | Wajib, 10–1000. Disimpan sebagai `note` pada update. |
| Tugaskan | `officerId`, `note?` | `officerId` wajib bilangan bulat positif; `note` opsional maks 1000. |
| Mulai penanganan | `note?`, `photos[]` | `note` opsional maks 1000; 0–3 foto. |
| Selesaikan penanganan | `note`, `photos[]` | `note` wajib 10–1000; 1–3 foto. |
| Umpan balik | `rating`, `comment?` | `rating` wajib number JSON bulat 1–5 (`Rating harus berupa bilangan bulat 1 sampai 5`, `field: "rating"`); `comment` opsional maks 1000. |

## 5. Upload dan Penyajian Lampiran

- Endpoint multipart: `POST /api/reports`, `POST /api/reports/:id/start`, `POST /api/reports/:id/complete`.
- Middleware `uploadPhotos` (`server/src/middlewares/upload.js`) memakai `multer` dengan `memoryStorage`:
  - nama field file: `photos` (maksimal 3 file per request);
  - ukuran maksimal per file: **5 MB**;
  - maksimal 20 field teks dan 1 MB per field teks.
- Tipe file dideteksi dari **magic bytes**, bukan `Content-Type` klien: PNG (`89 50 4E 47 0D 0A 1A 0A`), JPEG (`FF D8 FF`), WebP (`RIFF....WEBP`).
- Nama simpan: UUID + ekstensi sesuai tipe (`server/storage/uploads` atau `UPLOAD_DIR`), metadata disimpan di tabel `Attachment`.
- File ditulis **sebelum** transaksi database. Jika transaksi/transisi gagal, file yang sudah ditulis dihapus kembali.
- Error upload:
  - melebihi 5 MB → `413 FILE_TOO_LARGE`;
  - error multer lain (mis. terlalu banyak file/field) → `400 VALIDATION_ERROR` (`Unggahan foto tidak valid`);
  - terlalu sedikit/terlalu banyak file menurut aturan endpoint → `400 VALIDATION_ERROR` dengan `details.field = "photos"` (`Minimal N foto harus diunggah` / `Maksimal N foto dapat diunggah`);
  - file bukan gambar didukung → `415 UNSUPPORTED_FILE_TYPE` dengan `details.field = "photos"`.
- Lampiran **tidak** disajikan lewat static file publik; hanya lewat `GET /api/attachments/:id/file` yang memeriksa autentikasi dan akses ke laporan induk.

## 6. Referensi Endpoint

Semua path di bawah relatif terhadap `/api`. Kolom **Akses** menunjukkan syarat autentikasi/role; aturan kepemilikan objek dijelaskan di tiap bagian.

### 6.1 Health

| Method & Path | Akses | Body | Response |
|---|---|---|---|
| `GET /health` | Publik | – | `200 { "status": "ok" }` |

### 6.2 Auth

| Method & Path | Akses | Body | Response |
|---|---|---|---|
| `POST /auth/register` | Publik | `{ name, email, password }` | `201 { user }` |
| `POST /auth/login` | Publik (rate limit) | `{ email, password }` | `200 { user }` + `Set-Cookie: sifakti_token=...` |
| `POST /auth/logout` | Auth | – | `204` tanpa body; menghapus cookie dan menaikkan `tokenVersion` |
| `GET /auth/me` | Auth | – | `200 { user }` |

`user` untuk register/login berisi `{ id, name, email, role, isActive, createdAt }`; untuk `/auth/me` berisi `{ id, name, email, role, isActive }`.

- Register dengan email sudah terdaftar (termasuk beda kapitalisasi) → `409 EMAIL_TAKEN`.
- Login gagal → `401 INVALID_CREDENTIALS`.
- `/auth/me` tanpa cookie/token tidak valid → `401 UNAUTHENTICATED`.

### 6.3 Pengguna (Admin)

Semua endpoint pengguna membutuhkan `ADMIN`; role lain → `403 FORBIDDEN`.

| Method & Path | Body / Query | Response |
|---|---|---|
| `GET /users` | Query: `role?`, `isActive?`, `q?`, `page?`, `limit?` | `200 { data, meta }` |
| `POST /users` | `{ name, email, password, role }` | `201 { user }` |
| `PATCH /users/:id` | `{ name?, isActive? }` (hanya field ini yang diproses) | `200 { user }` |
| `POST /users/:id/reset-password` | `{ newPassword }` | `204` tanpa body |

- `GET /users`: `role` harus salah satu enum; `isActive` harus `"true"` atau `"false"` (query string); `q` mencocokkan `name` atau `email` (`contains`); urut `createdAt DESC, id DESC`; `user` berisi `{ id, name, email, role, isActive, createdAt }` (tanpa `passwordHash`/`tokenVersion`).
- `POST /users`: email unik → duplikat `409 EMAIL_TAKEN`.
- `PATCH /users/:id`:
  - `:id` tidak ada → `404 NOT_FOUND` (`Pengguna tidak ditemukan`);
  - menonaktifkan diri sendiri (`isActive: false` untuk `req.user.id`) → `409 SELF_DEACTIVATION`;
  - menonaktifkan admin aktif terakhir → `409 LAST_ADMIN`;
  - menonaktifkan user aktif menaikkan `tokenVersion` (cookie lama batal); reaktivasi hanya mengubah `isActive`.
- `POST /users/:id/reset-password`: `newPassword` wajib 8–72 byte; user tidak ada → `404 NOT_FOUND`; password diganti dan `tokenVersion` dinaikkan.

### 6.4 Kategori

Semua endpoint membutuhkan autentikasi. Membaca boleh semua role; mutasi hanya `ADMIN`.

| Method & Path | Akses | Body | Response |
|---|---|---|---|
| `GET /categories` | Auth | – | `200 { data }` |
| `POST /categories` | ADMIN | `{ name, description? }` | `201 { category }` |
| `PATCH /categories/:id` | ADMIN | `{ name?, description?, isActive? }` | `200 { category }` |
| `DELETE /categories/:id` | ADMIN | – | `204` tanpa body |

- `GET /categories` mengembalikan **semua** kategori (termasuk `isActive: false`), urut `name ASC`, tanpa paginasi.
- `category` berisi `{ id, name, description, isActive, createdAt, updatedAt }`.
- `PATCH` menerima subset field yang diizinkan (minimal satu); `name` duplikat → `409 CATEGORY_NAME_TAKEN`; id tidak ada → `404 NOT_FOUND` (`Kategori tidak ditemukan`).
- `DELETE` melakukan **soft-delete** (`isActive = false`), idempoten untuk baris yang sudah nonaktif; id tidak ada → `404 NOT_FOUND`.
- Kategori nonaktif tetap tampil di daftar dan riwayat laporan lama, tetapi tidak bisa dipilih untuk laporan baru/edit.

### 6.5 Lokasi

Semua endpoint membutuhkan autentikasi. Membaca boleh semua role; mutasi hanya `ADMIN`.

| Method & Path | Akses | Body | Response |
|---|---|---|---|
| `GET /locations` | Auth | – | `200 { data }` |
| `POST /locations` | ADMIN | `{ name, building, floor?, description? }` | `201 { location }` |
| `PATCH /locations/:id` | ADMIN | `{ name?, building?, floor?, description?, isActive? }` | `200 { location }` |
| `DELETE /locations/:id` | ADMIN | – | `204` tanpa body |

- `GET /locations` mengembalikan semua lokasi (termasuk nonaktif), urut `building ASC, name ASC`, tanpa paginasi.
- `location` berisi `{ id, name, building, floor, description, isActive, createdAt, updatedAt }`.
- Keunikan `(building, name)`; duplikat → `409 LOCATION_EXISTS` (`details.field = "name"`, pesan `Lokasi pada gedung tersebut sudah terdaftar`). Nama yang sama di gedung berbeda diperbolehkan.
- `DELETE` melakukan soft-delete (`isActive = false`), idempoten bila sudah nonaktif; id tidak ada → `404 NOT_FOUND`.

### 6.6 Laporan

Semua endpoint laporan membutuhkan autentikasi. Scope baca:

| Role | Data yang dapat dibaca |
|---|---|
| `STUDENT` | Hanya laporan dengan `reporterId = user.id`. |
| `OFFICER` | Hanya laporan yang memiliki `Assignment.officerId = user.id`. |
| `ADMIN` | Semua laporan. |

Laporan di luar scope mengembalikan `404 REPORT_NOT_FOUND`. Lampiran di luar scope mengembalikan `404 NOT_FOUND` dengan respons yang sama persis seperti lampiran yang tidak ada, bukan `403`, agar keberadaan data tidak bocor.

#### Bentuk objek `report` (detail)

```json
{
  "id": 1,
  "title": "Lampu koridor lantai dua mati",
  "description": "Lampu koridor lantai dua mati sejak kemarin sore.",
  "status": "PENDING",
  "reporterId": 4,
  "categoryId": 1,
  "locationId": 1,
  "createdAt": "2026-12-23T07:00:00.000Z",
  "updatedAt": "2026-12-23T07:00:00.000Z",
  "reporter": { "id": 4, "name": "Mahasiswa Satu" },
  "category": { "id": 1, "name": "Listrik", "isActive": true },
  "location": { "id": 1, "name": "Ruang A101", "building": "Gedung A", "floor": null, "isActive": true },
  "assignment": {
    "id": 1,
    "officerId": 2,
    "assignedAt": "2026-12-23T07:05:00.000Z",
    "officer": { "id": 2, "name": "Petugas Satu" }
  },
  "feedback": { "id": 1, "rating": 5, "comment": "Penanganan cepat", "createdAt": "2026-12-23T07:30:00.000Z" },
  "updates": [
    {
      "id": 1,
      "fromStatus": null,
      "toStatus": "PENDING",
      "note": null,
      "createdAt": "2026-12-23T07:00:00.000Z",
      "actor": { "id": 4, "name": "Mahasiswa Satu", "role": "STUDENT" },
      "attachments": [
        {
          "id": 1,
          "originalName": "bukti.png",
          "mimeType": "image/png",
          "sizeBytes": 12345,
          "createdAt": "2026-12-23T07:00:00.000Z",
          "url": "/api/attachments/1/file"
        }
      ]
    }
  ]
}
```

`assignment` dan `feedback` bernilai `null` bila belum ada. `updates` diurutkan `createdAt ASC, id ASC`; `attachments` di tiap update diurutkan `id ASC`, dan `storedName` tidak pernah disertakan.

#### Bentuk baris daftar laporan

`data[]` pada `GET /reports` berisi:

```json
{
  "id": 1,
  "title": "Lampu koridor lantai dua mati",
  "status": "PENDING",
  "createdAt": "...",
  "updatedAt": "...",
  "category": { "id": 1, "name": "Listrik", "isActive": true },
  "location": { "id": 1, "name": "Ruang A101", "building": "Gedung A", "floor": null, "isActive": true },
  "reporter": { "id": 4, "name": "Mahasiswa Satu" },
  "assignment": null
}
```

Bila sudah ditugaskan, `assignment` berisi `{ id, assignedAt, officer: { id, name } }` (tanpa `officerId` pada daftar).

#### Endpoint

| Method & Path | Akses | Body / Query | Response |
|---|---|---|---|
| `GET /reports` | Auth, ter-scope | Query: `status?`, `categoryId?`, `locationId?`, `q?`, `page?`, `limit?` | `200 { data, meta }` |
| `POST /reports` | STUDENT | Multipart: `title`, `description`, `categoryId`, `locationId`, `photos` (1–3) | `201 { report }` |
| `GET /reports/:id` | Auth, ter-scope | – | `200 { report }` |
| `PATCH /reports/:id` | STUDENT pemilik, status `PENDING` | JSON `{ title?, description?, categoryId?, locationId? }` | `200 { report }` |
| `POST /reports/:id/verify` | ADMIN | `{ note? }` | `200 { report }` |
| `POST /reports/:id/reject` | ADMIN | `{ reason }` | `200 { report }` |
| `POST /reports/:id/assign` | ADMIN | `{ officerId, note? }` | `200 { report }` |
| `POST /reports/:id/start` | OFFICER yang ditugaskan | Multipart: `note?`, `photos` (0–3) | `200 { report }` |
| `POST /reports/:id/complete` | OFFICER yang ditugaskan | Multipart: `note`, `photos` (1–3) | `200 { report }` |
| `POST /reports/:id/feedback` | STUDENT pemilik, status `COMPLETED` | `{ rating, comment? }` | `201 { feedback }` |

Detail perilaku:

- **`GET /reports`:** filter digabung dengan scope role; `status` harus salah satu enum (`PENDING`, `VERIFIED`, `REJECTED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`); `categoryId`/`locationId` bilangan bulat positif; `q` di-trim dan mencari pada `title` atau `description`; urut `createdAt DESC, id DESC`. `meta = { page, limit, total, totalPages }`.
- **`POST /reports`:** membuat `Report` berstatus `PENDING` sekaligus `ReportUpdate` pertama (`fromStatus: null`, `toStatus: "PENDING"`) beserta lampiran foto bukti dalam satu transaksi. Kategori/lokasi harus ada dan aktif (`400 VALIDATION_ERROR`, `field: "categoryId"`/`"locationId"`). Wajib 1–3 foto valid. Mengembalikan detail laporan lengkap.
- **`GET /reports/:id`:** laporan tidak ada/out-of-scope → `404 REPORT_NOT_FOUND`.
- **`PATCH /reports/:id`:** hanya pemilik (`reporterId = user.id`) dan status `PENDING`; laporan tidak ada/bukan milik → `404 REPORT_NOT_FOUND`; status bukan `PENDING` → `409 INVALID_TRANSITION`; minimal satu field; kategori/lokasi pengganti harus aktif; pembaruan memakai kondisi `status = PENDING` sehingga balapan dengan verifikasi menghasilkan `409 INVALID_TRANSITION`; tidak membuat `ReportUpdate` baru; mengembalikan detail terbaru.
- **`POST /reports/:id/verify`:** transisi `PENDING → VERIFIED` oleh ADMIN; `note` opsional (disimpan pada update). Status lain → `409 INVALID_TRANSITION`.
- **`POST /reports/:id/reject`:** transisi `PENDING → REJECTED` oleh ADMIN; `reason` wajib 10–1000 dan disimpan sebagai `note`; `REJECTED` final.
- **`POST /reports/:id/assign`:** transisi `VERIFIED → ASSIGNED` oleh ADMIN; dalam transaksi memeriksa `officerId` adalah user `OFFICER` aktif (jika tidak → `400 INVALID_OFFICER`, transaksi di-rollback sehingga status tetap `VERIFIED`), lalu membuat `Assignment` (`assignedById = user.id`). Status selain `VERIFIED` → `409 INVALID_TRANSITION`; tidak ada reassignment.
- **`POST /reports/:id/start`:** transisi `ASSIGNED → IN_PROGRESS` hanya oleh petugas yang ditugaskan; `note` opsional maks 1000; 0–3 foto progres opsional; salah petugas → `404 REPORT_NOT_FOUND`; status salah → `409 INVALID_TRANSITION`; file dibersihkan bila transisi gagal.
- **`POST /reports/:id/complete`:** transisi `IN_PROGRESS → COMPLETED` hanya oleh petugas yang ditugaskan; `note` wajib 10–1000; 1–3 foto hasil; aturan akses dan pembersihan file sama; `COMPLETED` final.
- **`POST /reports/:id/feedback`:** hanya pemilik laporan (`reporterId = user.id`); non-pemilik/tidak ada → `404 REPORT_NOT_FOUND`; status bukan `COMPLETED` → `409 REPORT_NOT_COMPLETED`; sudah ada feedback → `409 FEEDBACK_EXISTS` (juga saat balapan, lewat unique constraint). `rating` bulat 1–5; `comment` kosong/spasi menjadi `null`; response `201 { feedback: { id, rating, comment, createdAt } }`; feedback tidak dapat diubah/dihapus.

### 6.7 Lampiran

| Method & Path | Akses | Response |
|---|---|---|
| `GET /attachments/:id/file` | Auth, akses laporan induk (pemilik mahasiswa, petugas yang ditugaskan, atau admin) | Binary file dengan header aman |

- Sukses: `200` dengan `Content-Type` sesuai `mimeType`, `Content-Disposition: inline; filename="..."` (nama asli disanitasi), `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`.
- Lampiran tidak ada, berada di luar scope pemanggil, atau file hilang di disk → `404 NOT_FOUND` dengan pesan identik `Lampiran tidak ditemukan`, sehingga endpoint tidak membedakan lampiran yang ada tetapi terlarang dari yang tidak ada.
- Path file divalidasi tetap berada di dalam `UPLOAD_DIR`.

### 6.8 Dashboard

| Method & Path | Akses | Response |
|---|---|---|
| `GET /dashboard` | Auth, ter-scope | `200 { counts, byStatus, byCategory }` |

```json
{
  "counts": { "total": 5, "pending": 1, "inProgress": 2, "completed": 1, "rejected": 1 },
  "byStatus": [
    { "status": "PENDING", "count": 1 },
    { "status": "VERIFIED", "count": 0 },
    { "status": "REJECTED", "count": 1 },
    { "status": "ASSIGNED", "count": 1 },
    { "status": "IN_PROGRESS", "count": 1 },
    { "status": "COMPLETED", "count": 1 }
  ],
  "byCategory": [
    { "categoryId": 1, "categoryName": "Listrik", "count": 3 }
  ]
}
```

- Scope mengikuti role: mahasiswa hanya laporannya, petugas hanya laporan yang ditugaskan kepadanya, admin semua laporan.
- `inProgress = VERIFIED + ASSIGNED + IN_PROGRESS`.
- `byStatus` selalu memuat keenam status sesuai urutan enum di atas (bernilai `0` bila tidak ada).
- `byCategory` hanya memuat kategori yang memiliki laporan, urut `count DESC` lalu `categoryName ASC`.

### 6.9 Route API tidak dikenal

Semua path `/api/*` yang tidak cocok dengan route di atas ditangani fallback:

```json
{ "error": { "code": "NOT_FOUND", "message": "Endpoint tidak ditemukan" } }
```

dengan status `404`.
