import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from './app';

const suffix = `${Date.now()}`.slice(-7);
const memberPassword = 'Anggota12345!';
const admin = request.agent(app);
const staff = request.agent(app);
const member = request.agent(app);
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345!';
const staffPassword = process.env.SEED_STAFF_PASSWORD ?? 'Petugas12345!';

async function login(agent: ReturnType<typeof request.agent>, email: string, password: string) {
  const response = await agent.post('/api/v1/auth/login').send({ email, password });
  expect(response.status).toBe(200);
}

beforeAll(async () => {
  await login(admin, 'admin@perpustakaan.local', adminPassword);
  await login(staff, 'petugas@perpustakaan.local', staffPassword);
  await login(member, 'anggota@perpustakaan.local', memberPassword);
});

afterAll(async () => {
  const response = await admin.put('/api/v1/access').send({
    updates: [{ role: 'PETUGAS', permission: 'books.manage', allowed: true }],
  });
  expect(response.status).toBe(200);
});

describe('manage access', () => {
  it('hanya admin yang dapat melihat dan mengubah matriks', async () => {
    expect((await staff.get('/api/v1/access')).status).toBe(403);
    expect((await member.get('/api/v1/access')).status).toBe(403);

    const response = await admin.get('/api/v1/access');
    expect(response.status).toBe(200);
    expect(response.body.data.permissions.length).toBeGreaterThan(10);
    expect(response.body.data.matrix.ADMIN['access.manage']).toBe(true);
  });

  it('menolak perubahan izin yang dilindungi dan kunci tidak dikenal', async () => {
    const locked = await admin.put('/api/v1/access').send({
      updates: [{ role: 'ADMIN', permission: 'access.manage', allowed: false }],
    });
    expect(locked.status).toBe(422);

    const unknown = await admin.put('/api/v1/access').send({
      updates: [{ role: 'PETUGAS', permission: 'tidak.ada', allowed: true }],
    });
    expect(unknown.status).toBe(400);
  });

  it('memblokir endpoint saat izin peran dicabut', async () => {
    const revoke = await admin.put('/api/v1/access').send({
      updates: [{ role: 'PETUGAS', permission: 'books.manage', allowed: false }],
    });
    expect(revoke.status).toBe(200);

    try {
      const denied = await staff.post('/api/v1/books').send({ title: `Buku Terlarang ${suffix}` });
      expect(denied.status).toBe(403);
      expect(denied.body.message).toContain('tidak diizinkan');
    } finally {
      const restore = await admin.put('/api/v1/access').send({
        updates: [{ role: 'PETUGAS', permission: 'books.manage', allowed: true }],
      });
      expect(restore.status).toBe(200);
    }

    const allowed = await staff.get('/api/v1/books');
    expect(allowed.status).toBe(200);
  });
});
