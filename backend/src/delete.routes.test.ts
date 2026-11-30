import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from './app';
import { prisma } from './lib/prisma';

const suffix = `${Date.now()}`.slice(-7);
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345!';
const staffPassword = process.env.SEED_STAFF_PASSWORD ?? 'Petugas12345!';
const testPassword = 'HapusAman12345!';

const admin = request.agent(app);
const staff = request.agent(app);
const staleAdmin = request.agent(app);

const ids: {
  adminId?: number;
  authorFree?: number;
  authorUsed?: number;
  categoryFree?: number;
  categoryUsed?: number;
  book?: number;
  copyFree?: number;
  copyBorrowed?: number;
  copyHistory?: number;
  borrower?: number;
  memberFree?: number;
  memberFine?: number;
  staffUser?: number;
  extraAdmin?: number;
} = {};
const createdUserIds: number[] = [];

async function login(agent: ReturnType<typeof request.agent>, email: string, password: string) {
  const response = await agent.post('/api/v1/auth/login').send({ email, password });
  expect(response.status).toBe(200);
  expect(response.body.success).toBe(true);
  return response;
}

async function createMember(name: string, email: string, memberNumber: string) {
  const response = await staff.post('/api/v1/members').send({ name, email, password: testPassword, memberNumber });
  expect(response.status).toBe(201);
  createdUserIds.push(response.body.data.user.id);
  return response.body.data as { id: number; user: { id: number } };
}

beforeAll(async () => {
  const adminLogin = await login(admin, 'admin@perpustakaan.local', adminPassword);
  ids.adminId = adminLogin.body.data.id;
  await login(staff, 'petugas@perpustakaan.local', staffPassword);

  const freeAuthor = await admin.post('/api/v1/authors').send({ name: `Penulis Bebas ${suffix}` });
  expect(freeAuthor.status).toBe(201);
  ids.authorFree = freeAuthor.body.data.id;
  const usedAuthor = await admin.post('/api/v1/authors').send({ name: `Penulis Terpakai ${suffix}` });
  expect(usedAuthor.status).toBe(201);
  ids.authorUsed = usedAuthor.body.data.id;

  const freeCategory = await admin.post('/api/v1/categories').send({ name: `Kategori Bebas ${suffix}`, slug: `kategori-bebas-${suffix}` });
  expect(freeCategory.status).toBe(201);
  ids.categoryFree = freeCategory.body.data.id;
  const usedCategory = await admin.post('/api/v1/categories').send({ name: `Kategori Terpakai ${suffix}`, slug: `kategori-terpakai-${suffix}` });
  expect(usedCategory.status).toBe(201);
  ids.categoryUsed = usedCategory.body.data.id;

  const book = await admin.post('/api/v1/books').send({
    title: `Buku Hapus Aman ${suffix}`,
    isbn: `978${suffix}${Math.floor(Math.random() * 90 + 10)}`,
    authorIds: [ids.authorUsed],
    categoryIds: [ids.categoryUsed],
  });
  expect(book.status).toBe(201);
  ids.book = book.body.data.id;

  for (const [key, barcode] of [['copyFree', 'HPS-F'], ['copyBorrowed', 'HPS-B'], ['copyHistory', 'HPS-H']] as const) {
    const created = await admin.post(`/api/v1/books/${ids.book}/copies`).send({ barcode: `${barcode}-${suffix}`, shelfLocation: 'Rak Uji' });
    expect(created.status).toBe(201);
    ids[key] = created.body.data.id;
  }

  const borrower = await createMember(`Peminjam Uji ${suffix}`, `peminjam.hapus.${suffix}@perpustakaan.local`, `HPS-${suffix}-1`);
  ids.borrower = borrower.id;
  const memberFree = await createMember(`Anggota Bebas ${suffix}`, `anggota.bebas.${suffix}@perpustakaan.local`, `HPS-${suffix}-2`);
  ids.memberFree = memberFree.id;
  const memberFine = await createMember(`Anggota Denda ${suffix}`, `anggota.denda.${suffix}@perpustakaan.local`, `HPS-${suffix}-3`);
  ids.memberFine = memberFine.id;
  await prisma.fine.create({ data: { memberId: ids.memberFine, reason: 'OTHER', amount: 25_000, notes: 'Denda belum dibayar uji integrasi.' } });

  const activeLoan = await staff.post('/api/v1/loans').send({ memberId: ids.borrower, copyIds: [ids.copyBorrowed!] });
  expect(activeLoan.status).toBe(201);
  const historyLoan = await staff.post('/api/v1/loans').send({ memberId: ids.borrower, copyIds: [ids.copyHistory!] });
  expect(historyLoan.status).toBe(201);
  const returned = await staff.post(`/api/v1/loans/${historyLoan.body.data.id}/returns`).send({ items: [{ loanItemId: historyLoan.body.data.items[0].id, condition: 'GOOD' }] });
  expect(returned.status).toBe(200);

  const createdStaff = await admin.post('/api/v1/users/staff').send({ name: `Petugas Uji ${suffix}`, email: `petugas.hapus.${suffix}@perpustakaan.local`, password: testPassword, role: 'PETUGAS' });
  expect(createdStaff.status).toBe(201);
  ids.staffUser = createdStaff.body.data.id;
  createdUserIds.push(ids.staffUser!);

  const createdAdmin = await admin.post('/api/v1/users/staff').send({ name: `Admin Uji ${suffix}`, email: `admin.hapus.${suffix}@perpustakaan.local`, password: testPassword, role: 'ADMIN' });
  expect(createdAdmin.status).toBe(201);
  ids.extraAdmin = createdAdmin.body.data.id;
  createdUserIds.push(ids.extraAdmin!);
  await login(staleAdmin, `admin.hapus.${suffix}@perpustakaan.local`, testPassword);
  const deactivateExtra = await admin.delete(`/api/v1/users/${ids.extraAdmin}`);
  expect(deactivateExtra.status).toBe(200);
});

