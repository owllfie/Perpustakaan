# API

Base URL lokal: `http://localhost:3100/api/v1`.

Semua respons JSON memakai bentuk `success`, `message`, `data`, dan `meta`. Error validasi menambahkan `errors` berisi daftar `{ field, message }`. Daftar berpaginasi mengembalikan `meta: { page, pageSize, totalItems, totalPages }`.

Autentikasi memakai cookie sesi HttpOnly bernama `session`. Endpoint bertanda **login** memerlukan sesi aktif; **petugas/admin** memerlukan peran `PETUGAS` atau `ADMIN`; **admin** hanya `ADMIN`; **pemilik** berarti anggota hanya dapat mengakses resource miliknya sendiri.

## Parameter umum

- Pagination: `page` (default 1) dan `pageSize` (default 12 untuk katalog, 25 untuk daftar lain, maksimum 100).
- Pencarian: `q`.
- Katalog: `categoryId`, `authorId`, `availability=available|unavailable`, `year`, `sort=newest|oldest|title|author|year`.
- Peminjaman: `status`, `memberId`, `q` (kode transaksi, nomor anggota, atau nama anggota).
- Anggota: `status`, `q` (nomor anggota, telepon, nama, atau email).
- Eksemplar: `status`, `q` (barcode/judul).
- Laporan: `from` dan `to` (tanggal ISO) untuk laporan berbasis periode.
- Audit log: `action`, `entityType`, `page`, `pageSize`.
- Ekspor CSV mengembalikan `text/csv` dengan header `Content-Disposition: attachment`.

## Endpoint

### Sistem dan autentikasi

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/health` | publik | Status layanan |
| GET | `/public/overview` | publik | Informasi perpustakaan, statistik, buku terbaru, kategori populer |
| POST | `/auth/login` | publik | Login dan cookie sesi HttpOnly (rate limit 5 percobaan/15 menit/IP) |
| POST | `/auth/logout` | login | Menghapus sesi |
| GET | `/auth/me` | login | Profil sesi, data anggota terkait, dan daftar izin aktif |
| POST | `/auth/change-password` | login | Mengubah password sendiri |

### Kelola akses

Matriks izin disimpan di tabel `role_permissions`. Setiap endpoint staf/anggota diperiksa terhadap izin peran di backend; menyembunyikan menu di frontend tidak menggantikan otorisasi backend.

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/access` | admin | Daftar izin, peran, matriks aktif, dan izin yang dikunci |
| PUT | `/access` | admin | Menyimpan perubahan matriks `{ updates: [{ role, permission, allowed }] }` |

Izin `dashboard.view` dan `access.manage` untuk admin tidak dapat dinonaktifkan. `access.manage` juga tidak dapat diberikan kepada petugas atau anggota.

### Katalog, buku, dan eksemplar

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/books` | publik | Katalog dengan pencarian, filter, sorting, dan pagination |
| GET | `/books/:id` | publik | Detail buku, metadata, dan ringkasan ketersediaan |
| POST | `/books` | petugas/admin | Membuat buku |
| PATCH | `/books/:id` | petugas/admin | Memperbarui buku dan relasi penulis/kategori |
| DELETE | `/books/:id` | petugas/admin | Memindahkan buku ke tempat sampah (soft-delete) |
| GET | `/books/trash` | petugas/admin | Daftar buku di tempat sampah |
| POST | `/books/trash/:id/restore` | petugas/admin | Memulihkan buku dari tempat sampah |
| DELETE | `/books/trash/:id` | petugas/admin | Menghapus buku permanen dari tempat sampah (ditolak bila ada riwayat transaksi) |
| GET | `/books/:id/copies` | publik | Daftar eksemplar dan status |
| POST | `/books/:id/copies` | petugas/admin | Menambah eksemplar dengan barcode |
| GET | `/books/copies` | petugas/admin | Daftar eksemplar lintas buku dengan filter/pagination |
| PATCH | `/books/copies/:copyId` | petugas/admin | Mengubah metadata/status eksemplar |
| GET | `/books/copies/:copyId/history` | petugas/admin | Riwayat peminjaman eksemplar |
| GET | `/books/:id/reservations/queue` | petugas/admin | Antrean reservasi aktif untuk satu judul |
| GET | `/authors` | publik | Daftar penulis |
| POST | `/authors` | petugas/admin | Membuat penulis |
| PATCH | `/authors/:id` | petugas/admin | Memperbarui penulis |
| GET | `/categories` | publik | Daftar kategori |
| POST | `/categories` | petugas/admin | Membuat kategori |
| PATCH | `/categories/:id` | petugas/admin | Memperbarui kategori |

### Anggota dan pengguna

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/members` | petugas/admin | Daftar anggota dengan pencarian/filter/pagination |
| POST | `/members` | petugas/admin | Mendaftarkan anggota dan akun login |
| GET | `/members/me/summary` | login anggota | Ringkasan pinjaman, denda, dan reservasi sendiri |
| GET | `/members/:id` | pemilik/petugas/admin | Detail anggota |
| PATCH | `/members/:id` | pemilik/petugas/admin | Memperbarui profil terbatas |
| PATCH | `/members/:id/status` | petugas/admin | Mengubah status keanggotaan |
| GET | `/members/:id/loans` | pemilik/petugas/admin | Riwayat peminjaman anggota |
| GET | `/members/:id/fines` | pemilik/petugas/admin | Riwayat denda anggota |
| GET | `/members/:id/reservations` | pemilik/petugas/admin | Riwayat reservasi anggota |
| GET | `/users` | admin | Daftar akun admin/petugas |
| POST | `/users/staff` | admin | Membuat akun staf |
| PATCH | `/users/:id` | admin | Memperbarui nama, email, peran, atau password staf |
| PATCH | `/users/:id/status` | admin | Mengaktifkan/menonaktifkan akun staf |

