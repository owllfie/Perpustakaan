# Menjalankan dan memelihara aplikasi

## Lingkungan lokal

1. Instal Bun 1.4.3, Docker, dan Docker Compose.
2. Salin `.env.example` menjadi `.env`, lalu isi `SESSION_SECRET` dengan nilai acak panjang.
3. Jalankan MySQL:

   ```bash
   docker compose up -d mysql
   ```

4. Pastikan `DATABASE_URL` mengarah ke `mysql://perpustakaan:perpustakaan_dev@localhost:3306/perpustakaan`. Nilai default sudah sesuai dengan `docker-compose.yml`.
5. Jalankan `bun install`, `bun run db:migrate`, dan `bun run db:seed`.
6. Jalankan `bun run dev`.

Hasil lokal:

- Backend: `http://localhost:3100` (`PORT` di `.env`).
- Frontend: `http://localhost:5173`.
- Proxy Vite meneruskan `/api` ke `API_PROXY_TARGET` (default contoh `http://localhost:3100`).

Perintah verifikasi:

```bash
bun run lint
bun run typecheck
bun run test
bun run build
```

Test integrasi memerlukan MySQL aktif dan akun hasil seed.

## Variabel environment

| Variabel | Keterangan |
|---|---|
| `NODE_ENV` | `development` atau `production` |
| `PORT` | Port backend (contoh lokal `3100`) |
| `API_PROXY_TARGET` | Target proxy Vite saat development |
| `DATABASE_URL` | Koneksi MySQL untuk aplikasi |
| `SHADOW_DATABASE_URL` | Hanya untuk `prisma migrate dev` lokal; jangan dipakai production |
| `FRONTEND_URL` | Origin frontend yang diizinkan CORS dan menerima cookie |
| `SESSION_SECRET` | Secret penandatangan JWT sesi; wajib acak dan kuat di production |
| `COOKIE_SECURE` | `true` di production (wajib HTTPS) |
| `SEED_ADMIN_PASSWORD` | Password akun admin saat seed |
| `SEED_STAFF_PASSWORD` | Password akun petugas saat seed |
| `SEED_MEMBER_PASSWORD` | Password akun anggota saat seed |

Jangan menyimpan `.env` atau kredensial production di repository.

## Production

### Build dan jalankan

```bash
bun install --frozen-lockfile
bun run build

# Terapkan migration yang sudah ter-review
cd backend
bunx prisma migrate deploy

# Jalankan backend hasil build
bun run start:prod   # setara: bun dist/src/server.js
```

Sajikan `frontend/dist` sebagai static site dan proxy `/api` ke backend pada origin yang sama. Contoh Nginx:

```nginx
server {
  listen 443 ssl;
  server_name perpustakaan.example.com;

  root /srv/perpustakaan/frontend/dist;
  index index.html;

  location /api/ {
    proxy_pass http://127.0.0.1:3100;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location / {
    try_files $uri /index.html;
  }
}
```

Checklist production:

- Gunakan password database dan `SESSION_SECRET` acak dari secret manager.
- Set `NODE_ENV=production`, `COOKIE_SECURE=true`, dan `FRONTEND_URL` ke origin resmi.
- Sesi memakai cookie `HttpOnly`, `SameSite=Strict`, dan `Secure` saat HTTPS. Pertahankan HTTPS dan jangan menambahkan endpoint mutasi lintas-origin tanpa perlindungan CSRF yang setara.
- Login dibatasi lima percobaan per alamat IP dalam 15 menit pada proses backend; production sebaiknya juga memakai rate limit di reverse proxy.
- Jalankan `prisma migrate deploy` sebelum merilis versi backend. Jangan memakai `migrate dev` atau `db:reset` di production.
- Jalankan backend dengan process manager (systemd, PM2, container orchestrator) dan simpan log terpusat.
- Batasi port database ke jaringan internal; jangan ekspos MySQL ke internet.
- Backup database secara terjadwal dan uji restore pada database terpisah.

## Backup dan restore MySQL

Backup dari host yang menjalankan Docker:

```bash
docker compose exec -T mysql mysqldump --single-transaction --routines --triggers \
  -u perpustakaan -pperpustakaan_dev perpustakaan > backup.sql
```

Atau langsung dari MySQL:

```bash
mysqldump --single-transaction --routines --triggers -u perpustakaan -p perpustakaan > backup.sql
```

Restore ke database kosong atau saat maintenance window:

```bash
mysql -u perpustakaan -p perpustakaan < backup.sql
```

Atau melalui container:

```bash
docker compose exec -T mysql mysql -u perpustakaan -pperpustakaan_dev perpustakaan < backup.sql
```

Uji restore secara berkala pada database terpisah. Jangan menyimpan password database di command history atau repository; gunakan file opsi kredensial atau secret manager.

Status verifikasi: backup/restore belum diuji pada lingkungan production target.