afterAll(async () => {
  const memberIds = [ids.borrower, ids.memberFree, ids.memberFine].filter((value): value is number => Boolean(value));
  if (memberIds.length) {
    await prisma.fine.deleteMany({ where: { memberId: { in: memberIds } } });
    await prisma.loanItem.deleteMany({ where: { transaction: { memberId: { in: memberIds } } } });
    await prisma.loanTransaction.deleteMany({ where: { memberId: { in: memberIds } } });
    await prisma.reservation.deleteMany({ where: { memberId: { in: memberIds } } });
    await prisma.member.deleteMany({ where: { id: { in: memberIds } } });
  }
  if (createdUserIds.length) {
    await prisma.notification.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.auditLog.deleteMany({ where: { userId: { in: createdUserIds } } });
  }
  if (ids.book) {
    await prisma.bookCopy.deleteMany({ where: { bookId: ids.book } });
    await prisma.bookAuthor.deleteMany({ where: { bookId: ids.book } });
    await prisma.bookCategory.deleteMany({ where: { bookId: ids.book } });
    await prisma.book.deleteMany({ where: { id: ids.book } });
  }
  if (ids.categoryFree) await prisma.category.deleteMany({ where: { id: ids.categoryFree } });
  if (ids.categoryUsed) await prisma.category.deleteMany({ where: { id: ids.categoryUsed } });
  if (ids.authorFree) await prisma.author.deleteMany({ where: { id: ids.authorFree } });
  if (ids.authorUsed) await prisma.author.deleteMany({ where: { id: ids.authorUsed } });
  if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  await prisma.$disconnect();
});

describe('DELETE /api/v1/authors/:id', () => {
  it('menolak penghapusan penulis yang masih digunakan buku (409)', async () => {
    const response = await staff.delete(`/api/v1/authors/${ids.authorUsed}`);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
    expect(await prisma.author.findUnique({ where: { id: ids.authorUsed } })).not.toBeNull();
  });

  it('menghapus penulis tanpa buku dan mencatat audit (200)', async () => {
    const response = await staff.delete(`/api/v1/authors/${ids.authorFree}`);
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeNull();
    expect(await prisma.author.findUnique({ where: { id: ids.authorFree } })).toBeNull();
    const log = await prisma.auditLog.findFirst({ where: { action: 'AUTHOR_DELETED', entityId: ids.authorFree } });
    expect(log).not.toBeNull();
  });
});

describe('DELETE /api/v1/categories/:id', () => {
  it('menolak penghapusan kategori yang masih digunakan buku (409)', async () => {
    const response = await staff.delete(`/api/v1/categories/${ids.categoryUsed}`);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
    expect(await prisma.category.findUnique({ where: { id: ids.categoryUsed } })).not.toBeNull();
  });

  it('menghapus kategori tanpa buku dan mencatat audit (200)', async () => {
    const response = await staff.delete(`/api/v1/categories/${ids.categoryFree}`);
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeNull();
    expect(await prisma.category.findUnique({ where: { id: ids.categoryFree } })).toBeNull();
    const log = await prisma.auditLog.findFirst({ where: { action: 'CATEGORY_DELETED', entityId: ids.categoryFree } });
    expect(log).not.toBeNull();
  });
});

