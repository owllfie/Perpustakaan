import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

config({ path: '../.env' });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'bun prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
    // Hanya untuk `prisma migrate dev` lokal; production memakai `migrate deploy`.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
