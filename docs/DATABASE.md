# Database

Schema aktual berada di [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma). Database menggunakan MySQL 8, nama tabel/kolom `snake_case` melalui `@@map`/`@map`, dan seluruh akses data dilakukan backend melalui Prisma.

## ERD

```mermaid
erDiagram
    users ||--o| members : "memiliki profil"
    users ||--o{ loan_transactions : "memproses"
    users ||--o{ loan_items : "menerima kembali"
    users ||--o{ fines : "memproses"
    users ||--o{ notifications : "menerima"
    users ||--o{ audit_logs : "membuat"

    members ||--o{ loan_transactions : "meminjam"
    members ||--o{ reservations : "mengajukan"
    members ||--o{ fines : "memiliki"

    books ||--o{ book_copies : "memiliki eksemplar"
    books ||--o{ book_authors : "ditulis"
    authors ||--o{ book_authors : "menulis"
    books ||--o{ book_categories : "diklasifikasikan"
    categories ||--o{ book_categories : "mengelompokkan"
    books ||--o{ reservations : "direservasi"

    book_copies ||--o{ loan_items : "dipinjam sebagai"
    loan_transactions ||--o{ loan_items : "berisi"
    loan_items ||--o{ fines : "menghasilkan"

    users {
      int id PK
      string email UK
      string password_hash
      enum role
      boolean is_active
    }
    members {
      int id PK
      int user_id UK
      string member_number UK
      enum status
    }
    books {
      int id PK
      string isbn UK
      string title
      datetime deleted_at
    }
    authors {
      int id PK
      string name
    }
    categories {
      int id PK
      string name UK
      string slug UK
    }
    book_copies {
      int id PK
      int book_id FK
      string barcode UK
      int quantity
      enum status
      enum condition
    }
    loan_transactions {
      int id PK
      string transaction_code UK
      int member_id FK
      int processed_by FK
      enum status
    }
    loan_items {
      int id PK
      int loan_transaction_id FK
      int book_copy_id FK
      datetime due_at
      datetime returned_at
      enum status
      int renewal_count
    }
    reservations {
      int id PK
      int member_id FK
      int book_id FK
      enum status
      int queue_number
    }
    fines {
      int id PK
      int loan_item_id FK
      int member_id FK
      enum reason
      int amount
      enum status
    }
    notifications {
      int id PK
      int user_id FK
      string type
      datetime read_at
    }
    library_settings {
      int id PK
      int loan_duration_days
      int max_active_loans
      int fine_per_day
      int max_renewals
    }
    audit_logs {
      int id PK
      int user_id FK
      string action
      string entity_type
      int entity_id
    }
```

## Relasi dan aturan penting

- `users` memiliki maksimal satu `members` (`members.user_id` unik).
- `books` memiliki banyak `book_copies` serta relasi many-to-many ke `authors` dan `categories` melalui `book_authors` dan `book_categories`.
- `book_copies.quantity` adalah jumlah unit fisik yang diwakili satu barcode; ketersediaan dihitung dari `quantity` dikurangi item pinjaman aktif.
- `loan_transactions` memiliki banyak `loan_items`; satu item merujuk satu unit dari eksemplar, dan jumlah unit aktif per eksemplar tidak boleh melebihi `quantity`.
- `reservations` berada pada tingkat judul buku, bukan barcode, dengan `queue_number` per judul.
- `fines` merujuk item pinjaman (opsional untuk denda lain) dan anggota, serta menyimpan pemroses.
- Buku diarsipkan dengan `books.deleted_at` (soft-delete), sehingga riwayat transaksi tetap utuh.
- `fines` memiliki unique `(loan_item_id, reason)` agar denda alasan yang sama tidak tercatat ganda per item.
- Nominal denda disimpan sebagai integer Rupiah; timestamp disimpan dalam UTC dan ditampilkan sesuai zona waktu aplikasi.
- Audit log bersifat append-only dari sisi API (hanya endpoint baca yang tersedia).

## Enum

| Enum | Nilai |
|---|---|
| `Role` | `ADMIN`, `PETUGAS`, `ANGGOTA` |
| `MemberStatus` | `ACTIVE`, `INACTIVE`, `SUSPENDED` |
| `CopyCondition` | `GOOD`, `MINOR_DAMAGE`, `MAJOR_DAMAGE` |
| `CopyStatus` | `AVAILABLE`, `BORROWED`, `LOST`, `DAMAGED`, `MAINTENANCE`, `RETIRED` |
| `LoanStatus` | `ACTIVE`, `PARTIALLY_RETURNED`, `COMPLETED`, `CANCELLED` |
| `LoanItemStatus` | `BORROWED`, `RETURNED`, `LOST` |
| `ReservationStatus` | `WAITING`, `READY`, `COMPLETED`, `CANCELLED`, `EXPIRED` |
| `FineReason` | `LATE_RETURN`, `LOST_BOOK`, `DAMAGE`, `OTHER` |
| `FineStatus` | `UNPAID`, `PAID`, `WAIVED` |

## Indeks

Indeks utama mencakup pencarian judul/ISBN, status anggota, `(book_id, status)` dan status eksemplar, `(status, borrowed_at)` serta `member_id` peminjaman, `(book_copy_id, status)`, `due_at`, status item, `(book_id, status, queue_number)` reservasi, status/member denda, `(user_id, read_at)` notifikasi, dan `(entity_type, entity_id)` audit log. Foreign key dibuat oleh Prisma untuk relasi.

## Migration dan seed

Prasyarat: MySQL aktif dan `.env` berisi `DATABASE_URL`.

```bash
# Lokal: buat/terapkan migration (butuh SHADOW_DATABASE_URL)
bun run db:migrate

# Isi data idempotent
bun run db:seed

# Reset total (hapus data) lalu migration + seed
bun run db:reset
```

Untuk production, gunakan migration yang sudah ter-review:

```bash
cd backend
bunx prisma migrate deploy
bunx prisma db seed # opsional, hanya jika seed production diizinkan
```

Migration awal: `backend/prisma/migrations/20261117041831_init`.

### Shadow database lokal

`prisma migrate dev` membuat database bayangan sementara. Docker Compose menjalankan [`docker/mysql/init/01-grant-shadow.sql`](../docker/mysql/init/01-grant-shadow.sql) yang memberi user aplikasi hak penuh hanya pada database dengan pola `prisma_migrate_shadow_db_%`. `SHADOW_DATABASE_URL` memakai kredensial root development dan tidak boleh dipakai di production.

## Data seed

Seed membuat atau memperbarui:

- Pengaturan perpustakaan default (`library_settings` id 1).
- Kategori: Umum, Fiksi, Sains, Sejarah.
- Penulis: Pramoedya Ananta Toer, Andrea Hirata, Yuval Noah Harari.
- Contoh buku beserta eksemplar.
- Akun bawaan admin, petugas, dan anggota (`AGT-0001`).

Kredensial bawaan tercantum di [`README.md`](../README.md). Password seed dapat diatur melalui `SEED_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD`, dan `SEED_MEMBER_PASSWORD`.

## Backup

Lihat [`docs/DEPLOYMENT.md`](DEPLOYMENT.md#backup-dan-restore-mysql) untuk perintah `mysqldump` dan restore.