### Peminjaman dan pengembalian

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/loans` | login | Anggota melihat miliknya; staf melihat semua |
| GET | `/loans/:id` | pemilik/petugas/admin | Detail peminjaman dan item |
| POST | `/loans` | petugas/admin | Membuat peminjaman transaksional (maks. 20 eksemplar) |
| POST | `/loans/:id/returns` | petugas/admin | Pengembalian sebagian/penuh beserta kondisi eksemplar |
| POST | `/loans/items/:id/renew` | pemilik/petugas/admin | Perpanjangan sesuai kebijakan dan prioritas reservasi |

### Reservasi

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/reservations` | login | Anggota melihat miliknya; staf melihat semua |
| POST | `/reservations` | anggota | Membuat antrean reservasi judul |
| PATCH | `/reservations/:id/cancel` | pemilik/petugas/admin | Membatalkan reservasi |
| POST | `/reservations/:id/ready` | petugas/admin | Menandai reservasi siap diambil |
| POST | `/reservations/:id/complete` | petugas/admin | Menyelesaikan reservasi |

### Denda

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/fines` | login | Anggota melihat miliknya; staf melihat semua |
| GET | `/fines/:id` | pemilik/petugas/admin | Detail denda |
| POST | `/fines/:id/pay` | petugas/admin | Mencatat pembayaran dan metode pembayaran |
| POST | `/fines/:id/waive` | admin | Membebaskan denda dengan catatan |

### Notifikasi, pengaturan, dan audit

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/notifications` | login | Notifikasi milik pengguna (maks. 100 terbaru) |
| PATCH | `/notifications/:id/read` | login | Menandai satu notifikasi dibaca |
| PATCH | `/notifications/read-all` | login | Menandai semua notifikasi dibaca |
| GET | `/settings` | petugas/admin | Membaca kebijakan perpustakaan |
| PATCH | `/settings` | admin | Mengubah kebijakan perpustakaan |
| GET | `/audit-logs` | admin | Audit log dengan pagination dan filter |

### Dashboard dan laporan

| Method | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/dashboard/summary` | petugas/admin | Ringkasan agregat dashboard |
| GET | `/reports/loans` | petugas/admin | Laporan peminjaman (`from`, `to`) |
| GET | `/reports/loans/export.csv` | petugas/admin | Ekspor CSV peminjaman |
| GET | `/reports/returns` | petugas/admin | Laporan pengembalian (`from`, `to`) |
| GET | `/reports/returns/export.csv` | petugas/admin | Ekspor CSV pengembalian |
| GET | `/reports/collection` | petugas/admin | Laporan koleksi dan ketersediaan |
| GET | `/reports/collection/export.csv` | petugas/admin | Ekspor CSV koleksi |
| GET | `/reports/fines` | petugas/admin | Laporan denda dan ringkasan status |
| GET | `/reports/fines/export.csv` | petugas/admin | Ekspor CSV denda |
| GET | `/reports/members` | petugas/admin | Laporan anggota |
| GET | `/reports/members/export.csv` | petugas/admin | Ekspor CSV anggota |
| GET | `/reports/reservations` | petugas/admin | Laporan reservasi |
| GET | `/reports/reservations/export.csv` | petugas/admin | Ekspor CSV reservasi |
| GET | `/reports/overdue` | petugas/admin | Laporan keterlambatan |
| GET | `/reports/overdue/export.csv` | petugas/admin | Ekspor CSV keterlambatan |

Untuk setiap jenis laporan di atas, endpoint ekspor juga tersedia sebagai `/reports/{type}/export.xls` (Excel) dan `/reports/{type}/export.pdf` (PDF). Nilai `{type}`: `collection`, `loans`, `returns`, `overdue`, `members`, `reservations`, `fines`. Filter `from`/`to` berlaku untuk `loans` dan `returns` pada semua format ekspor.
