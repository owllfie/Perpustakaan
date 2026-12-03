import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: '../.env' });

// Fallback hanya untuk perintah yang tidak memerlukan koneksi DB nyata,
// seperti `prisma generate` saat install/build frontend di Vercel.
// Deployment backend/production harus tetap menyediakan DATABASE_URL.
const databaseUrl = process.env.DATABASE_URL?.trim() || 'mysql://127.0.0.1:3306/perpustakaan';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'bun prisma/seed.ts',
  },
  datasource: {
    url: databaseUrl,
    // Hanya untuk `prisma migrate dev` lokal; production memakai `migrate deploy`.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
