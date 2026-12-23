# SIFAKTI — Dokumentasi Database

Database: **MySQL 8.4** (kompatibel MySQL 8.x), diakses dari Node.js melalui Prisma 7 (`prisma-client` generator + adapter `@prisma/adapter-mariadb`).
Skema sumber: `server/prisma/schema.prisma`; migrasi SQL: `server/prisma/migrations/20261223120000_init/migration.sql`; seed: `server/prisma/seed.js`.

## 1. ERD

```mermaid
erDiagram
  User ||--o{ Report : "reporter"
  User ||--o{ ReportUpdate : "actor"
  User ||--o{ Assignment : "officer"
  User ||--o{ Assignment : "assignedBy"
  Category ||--o{ Report : "category"
  Location ||--o{ Report : "location"
  Report ||--o| Assignment : "assignment"
  Report ||--o{ ReportUpdate : "updates"
  Report ||--o| Feedback : "feedback"
  ReportUpdate ||--o{ Attachment : "attachments"

  User {
    int id PK
    string name
    string email UK
    string passwordHash
    enum role
    boolean isActive
    int tokenVersion
    datetime createdAt
    datetime updatedAt
  }
  Category {
    int id PK
    string name UK
    string description "nullable"
    boolean isActive
    datetime createdAt
    datetime updatedAt
  }
  Location {
    int id PK
    string name
    string building
    string floor "nullable"
    string description "nullable"
    boolean isActive
    datetime createdAt
    datetime updatedAt
  }
  Report {
    int id PK
    string title
    text description
    enum status
    int reporterId FK
    int categoryId FK
    int locationId FK
    datetime createdAt
    datetime updatedAt
  }
  Assignment {
    int id PK
    int reportId FK,UK
    int officerId FK
    int assignedById FK
    datetime assignedAt
  }
  ReportUpdate {
    int id PK
    int reportId FK
    int actorId FK
    enum fromStatus "nullable"
    enum toStatus
    text note "nullable"
    datetime createdAt
  }
  Attachment {
    int id PK
    int reportUpdateId FK
    string originalName
    string storedName UK
    string mimeType
    int sizeBytes
    datetime createdAt
  }
  Feedback {
    int id PK
    int reportId FK,UK
    int rating
    text comment "nullable"
    datetime createdAt
  }
```

Enum database:

- `Role`: `STUDENT`, `OFFICER`, `ADMIN`
- `ReportStatus`: `PENDING`, `VERIFIED`, `REJECTED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`

## 2. Ringkasan Tabel, Kolom, Constraint, dan Indeks

Semua tabel memakai engine InnoDB, charset `utf8mb4`, collation `utf8mb4_unicode_ci` (perbandingan string tidak peka huruf besar/kecil), dan kolom waktu `DATETIME(3)`.

### `User`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `name` | `VARCHAR(191)` | tidak | – | Nama pengguna |
| `email` | `VARCHAR(191)` | tidak | – | Unik; disimpan lowercase |
| `passwordHash` | `VARCHAR(191)` | tidak | – | Hash bcrypt |
| `role` | `ENUM('STUDENT','OFFICER','ADMIN')` | tidak | `STUDENT` | Role RBAC |
| `isActive` | `BOOLEAN` | tidak | `true` | Nonaktif tanpa menghapus data |
| `tokenVersion` | `INT` | tidak | `0` | Dinaikkan untuk membatalkan JWT lama |
| `createdAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |
| `updatedAt` | `DATETIME(3)` | tidak | – | Diperbarui Prisma |

Constraint/indeks: `PRIMARY KEY (id)`, `UNIQUE (email)`, `INDEX (role, isActive)`.

### `Category`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `name` | `VARCHAR(191)` | tidak | – | Unik (tidak peka kapitalisasi) |
| `description` | `VARCHAR(255)` | ya | `NULL` | Opsional |
| `isActive` | `BOOLEAN` | tidak | `true` | Soft-delete/aktif kembali |
| `createdAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |
| `updatedAt` | `DATETIME(3)` | tidak | – | |

Constraint/indeks: `PRIMARY KEY (id)`, `UNIQUE (name)`, `INDEX (isActive)`.

### `Location`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `name` | `VARCHAR(191)` | tidak | – | Nama ruang/lokasi |
| `building` | `VARCHAR(191)` | tidak | – | Nama gedung |
| `floor` | `VARCHAR(20)` | ya | `NULL` | Opsional |
| `description` | `VARCHAR(255)` | ya | `NULL` | Opsional |
| `isActive` | `BOOLEAN` | tidak | `true` | Soft-delete/aktif kembali |
| `createdAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |
| `updatedAt` | `DATETIME(3)` | tidak | – | |

Constraint/indeks: `PRIMARY KEY (id)`, `UNIQUE (building, name)`, `INDEX (isActive)`.

### `Report`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `title` | `VARCHAR(191)` | tidak | – | Judul laporan (validasi 5–120) |
| `description` | `TEXT` | tidak | – | Deskripsi (validasi 10–2000) |
| `status` | `ENUM(...6 status)` | tidak | `PENDING` | Status terkini |
| `reporterId` | `INT` | tidak | – | FK → `User.id` |
| `categoryId` | `INT` | tidak | – | FK → `Category.id` |
| `locationId` | `INT` | tidak | – | FK → `Location.id` |
| `createdAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |
| `updatedAt` | `DATETIME(3)` | tidak | – | |

