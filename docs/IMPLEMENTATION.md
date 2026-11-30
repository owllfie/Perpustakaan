# Status implementasi

Diperbarui: 17 November 2026.

## Ringkasan

Fondasi, backend, frontend, database, dan pengujian utama sudah berjalan end-to-end di lingkungan lokal (Docker MySQL 8.4 + Bun 1.4.3). Penyiapan production aktual dan uji restore di lingkungan target belum dilakukan.

## Checklist

### Fondasi dan database

- [x] Struktur monorepo React/Vite dan Express/TypeScript.
- [x] Schema Prisma relasional untuk seluruh entitas inti.
- [x] Migration `20261117041831_init` diterapkan ke database kosong.
- [x] Indeks, foreign key, unique constraint, dan aturan arsip/soft-delete.
- [x] Seed idempotent: pengaturan, kategori, penulis, buku/eksemplar, admin, petugas, dan anggota bawaan.
- [x] Docker Compose MySQL 8.4 dengan healthcheck dan grant shadow database.
- [x] Format respons dan error konsisten.
- [x] Bun 1.4.3 sebagai runtime dan package manager; `.nvmrc` untuk kompatibilitas Node 20.
- [x] `.gitignore`/`.dockerignore` mencegah secret, dependency, build, dan backup lokal ikut tersimpan.

### Autentikasi dan hak akses

- [x] Login/logout/me dengan bcrypt dan cookie sesi HttpOnly.
- [x] Session restore di frontend dan redirect berdasarkan peran.
- [x] Rate limit login per alamat IP.
- [x] Middleware peran dan otorisasi resource (anggota hanya melihat data sendiri).
- [x] Perubahan password sendiri.
- [x] Route guard frontend untuk anggota, petugas/admin, dan admin.

### Master data

- [x] CRUD buku dengan metadata, pencarian, filter kategori/penulis, sorting, dan pagination.
- [x] CRUD penulis dan kategori.
- [x] CRUD eksemplar/barcode, daftar eksemplar lintas buku, dan riwayat eksemplar.
- [x] CRUD anggota, pencarian/pagination, perubahan status, dan halaman detail anggota.
- [x] Riwayat peminjaman, denda, dan reservasi per anggota.
- [x] Pengelolaan akun staf admin/petugas, termasuk edit dan aktif/nonaktif.

### Operasional perpustakaan

- [x] Peminjaman transaksional dengan validasi status anggota dan ketersediaan eksemplar.
- [x] Pengembalian sebagian/penuh dan pembaruan status transaksi.
- [x] Perpanjangan dengan batas kebijakan dan prioritas reservasi.
- [x] Reservasi tingkat judul, antrean, pembatalan, penandaan siap, dan penyelesaian.
- [x] Promosi otomatis antrean `WAITING` menjadi `READY` saat eksemplar dikembalikan.
- [x] Perhitungan, pembayaran, dan pembebasan denda.
- [x] Notifikasi otomatis untuk peminjaman, pengembalian, perpanjangan, reservasi, dan denda.
- [x] Audit log append-only untuk operasi penting.

### Laporan dan dashboard

- [x] Dashboard agregat petugas/admin dan ringkasan anggota.
- [x] Overview publik (statistik, buku terbaru, kategori populer, informasi perpustakaan).
- [x] Laporan peminjaman, pengembalian, denda, anggota, reservasi, keterlambatan, dan koleksi.
- [x] Ekspor CSV untuk peminjaman, pengembalian, denda, anggota, reservasi, keterlambatan, dan koleksi.
- [x] Filter periode pada laporan yang memerlukan.

### Frontend

- [x] Layout publik, autentikasi, dan halaman 404.
- [x] Beranda publik dan katalog dengan pencarian/filter/urutan/pagination.
- [x] Detail buku dengan metadata, ketersediaan eksemplar, dan aksi sesuai peran.
- [x] Area anggota: dashboard, profil, peminjaman, riwayat, reservasi, denda, notifikasi.
- [x] Area petugas/admin: dashboard, buku, tambah/detail buku, eksemplar, penulis, kategori, anggota, peminjaman, pembuatan peminjaman, pengembalian, reservasi, denda, laporan, notifikasi, pengaturan.
- [x] Area admin: pengguna staf dan audit log.
- [x] Loading, empty state, error state, validasi form, dan konfirmasi aksi.
- [x] Desain responsif tanpa data hard-coded; seluruh data berasal dari API.

### Kualitas dan verifikasi

- [x] Type-check backend dan frontend.
- [x] Lint backend dan frontend (ESLint flat config).
- [x] Test backend: 3 smoke test + 27 test integrasi API dengan MySQL.
- [x] Test frontend: 13 test (helper format, komponen UI, halaman katalog).
- [x] Production build backend dan frontend.
- [x] Verifikasi runtime: health check, overview publik, login admin, `/auth/me`, daftar eksemplar, ekspor CSV.
- [x] Dokumentasi instalasi, API, database, deployment, backup, dan restore.

### Belum dilakukan

- [ ] Penyiapan production aktual (HTTPS, reverse proxy, process manager, secret manager).
- [ ] Uji restore backup pada lingkungan target.
- [ ] Test E2E browser otomatis (Playwright/Cypress); alur utama saat ini diverifikasi melalui test integrasi API dan smoke test manual.

## Hasil verifikasi terakhir

Dijalankan dari root proyek dengan MySQL Docker aktif:

```text
bun run lint       -> 0 error
bun run typecheck  -> backend dan frontend lulus
bun run test       -> backend 30/30, frontend 13/13
bun run build      -> backend dist dan frontend dist berhasil
```

Verifikasi API langsung pada `http://localhost:3100`:

- `GET /api/v1/health` mengembalikan status `ok`.
- `GET /api/v1/public/overview` mengembalikan statistik dan koleksi terbaru.
- Login `admin@perpustakaan.local` berhasil dan cookie sesi dapat dipakai untuk `GET /api/v1/auth/me`.
- `GET /api/v1/books/copies` dan ekspor CSV laporan berhasil untuk sesi staf.

## Catatan lingkungan

- Port backend lokal memakai `3100` karena port `3000` dipakai aplikasi lain. Nilai diatur melalui `PORT` dan `API_PROXY_TARGET`.
- Frontend development berjalan di `http://localhost:5173` dan mem-proxy `/api` ke backend.
- Test integrasi membuat dan membersihkan kategori, buku, eksemplar, anggota, denda, dan reservasi miliknya sendiri; database harus sudah dimigrasi dan di-seed.
