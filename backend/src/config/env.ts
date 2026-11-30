import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

// Satu file .env di root monorepo. Cari beberapa kandidat agar tetap bekerja
// saat dijalankan dari backend, root, maupun hasil build di dist/.
const candidates = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../.env'),
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../../../.env'),
];

const envPath = candidates.find((candidate) => fs.existsSync(candidate));
if (envPath) dotenv.config({ path: envPath });
