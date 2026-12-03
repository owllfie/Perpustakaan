# Detail Database Perpustakaan

Dokumen ini berisi detail struktur database aktual berdasarkan `backend/prisma/schema.prisma`.

- Database: **MySQL 8**
- ORM: **Prisma**
- Konvensi nama tabel/kolom: `snake_case` via `@@map` / `@map`
- Zona waktu timestamp: disimpan UTC; ditampilkan sesuai zona waktu aplikasi
- Nominal uang/denda: integer Rupiah

## Ringkasan Tabel

| Tabel | Model | Keterangan |
|---|---|---|
| `users` | `User` | Akun pengguna (admin, petugas, anggota) |
| `members` | `Member` | Profil keanggotaan, 1-1 dengan `users` |
| `books` | `Book` | Data judul buku; soft-delete via `deleted_at` |
| `authors` | `Author` | Data penulis |
| `categories` | `Category` | Kategori/genre buku |
| `book_authors` | `BookAuthor` | Pivot many-to-many buku-penulis |
| `book_categories` | `BookCategory` | Pivot many-to-many buku-kategori |
| `book_copies` | `BookCopy` | Eksemplar/barcode fisik; punya `quantity` unit |
| `loan_transactions` | `LoanTransaction` | Header transaksi peminjaman |
| `loan_items` | `LoanItem` | Detail item/unit yang dipinjam |
| `reservations` | `Reservation` | Reservasi judul buku dengan antrean |
| `fines` | `Fine` | Denda keterlambatan/kerusakan/hilang/lainnya |
| `role_permissions` | `RolePermission` | Matriks izin fitur per role |
| `notifications` | `Notification` | Notifikasi pengguna (backend masih menyimpan) |
| `library_settings` | `LibrarySetting` | Pengaturan kebijakan perpustakaan (singleton id=1) |
| `audit_logs` | `AuditLog` | Log aktivitas; append-only dari sisi API |

## Enum

| Enum | Nilai | Digunakan di |
|---|---|---|
| `Role` | `ADMIN`, `PETUGAS`, `ANGGOTA` | `users.role`, `role_permissions.role` |
| `MemberStatus` | `ACTIVE`, `INACTIVE`, `SUSPENDED` | `members.status` |
| `CopyCondition` | `GOOD`, `MINOR_DAMAGE`, `MAJOR_DAMAGE` | `book_copies.condition`, `loan_items.condition_at_borrow`, `loan_items.condition_at_return` |
| `CopyStatus` | `AVAILABLE`, `BORROWED`, `LOST`, `DAMAGED`, `MAINTENANCE`, `RETIRED` | `book_copies.status` |
| `LoanStatus` | `ACTIVE`, `PARTIALLY_RETURNED`, `COMPLETED`, `CANCELLED` | `loan_transactions.status` |
| `LoanItemStatus` | `BORROWED`, `RETURNED`, `LOST` | `loan_items.status` |
| `ReservationStatus` | `WAITING`, `READY`, `COMPLETED`, `CANCELLED`, `EXPIRED` | `reservations.status` |
| `FineReason` | `LATE_RETURN`, `LOST_BOOK`, `DAMAGE`, `OTHER` | `fines.reason` |
| `FineStatus` | `UNPAID`, `PAID`, `WAIVED` | `fines.status` |

## Detail Tabel

### 1. `users`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `name` | `String` | VARCHAR/TEXT | NO | - | Nama pengguna |
| `email` | `String` | VARCHAR | NO | - | Unik |
| `password_hash` | `String` | VARCHAR/TEXT | NO | - | Hash password |
| `role` | `Role` | ENUM | NO | - | `ADMIN`/`PETUGAS`/`ANGGOTA` |
| `is_active` | `Boolean` | BOOLEAN | NO | `true` | Status aktif akun |
| `email_verified_at` | `DateTime?` | DATETIME | YES | - | Waktu verifikasi email |
| `last_login_at` | `DateTime?` | DATETIME | YES | - | Login terakhir |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; UNIQUE `email`.

