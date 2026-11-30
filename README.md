# Sistem Informasi Perpustakaan

Aplikasi perpustakaan berbasis React, Express, TypeScript, Prisma, dan MySQL. Mencakup katalog publik, area anggota, serta area operasional petugas dan admin.

## Fitur utama

- **Publik** — beranda ringkas, katalog dengan pencarian/filter/urutan, detail buku, dan login.
- **Anggota** — dashboard ringkasan, profil, peminjaman aktif, riwayat, reservasi, dan denda.
- **Petugas/admin** — dashboard, master buku/penulis/kategori/eksemplar, anggota, peminjaman, pengembalian, reservasi, denda, laporan dengan ekspor CSV/Excel/PDF dan cetak, pengaturan, serta audit log.
- **Admin** — pengelolaan akun staf dan pembebasan denda.
- **Backend** — sesi cookie HttpOnly, bcrypt, rate limit login, audit log, transaksi peminjaman/pengembalian, antrean reservasi otomatis, dan perhitungan denda.

## Persyaratan

- [Bun](https://bun.sh) 1.4.3
- Docker dan Docker Compose, atau MySQL 8+ yang sudah berjalan
- Node.js 20 compatible runtime (Bun sudah menyediakannya)

## Menjalankan lokal

1. Instal dependency:

   ```bash
   bun install
   ```

2. Salin environment dan sesuaikan nilainya:

   ```bash
   cp .env.example .env
   ```

   Minimal isi `SESSION_SECRET` dengan string acak panjang. Nilai default development sudah cocok dengan `docker-compose.yml`.

3. Jalankan MySQL:

   ```bash
   docker compose up -d mysql
   ```

   Container `mysql:8.4` membuat database `perpustakaan`, user aplikasi, dan grant shadow database untuk `prisma migrate dev`.

4. Terapkan migration dan seed:

   ```bash
   bun run db:migrate
   bun run db:seed
   ```

   Seed bersifat idempotent dan mengisi pengaturan, kategori, penulis, contoh buku/eksemplar, serta akun demo.

### Menjalankan seluruh aplikasi dengan Docker

Untuk menjalankan MySQL, backend, dan frontend sekaligus:

```bash
docker compose up -d --build
```

Setelah container sehat, buka <http://localhost:8080>. Frontend disajikan oleh Nginx dan meneruskan `/api` ke backend di dalam jaringan Docker. Backend juga tersedia langsung di <http://localhost:3100>.

Migration dijalankan otomatis saat container backend mulai. Seed hanya perlu dijalankan sekali setelah migration:

```bash
docker compose exec backend bun run --cwd backend db:seed
```

Untuk menghentikan seluruh layanan:

```bash
docker compose down
```

5. Jalankan backend dan frontend:

   ```bash
   bun run dev
   ```

- Backend: <http://localhost:3100> (health: <http://localhost:3100/api/v1/health>)
- Frontend lokal: <http://localhost:5173> (proxy `/api` ke backend melalui `API_PROXY_TARGET`)
- Frontend Docker: <http://localhost:8080> (Nginx meneruskan `/api` ke backend)

Port backend diatur lewat `PORT` di `.env`. Contoh memakai `3100` agar tidak bentrok dengan aplikasi lain di port `3000`.

## Akun bawaan

| Peran | Email | Password |
|---|---|---|
| Admin | `admin@perpustakaan.local` | `Admin12345!` |
| Petugas | `petugas@perpustakaan.local` | `Petugas12345!` |
| Anggota | `anggota@perpustakaan.local` | `Anggota12345!` |

Password seed dapat diganti melalui `SEED_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD`, dan `SEED_MEMBER_PASSWORD` sebelum menjalankan seed pertama. Jangan gunakan kredensial bawaan di production.

## Perintah penting

| Perintah | Keterangan |
|---|---|
| `bun run dev` | Menjalankan backend (watch) dan frontend (Vite) bersamaan |
| `bun run lint` | Lint backend dan frontend dengan ESLint |
| `bun run typecheck` | Type-check backend dan frontend |
| `bun run test` | Test backend (Vitest + MySQL) lalu frontend |
| `bun run build` | Build backend ke `backend/dist` dan frontend ke `frontend/dist` |
| `bun run db:migrate` | `prisma migrate dev` (lokal) |
| `bun run db:seed` | Seed idempotent |
| `bun run db:reset` | Reset database lalu migration dan seed ulang |
| `bun run prisma:generate` | Generate Prisma Client |

Test integrasi memerlukan MySQL yang berjalan dan akun seed di atas. Test membuat dan membersihkan datanya sendiri.

## Struktur

```text
backend/   Express API, Prisma schema/migration/seed, test
frontend/  React + Vite + React Router
docs/      API, database, deployment, dan status implementasi
docker/    Init SQL MySQL untuk grant shadow database
```

## Dokumentasi

- [Status implementasi](docs/IMPLEMENTATION.md)
- [API](docs/API.md)
- [Database](docs/DATABASE.md)
- [Deployment, backup, dan restore](docs/DEPLOYMENT.md)
