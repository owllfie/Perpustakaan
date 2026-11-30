import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from './app';
import { prisma } from './lib/prisma';

const suffix = `${Date.now()}`.slice(-7);
const admin = request.agent(app);
const ids: { book?: number } = {};

async function login() {
  const response = await admin.post('/api/v1/auth/login').send({
    email: 'admin@perpustakaan.local',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345!',
  });
  expect(response.status).toBe(200);
}

beforeAll(async () => {
  await login();
  const created = await admin.post('/api/v1/books').send({
    title: `Buku Tempat Sampah ${suffix}`,
    isbn: `979${suffix}${Math.floor(Math.random() * 90 + 10)}`,
  });
  expect(created.status).toBe(201);
  ids.book = created.body.data.id;
});

afterAll(async () => {
  if (ids.book) await prisma.book.deleteMany({ where: { id: ids.book } });
  await prisma.$disconnect();
});

describe('tempat sampah buku', () => {
  it('memindahkan buku yang dihapus ke tempat sampah', async () => {
    const response = await admin.delete(`/api/v1/books/${ids.book}`);
    expect(response.status).toBe(200);
    expect(response.body.message).toContain('tempat sampah');
    const trashedBook = await prisma.book.findUniqueOrThrow({ where: { id: ids.book } });
    expect(trashedBook.deletedAt).not.toBeNull();
  });

  it('menampilkan buku yang dihapus di tempat sampah', async () => {
    const response = await admin.get('/api/v1/books/trash');
    expect(response.status).toBe(200);
    expect(response.body.data.some((item: { id: number }) => item.id === ids.book)).toBe(true);
  });

  it('memulihkan buku dari tempat sampah', async () => {
    const response = await admin.post(`/api/v1/books/trash/${ids.book}/restore`);
    expect(response.status).toBe(200);
    expect(await prisma.book.findUniqueOrThrow({ where: { id: ids.book } })).toMatchObject({ deletedAt: null });
    expect((await admin.get(`/api/v1/books/${ids.book}`)).status).toBe(200);
  });

  it('menghapus permanen buku dari tempat sampah', async () => {
    expect((await admin.delete(`/api/v1/books/${ids.book}`)).status).toBe(200);
    const response = await admin.delete(`/api/v1/books/trash/${ids.book}`);
    expect(response.status).toBe(200);
    expect(await prisma.book.findUnique({ where: { id: ids.book } })).toBeNull();
    const trash = await admin.get('/api/v1/books/trash');
    expect(trash.body.data.some((item: { id: number }) => item.id === ids.book)).toBe(false);
  });
});