**Relasi:**
- `member` 1-1 ke `members`
- `processedLoans` 1-N ke `loan_transactions` (`processed_by`)
- `receivedItems` 1-N ke `loan_items` (`received_by`)
- `processedFines` 1-N ke `fines` (`processed_by`)
- `notifications` 1-N ke `notifications`
- `auditLogs` 1-N ke `audit_logs`

### 2. `members`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `user_id` | `Int` | INT | NO | - | FK ke `users.id`, unik |
| `member_number` | `String` | VARCHAR | NO | - | Nomor anggota unik |
| `phone` | `String?` | VARCHAR/TEXT | YES | - | Telepon |
| `address` | `String?` | VARCHAR/TEXT | YES | - | Alamat |
| `birth_date` | `DateTime?` | DATETIME | YES | - | Tanggal lahir |
| `joined_at` | `DateTime` | DATETIME | NO | `now()` | Tanggal bergabung |
| `membership_expires_at` | `DateTime?` | DATETIME | YES | - | Kedaluwarsa keanggotaan |
| `status` | `MemberStatus` | ENUM | NO | `ACTIVE` | Status anggota |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; UNIQUE `user_id`; UNIQUE `member_number`; INDEX `status`.

**Relasi:**
- `user` N-1 ke `users`
- `loans` 1-N ke `loan_transactions`
- `reservations` 1-N ke `reservations`
- `fines` 1-N ke `fines`

### 3. `books`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `isbn` | `String?` | VARCHAR | YES | - | Unik jika ada |
| `title` | `String` | VARCHAR/TEXT | NO | - | Judul |
| `subtitle` | `String?` | VARCHAR/TEXT | YES | - | Subjudul |
| `publisher` | `String?` | VARCHAR/TEXT | YES | - | Penerbit |
| `publication_year` | `Int?` | INT | YES | - | Tahun terbit |
| `edition` | `String?` | VARCHAR/TEXT | YES | - | Edisi |
| `language` | `String?` | VARCHAR/TEXT | YES | - | Bahasa |
| `description` | `String?` | TEXT | YES | - | Deskripsi |
| `cover_image_url` | `String?` | VARCHAR/TEXT | YES | - | URL sampul |
| `page_count` | `Int?` | INT | YES | - | Jumlah halaman |
| `deleted_at` | `DateTime?` | DATETIME | YES | - | Soft delete / tempat sampah |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; UNIQUE `isbn`; INDEX `title`; INDEX `isbn`.

**Relasi:**
- `copies` 1-N ke `book_copies`
- `authors` 1-N ke `book_authors`
- `categories` 1-N ke `book_categories`
- `reservations` 1-N ke `reservations`

