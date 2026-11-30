import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Baca satu nilai dari .env root tanpa memuat NODE_ENV ke proses Vite,
// agar build production tidak berubah menjadi build development.
function rootEnvValue(key: string): string | undefined {
  const file = path.join(rootDir, '.env');
  if (!fs.existsSync(file)) return undefined;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match?.[1] === key) return match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return undefined;
}

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': process.env.API_PROXY_TARGET || rootEnvValue('API_PROXY_TARGET') || 'http://localhost:3100',
    },
  },
});