Constraint/indeks: `PRIMARY KEY (id)`, FK `reporterId`, `categoryId`, `locationId` (semua `ON DELETE RESTRICT`), `INDEX (status, createdAt)`, `INDEX (reporterId, createdAt)`, `INDEX (categoryId)`, `INDEX (locationId)`.

### `Assignment`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `reportId` | `INT` | tidak | – | FK → `Report.id`, **unik** (satu laporan maksimal satu assignment) |
| `officerId` | `INT` | tidak | – | FK → `User.id` (petugas yang ditugaskan) |
| `assignedById` | `INT` | tidak | – | FK → `User.id` (admin yang menugaskan) |
| `assignedAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |

Constraint/indeks: `PRIMARY KEY (id)`, `UNIQUE (reportId)`, `INDEX (officerId)`, ketiga FK `ON DELETE RESTRICT`.

### `ReportUpdate`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `reportId` | `INT` | tidak | – | FK → `Report.id` |
| `actorId` | `INT` | tidak | – | FK → `User.id` (pelaku aksi) |
| `fromStatus` | `ENUM(...6 status)` | ya | `NULL` | `NULL` untuk pencatatan pembuatan laporan |
| `toStatus` | `ENUM(...6 status)` | tidak | – | Status tujuan |
| `note` | `TEXT` | ya | `NULL` | Catatan/alasan (maks 1000) |
| `createdAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |

Constraint/indeks: `PRIMARY KEY (id)`, FK `reportId` dan `actorId` `ON DELETE RESTRICT`, `INDEX (reportId, createdAt)`.