### 4. `authors`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `name` | `String` | VARCHAR/TEXT | NO | - | Nama penulis |
| `biography` | `String?` | TEXT | YES | - | Biografi |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`.

**Relasi:** `books` 1-N ke `book_authors`.

### 5. `categories`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `name` | `String` | VARCHAR | NO | - | Nama kategori unik |
| `slug` | `String` | VARCHAR | NO | - | Slug unik |
| `description` | `String?` | TEXT | YES | - | Deskripsi |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; UNIQUE `name`; UNIQUE `slug`.

**Relasi:** `books` 1-N ke `book_categories`.

### 6. `book_authors` (pivot)

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `book_id` | `Int` | INT | NO | - | FK ke `books.id` |
| `author_id` | `Int` | INT | NO | - | FK ke `authors.id` |

**Key/Index:** Composite PK `(book_id, author_id)`.

**Relasi:** `book` N-1 `books`; `author` N-1 `authors`.

### 7. `book_categories` (pivot)

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `book_id` | `Int` | INT | NO | - | FK ke `books.id` |
| `category_id` | `Int` | INT | NO | - | FK ke `categories.id` |

**Key/Index:** Composite PK `(book_id, category_id)`.

**Relasi:** `book` N-1 `books`; `category` N-1 `categories`.

### 8. `book_copies`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `book_id` | `Int` | INT | NO | - | FK ke `books.id` |
| `barcode` | `String` | VARCHAR | NO | - | Barcode unik |
| `quantity` | `Int` | INT | NO | `1` | Jumlah unit fisik pada barcode ini |
| `acquisition_date` | `DateTime?` | DATETIME | YES | - | Tanggal perolehan |
| `acquisition_price` | `Int?` | INT | YES | - | Harga perolehan |
| `shelf_location` | `String?` | VARCHAR/TEXT | YES | - | Lokasi rak |
| `notes` | `String?` | TEXT | YES | - | Catatan |
| `condition` | `CopyCondition` | ENUM | NO | `GOOD` | Kondisi fisik |
| `status` | `CopyStatus` | ENUM | NO | `AVAILABLE` | Status operasional |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; UNIQUE `barcode`; INDEX `(book_id, status)`; INDEX `status`.

**Relasi:**
- `book` N-1 ke `books`
- `loanItems` 1-N ke `loan_items`

**Aturan:** Ketersediaan = `quantity - jumlah loan_items aktif (BORROWED)`; status/stok tidak boleh bertentangan.

### 9. `loan_transactions`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `transaction_code` | `String` | VARCHAR | NO | - | Kode transaksi unik |
| `member_id` | `Int` | INT | NO | - | FK ke `members.id` |
| `processed_by` | `Int` | INT | NO | - | FK ke `users.id` (petugas/admin) |
| `borrowed_at` | `DateTime` | DATETIME | NO | `now()` | Waktu pinjam |
| `status` | `LoanStatus` | ENUM | NO | `ACTIVE` | Status transaksi |
| `notes` | `String?` | TEXT | YES | - | Catatan |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; UNIQUE `transaction_code`; INDEX `(status, borrowed_at)`; INDEX `member_id`.

**Relasi:**
- `member` N-1 ke `members`
- `processor` N-1 ke `users` (`processed_loans`)
- `items` 1-N ke `loan_items`

### 10. `loan_items`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `loan_transaction_id` | `Int` | INT | NO | - | FK ke `loan_transactions.id` |
| `book_copy_id` | `Int` | INT | NO | - | FK ke `book_copies.id` |
| `due_at` | `DateTime` | DATETIME | NO | - | Jatuh tempo |
| `returned_at` | `DateTime?` | DATETIME | YES | - | Waktu kembali |
| `status` | `LoanItemStatus` | ENUM | NO | `BORROWED` | Status item |
| `condition_at_borrow` | `CopyCondition?` | ENUM | YES | - | Kondisi saat pinjam |
| `condition_at_return` | `CopyCondition?` | ENUM | YES | - | Kondisi saat kembali |
| `received_by` | `Int?` | INT | YES | - | FK ke `users.id` penerima pengembalian |
| `renewal_count` | `Int` | INT | NO | `0` | Jumlah perpanjangan |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; INDEX `(book_copy_id, status)`; INDEX `due_at`; INDEX `status`.

**Relasi:**
- `transaction` N-1 ke `loan_transactions`
- `copy` N-1 ke `book_copies`
- `receiver` N-1 ke `users` (`received_items`)
- `fines` 1-N ke `fines`

### 11. `reservations`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `reservation_code` | `String` | VARCHAR | NO | - | Kode reservasi unik |
| `member_id` | `Int` | INT | NO | - | FK ke `members.id` |
| `book_id` | `Int` | INT | NO | - | FK ke `books.id` (level judul) |
| `status` | `ReservationStatus` | ENUM | NO | `WAITING` | Status reservasi |
| `queue_number` | `Int` | INT | NO | - | Nomor antrean per judul |
| `reserved_at` | `DateTime` | DATETIME | NO | `now()` | Waktu reservasi |
| `ready_at` | `DateTime?` | DATETIME | YES | - | Siap diambil |
| `expires_at` | `DateTime?` | DATETIME | YES | - | Kedaluwarsa |
| `completed_at` | `DateTime?` | DATETIME | YES | - | Selesai |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `updated_at` | `DateTime` | DATETIME | NO | `@updatedAt` | Diperbarui |

**Key/Index:** PK `id`; UNIQUE `reservation_code`; INDEX `(book_id, status, queue_number)`; INDEX `member_id`; INDEX `status`.

**Relasi:** `member` N-1 `members`; `book` N-1 `books`.

### 12. `fines`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `loan_item_id` | `Int?` | INT | YES | - | FK ke `loan_items.id` |
| `member_id` | `Int` | INT | NO | - | FK ke `members.id` |
| `reason` | `FineReason` | ENUM | NO | - | Alasan denda |
| `amount` | `Int` | INT | NO | - | Nominal Rupiah (integer) |
| `status` | `FineStatus` | ENUM | NO | `UNPAID` | Status denda |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |
| `paid_at` | `DateTime?` | DATETIME | YES | - | Waktu bayar/bebas |
| `processed_by` | `Int?` | INT | YES | - | FK ke `users.id` pemroses |
| `payment_method` | `String?` | VARCHAR/TEXT | YES | - | Metode pembayaran |
| `notes` | `String?` | TEXT | YES | - | Catatan |

**Key/Index:** PK `id`; UNIQUE `(loan_item_id, reason)`; INDEX `status`; INDEX `member_id`.

**Relasi:**
- `loanItem` N-1 opsional ke `loan_items`
- `member` N-1 ke `members`
- `processor` N-1 opsional ke `users` (`processed_fines`)

**Aturan:** Denda alasan sama tidak boleh tercatat ganda untuk item pinjaman yang sama.

### 13. `role_permissions`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `role` | `Role` | ENUM | NO | - | Peran |
| `permission` | `String` | VARCHAR(191) | NO | - | Kunci izin |
| `allowed` | `Boolean` | BOOLEAN | NO | `false` | Diizinkan/tidak |
| `updated_at` | `DateTime` | DATETIME | NO | `now()` + `@updatedAt` | Diperbarui |

**Key/Index:** Composite PK `(role, permission)`.

**Aturan penting:**
- `dashboard.view` dan `access.manage` untuk `ADMIN` dikunci.
- `access.manage` tidak boleh diberikan ke `PETUGAS`/`ANGGOTA`.

### 14. `notifications`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `user_id` | `Int` | INT | NO | - | FK ke `users.id` |
| `title` | `String` | VARCHAR/TEXT | NO | - | Judul |
| `message` | `String` | TEXT | NO | - | Isi |
| `type` | `String` | VARCHAR/TEXT | NO | - | Tipe notifikasi |
| `read_at` | `DateTime?` | DATETIME | YES | - | Waktu dibaca |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Dibuat |

**Key/Index:** PK `id`; INDEX `(user_id, read_at)`.

**Relasi:** `user` N-1 `users`.

### 15. `library_settings`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK (singleton, id=1) |
| `loan_duration_days` | `Int` | INT | NO | `7` | Durasi pinjam default |
| `max_active_loans` | `Int` | INT | NO | `3` | Maks pinjaman aktif |
| `fine_per_day` | `Int` | INT | NO | `1000` | Denda per hari (Rp) |
| `max_renewals` | `Int` | INT | NO | `1` | Maks perpanjangan |
| `reservation_hold_days` | `Int` | INT | NO | `2` | Masa tahan reservasi |
| `max_active_reservations` | `Int` | INT | NO | `3` | Maks reservasi aktif |
| `library_name` | `String` | VARCHAR/TEXT | NO | `"Perpustakaan"` | Nama perpustakaan |
| `library_address` | `String?` | VARCHAR/TEXT | YES | - | Alamat |
| `library_phone` | `String?` | VARCHAR/TEXT | YES | - | Telepon |
| `library_email` | `String?` | VARCHAR/TEXT | YES | - | Email |

**Key/Index:** PK `id`.

### 16. `audit_logs`

| Kolom | Tipe Prisma | Tipe DB | Null | Default | Keterangan |
|---|---|---|---|---|---|
| `id` | `Int` | INT | NO | autoincrement | PK |
| `user_id` | `Int?` | INT | YES | - | FK ke `users.id` |
| `action` | `String` | VARCHAR/TEXT | NO | - | Aksi (mis. `BOOK_DELETED`) |
| `entity_type` | `String` | VARCHAR/TEXT | NO | - | Jenis entitas |
| `entity_id` | `Int?` | INT | YES | - | ID entitas |
| `description` | `String` | VARCHAR/TEXT | NO | - | Deskripsi |
| `ip_address` | `String?` | VARCHAR/TEXT | YES | - | IP |
| `created_at` | `DateTime` | DATETIME | NO | `now()` | Waktu log |

**Key/Index:** PK `id`; INDEX `(entity_type, entity_id)`.

**Relasi:** `user` N-1 opsional `users`.

**Aturan:** Append-only dari sisi API; tidak ada endpoint hapus/edit.

## ERD (Ringkas)

```mermaid
erDiagram
    users ||--o| members : has_profile
    users ||--o{ loan_transactions : processes
    users ||--o{ loan_items : receives_return
    users ||--o{ fines : processes_fine
    users ||--o{ notifications : receives
    users ||--o{ audit_logs : creates

    members ||--o{ loan_transactions : borrows
    members ||--o{ reservations : reserves
    members ||--o{ fines : owes

    books ||--o{ book_copies : has_copies
    books ||--o{ book_authors : has_authors
    authors ||--o{ book_authors : writes
    books ||--o{ book_categories : has_categories
    categories ||--o{ book_categories : classifies
    books ||--o{ reservations : reserved_title

    book_copies ||--o{ loan_items : loaned_as
    loan_transactions ||--o{ loan_items : contains
    loan_items ||--o{ fines : generates

    role_permissions }o--|| users : role_matrix_by_enum
```

> Catatan: `role_permissions` tidak punya FK ke `users`; relasinya logis melalui enum `Role`.

## Aturan Integritas & Bisnis Penting

- **Soft delete buku**: `books.deleted_at` diisi saat dihapus ke tempat sampah; restore mengosongkannya; hapus permanen hanya jika tidak ada referensi aktif.
- **Ketersediaan eksemplar**: dihitung `book_copies.quantity - loan_items aktif (BORROWED)`.
- **Pinjaman multi-unit**: satu copy bisa dipinjam beberapa unit selama tidak melebihi quantity tersedia; validasi dilakukan dalam transaksi DB + lock baris.
- **Reservasi level judul**: `reservations.book_id` merujuk ke `books`, bukan `book_copies`.
- **Denda unik per alasan**: `fines` unik `(loan_item_id, reason)`.
- **Audit log**: hanya baca dari API, tidak dihapus/diedit.
- **Role permission**: backend mengecek izin pada endpoint sensitif; frontend hanya menyembunyikan UI.

## Migration

| Migration | Isi |
|---|---|
| `20261117041831_init` | Skema awal tabel inti |
| `20261123093000_add_copy_quantity` | Tambah `book_copies.quantity` |
| `20261130110000_add_role_permissions` | Tambah `role_permissions` dan seed default matriks izin |

## Catatan Sinkronisasi

Jika schema berubah, perbarui file ini dan pastikan migration Prisma dibuat/applied. Sumber kebenaran struktur: `backend/prisma/schema.prisma`.