describe('DELETE /api/v1/books/copies/:id', () => {
  it('menolak penghapusan eksemplar yang sedang dipinjam (409)', async () => {
    const response = await staff.delete(`/api/v1/books/copies/${ids.copyBorrowed}`);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
    expect(await prisma.bookCopy.findUnique({ where: { id: ids.copyBorrowed } })).not.toBeNull();
  });

  it('menolak penghapusan eksemplar tersedia yang punya riwayat peminjaman (409)', async () => {
    const copy = await prisma.bookCopy.findUniqueOrThrow({ where: { id: ids.copyHistory } });
    expect(copy.status).toBe('AVAILABLE');
    const response = await staff.delete(`/api/v1/books/copies/${ids.copyHistory}`);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
    expect(await prisma.bookCopy.findUnique({ where: { id: ids.copyHistory } })).not.toBeNull();
  });

  it('menghapus eksemplar tersedia tanpa riwayat dan mencatat audit (200)', async () => {
    const response = await staff.delete(`/api/v1/books/copies/${ids.copyFree}`);
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeNull();
    expect(await prisma.bookCopy.findUnique({ where: { id: ids.copyFree } })).toBeNull();
    const log = await prisma.auditLog.findFirst({ where: { action: 'COPY_DELETED', entityId: ids.copyFree } });
    expect(log).not.toBeNull();
  });
});

describe('DELETE /api/v1/members/:id', () => {
  it('menolak penonaktifan anggota dengan peminjaman aktif (409)', async () => {
    const response = await staff.delete(`/api/v1/members/${ids.borrower}`);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
  });

  it('menolak penonaktifan anggota dengan denda belum dibayar (409)', async () => {
    const response = await staff.delete(`/api/v1/members/${ids.memberFine}`);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
  });

  it('menonaktifkan anggota tanpa riwayat tanpa menghapus data (200)', async () => {
    const response = await staff.delete(`/api/v1/members/${ids.memberFree}`);
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeNull();
    const member = await prisma.member.findUniqueOrThrow({ where: { id: ids.memberFree } });
    expect(member.status).toBe('INACTIVE');
    const user = await prisma.user.findUniqueOrThrow({ where: { id: member.userId } });
    expect(user.isActive).toBe(false);
    const log = await prisma.auditLog.findFirst({ where: { action: 'MEMBER_DEACTIVATED', entityId: ids.memberFree } });
    expect(log).not.toBeNull();
  });
});

describe('DELETE /api/v1/users/:id', () => {
  it('menolak penonaktifan akun sendiri (409)', async () => {
    const response = await admin.delete(`/api/v1/users/${ids.adminId}`);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ success: false, data: null, meta: null });
  });

  it('menolak penonaktifan admin aktif terakhir (409)', async () => {
    const targetId = ids.adminId!;
    const targetBefore = await prisma.user.findUniqueOrThrow({ where: { id: targetId }, select: { isActive: true } });
    const otherAdmins = await prisma.user.findMany({
      where: { role: 'ADMIN', isActive: true, id: { not: targetId } },
      select: { id: true },
    });
    const otherIds = otherAdmins.map((item) => item.id);
    await prisma.user.updateMany({ where: { id: { in: otherIds } }, data: { isActive: false } });

    try {
      expect(await prisma.user.count({ where: { role: 'ADMIN', isActive: true } })).toBe(1);
      const response = await staleAdmin.delete(`/api/v1/users/${targetId}`);
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ success: false, data: null, meta: null });
    } finally {
      await prisma.user.update({ where: { id: targetId }, data: { isActive: targetBefore.isActive } });
      if (otherIds.length) await prisma.user.updateMany({ where: { id: { in: otherIds } }, data: { isActive: true } });
    }
  });

  it('menonaktifkan akun staf tanpa menghapus data dan mencatat audit (200)', async () => {
    const response = await admin.delete(`/api/v1/users/${ids.staffUser}`);
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeNull();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: ids.staffUser } });
    expect(user.isActive).toBe(false);
    const log = await prisma.auditLog.findFirst({ where: { action: 'STAFF_DEACTIVATED', entityId: ids.staffUser } });
    expect(log).not.toBeNull();
  });

  it('menolak petugas dari endpoint pengguna (403)', async () => {
    const response = await staff.delete(`/api/v1/users/${ids.staffUser}`);
    expect(response.status).toBe(403);
  });
});