### `Attachment`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `reportUpdateId` | `INT` | tidak | – | FK → `ReportUpdate.id` |
| `originalName` | `VARCHAR(255)` | tidak | – | Nama file asli dari klien |
| `storedName` | `VARCHAR(191)` | tidak | – | Nama acak UUID + ekstensi di disk, **unik** |
| `mimeType` | `VARCHAR(191)` | tidak | – | Hasil deteksi magic bytes (`image/png`, `image/jpeg`, `image/webp`) |
| `sizeBytes` | `INT` | tidak | – | Ukuran file; `CHECK (sizeBytes > 0)` |
| `createdAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |

Constraint/indeks: `PRIMARY KEY (id)`, `UNIQUE (storedName)`, `FOREIGN KEY (reportUpdateId) REFERENCES ReportUpdate(id) ON DELETE RESTRICT`, `CHECK (sizeBytes > 0)`.

### `Feedback`

| Kolom | Tipe | Null | Default | Keterangan |
|---|---|---|---|---|
| `id` | `INT` | tidak | auto increment | Primary key |
| `reportId` | `INT` | tidak | – | FK → `Report.id`, **unik** (satu feedback per laporan) |
| `rating` | `INT` | tidak | – | `CHECK (rating BETWEEN 1 AND 5)` |
| `comment` | `TEXT` | ya | `NULL` | Opsional, maks 1000 |
| `createdAt` | `DATETIME(3)` | tidak | `CURRENT_TIMESTAMP(3)` | |

Constraint/indeks: `PRIMARY KEY (id)`, `UNIQUE (reportId)`, `FOREIGN KEY (reportId) REFERENCES Report(id) ON DELETE RESTRICT`, `CHECK (rating BETWEEN 1 AND 5)`.

Catatan desain: `Feedback` tidak menyimpan `studentId`; pemilik feedback ditentukan oleh `Report.reporterId`.

## 3. Kebijakan Hapus

- **Semua foreign key memakai `ON DELETE RESTRICT`** (dengan `ON UPDATE CASCADE` bawaan Prisma untuk FK). Tidak ada cascade delete, baik di skema maupun di kode aplikasi.
- Tidak ada endpoint untuk menghapus laporan, `ReportUpdate`, `Attachment`, `Assignment`, maupun `Feedback`. Riwayat laporan bersifat append-only dan tidak dapat diubah lewat API (koreksi metadata hanya lewat `PATCH /reports/:id` saat `PENDING`).
- Penghapusan data master (pengguna, kategori, lokasi) dilakukan dengan **menonaktifkan** (`isActive = false`), bukan `DELETE`. Data tetap ada untuk menjaga integritas laporan dan riwayat.
- Karena `RESTRICT`, baris `User` yang pernah melapor/ditugaskan, `Category`/`Location` yang dipakai laporan, `Report` yang punya update/assignment/feedback, `ReportUpdate` yang punya lampiran, dan file di disk tidak dapat dihapus selama masih direferensikan. File upload hanya dihapus oleh aplikasi saat transaksi pembuatan laporan/transisi gagal (rollback) atau pembersihan upload e2e.
- Status `REJECTED` dan `COMPLETED` adalah final; tidak ada reopen, reassignment, atau penggantian foto.

## 4. Catatan Transaksi dan Konkurensi

### Pembuatan laporan (`server/src/modules/reports/report.service.js` → `createReport`)

1. Validasi field dan pastikan kategori/lokasi ada dan aktif.
2. Foto divalidasi (magic bytes, jumlah) dan ditulis ke disk lebih dulu; bila ada yang gagal, file yang sempat tertulis dihapus.
3. Transaksi membuat `Report` (`status: PENDING`), `ReportUpdate` awal (`fromStatus: null`, `toStatus: PENDING`), dan baris `Attachment` untuk foto bukti.
4. Jika transaksi gagal, semua file yang sudah ditulis dihapus. Dengan demikian tidak ada file yatim atau metadata tanpa file.

### Transisi status (`runTransition`)

Semua perpindahan status memakai `prisma.$transaction(async (tx) => ...)` dengan pola optimistic concurrency:

1. Ambil laporan (beserta `assignment` bila perlu); tidak ada → `404 REPORT_NOT_FOUND`.
2. Jalankan guard opsional (mis. petugas harus `assignment.officerId === user.id`, kalau tidak → `404 REPORT_NOT_FOUND`).
3. `tx.report.updateMany({ where: { id, status: from }, data: { status: to } })`. Jika `count !== 1` (status sudah berubah oleh request lain), lempar `409 INVALID_TRANSITION` dan seluruh transaksi di-rollback.
4. Buat `ReportUpdate` baru (`fromStatus`, `toStatus`, `note`, `actorId`).
5. Jalankan `work` opsional dalam transaksi yang sama:
   - `assign`: memeriksa petugas adalah `OFFICER` aktif (jika tidak → `400 INVALID_OFFICER`, rollback termasuk status) lalu membuat `Assignment`.
   - `start`/`complete`: menambah `Attachment` untuk update tersebut (file sudah ditulis sebelum transaksi; jika transaksi gagal file dihapus).

Konsekuensi:

- Dua request verifikasi/penyelesaian bersamaan untuk laporan yang sama hanya menghasilkan satu `200`; request lain mendapat `409 INVALID_TRANSITION`.
- Unique constraint `Assignment.reportId` menjadi pengaman tambahan terhadap penugasan ganda.

### Edit laporan (`updateReport`)

Pembaruan memakai `updateMany({ where: { id, reporterId: user.id, status: 'PENDING' }, ... })`. Bila `count !== 1`, berarti status sudah berubah/balapan dengan admin → `409 INVALID_TRANSITION`. Tidak ada update riwayat yang dibuat untuk edit metadata.

### Umpan balik (`createFeedback`)

- Memeriksa laporan milik pemanggil, status `COMPLETED`, dan belum ada feedback sebelum insert.
- Jika dua request umpan balik berjalan bersamaan, unique constraint `Feedback.reportId` menjamin hanya satu yang tersimpan; pelanggaran unique (`P2002`) dipetakan ke `409 FEEDBACK_EXISTS`.

### Sesi dan autentikasi

- `logout`, `reset-password`, dan penonaktifan user aktif menaikkan `tokenVersion` secara atomik (`increment: 1`). Setiap request terautentikasi membandingkan `tokenVersion` di DB dengan `ver` di JWT, sehingga token lama langsung ditolak walau belum kedaluwarsa.
- Penonaktifan admin terakhir dicek di `user.service.js` sebelum update; `SELF_DEACTIVATION` dan `LAST_ADMIN` mencegah terkuncinya sistem dari admin.
- Login pengguna nonaktif ditolak walaupun password benar.

### Dashboard

`GET /dashboard` menghitung `groupBy` status dan kategori dengan `where` scope role, lalu menyusun ulang `byStatus` untuk keenam status dan `byCategory` (hanya kategori yang punya laporan). Semua hitungan berada dalam scope data yang boleh dibaca pengguna; tidak ada data lintas-pemilik yang dikembalikan.

### Penonaktifan pengguna/admin (`updateUser`)

`updateUser` berjalan dalam transaksi. Untuk permintaan penonaktifan (`isActive: false`), transaksi mengunci baris admin aktif dengan `SELECT ... FOR UPDATE` (diurutkan berdasarkan `id`) sebelum membaca target dan memeriksa `LAST_ADMIN`. Dua admin yang saling menonaktifkan secara bersamaan diproses berurutan: satu berhasil, satu mendapat `409 LAST_ADMIN`, sehingga selalu tersisa minimal satu admin aktif. `SELF_DEACTIVATION` mencegah admin menonaktifkan dirinya sendiri.

### Seed idempoten

`server/prisma/seed.js` memakai `upsert` untuk 5 user, 8 kategori, dan 6 lokasi (password `Password123!`, hash bcrypt). Menjalankan seed berulang kali tidak menggandakan baris, tidak menghapus laporan atau akun lain, tetapi **memulihkan akun demo** (nama, role, password, dan `isActive = true`) ke nilai awal. Dengan demikian seed berfungsi sebagai reset kredensial demo; jangan menjalankannya pada database demo yang akun seed-nya sengaja diubah kecuali ingin memulihkannya.
