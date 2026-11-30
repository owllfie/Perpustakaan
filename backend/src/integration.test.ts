import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from './app';
import { prisma } from './lib/prisma';

const suffix = `${Date.now()}`.slice(-7);
const title = `Buku Integrasi ${suffix}`;
const barcode = `TST-${suffix}-01`;
const memberEmail = `anggota.tes.${suffix}@perpustakaan.local`;
const memberNumber = `TST-${suffix}`;
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345!';
const staffPassword = process.env.SEED_STAFF_PASSWORD ?? 'Petugas12345!';
const memberPassword = 'Anggota12345!';

const admin = request.agent(app);
const staff = request.agent(app);
const member = request.agent(app);

const ids: { category?: number; author?: number; book?: number; copy?: number; member?: number; userId?: number } = {};
let loanId = 0;
let loanItemId = 0;
let firstFineId = 0;

async function login(agent: ReturnType<typeof request.agent>, email: string, password: string) {
  const response = await agent.post('/api/v1/auth/login').send({ email, password });
  expect(response.status).toBe(200);
  expect(response.body.success).toBe(true);
  return response;
}

beforeAll(async () => {
  await login(admin, 'admin@perpustakaan.local', adminPassword);
  await login(staff, 'petugas@perpustakaan.local', staffPassword);

  const category = await admin.post('/api/v1/categories').send({ name: `Kategori ${suffix}`, slug: `kategori-${suffix}`, description: 'Kategori uji integrasi.' });
  expect(category.status).toBe(201);
  ids.category = category.body.data.id;

  const author = await admin.post('/api/v1/authors').send({ name: `Penulis ${suffix}`, biography: 'Penulis uji integrasi.' });
  expect(author.status).toBe(201);
  ids.author = author.body.data.id;

  const book = await admin.post('/api/v1/books').send({
    title,
    isbn: `978${suffix}`,
    publisher: 'Penerbit Uji',
    publicationYear: 2024,
    description: 'Buku untuk pengujian integrasi.',
    authorIds: [ids.author],
    categoryIds: [ids.category],
  });
  expect(book.status).toBe(201);
  ids.book = book.body.data.id;

  const copy = await admin.post(`/api/v1/books/${ids.book}/copies`).send({ barcode, shelfLocation: 'Rak Uji', condition: 'GOOD' });
  expect(copy.status).toBe(201);
  ids.copy = copy.body.data.id;

  const createdMember = await staff.post('/api/v1/members').send({
    name: `Anggota Tes ${suffix}`,
    email: memberEmail,
    password: memberPassword,
    memberNumber,
    phone: '081200000001',
    address: 'Jl. Pengujian No. 1',
  });
  expect(createdMember.status).toBe(201);
  ids.member = createdMember.body.data.id;
  ids.userId = createdMember.body.data.user.id;
  await login(member, memberEmail, memberPassword);
});

afterAll(async () => {
  if (ids.member) {
    const fines = await prisma.fine.findMany({ where: { memberId: ids.member }, select: { id: true } });
    await prisma.fine.deleteMany({ where: { id: { in: fines.map((fine) => fine.id) } } });
    await prisma.loanItem.deleteMany({ where: { transaction: { memberId: ids.member } } });
    await prisma.loanTransaction.deleteMany({ where: { memberId: ids.member } });
    await prisma.reservation.deleteMany({ where: { memberId: ids.member } });
  }
  if (ids.userId) await prisma.notification.deleteMany({ where: { userId: ids.userId } });
  if (ids.book) {
    await prisma.bookCopy.deleteMany({ where: { bookId: ids.book } });
    await prisma.bookAuthor.deleteMany({ where: { bookId: ids.book } });
    await prisma.bookCategory.deleteMany({ where: { bookId: ids.book } });
    await prisma.book.deleteMany({ where: { id: ids.book } });
  }
  if (ids.category) await prisma.category.deleteMany({ where: { id: ids.category } });
  if (ids.author) await prisma.author.deleteMany({ where: { id: ids.author } });
  if (ids.member) await prisma.member.deleteMany({ where: { id: ids.member } });
  if (ids.userId) await prisma.user.deleteMany({ where: { id: ids.userId } });
  await prisma.$disconnect();
});

describe('autentikasi dan otorisasi', () => {
  it('mengembalikan profil sesi admin', async () => {
    const response = await admin.get('/api/v1/auth/me');
    expect(response.status).toBe(200);
    expect(response.body.data.role).toBe('ADMIN');
  });

  it('menolak password yang salah', async () => {
    const response = await request(app).post('/api/v1/auth/login').send({ email: 'admin@perpustakaan.local', password: 'password-salah' });
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('menolak anggota dari endpoint staf', async () => {
    const response = await member.get('/api/v1/members');
    expect(response.status).toBe(403);
  });

  it('menolak petugas dari pengelolaan akun staf', async () => {
    const response = await staff.get('/api/v1/users');
    expect(response.status).toBe(403);
  });

  it('mengizinkan admin memuat daftar akun staf', async () => {
    const response = await admin.get('/api/v1/users');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });

  it('menolak pengunjung dari laporan internal', async () => {
    const response = await request(app).get('/api/v1/reports/collection');
    expect(response.status).toBe(401);
  });
});

describe('katalog dan master data', () => {
  it('menampilkan buku baru pada katalog publik', async () => {
    const response = await request(app).get(`/api/v1/books?q=${encodeURIComponent(title)}`);
    expect(response.status).toBe(200);
    expect(response.body.data.some((book: { id: number }) => book.id === ids.book)).toBe(true);
  });

  it('memuat detail buku dengan penulis dan kategori', async () => {
    const response = await request(app).get(`/api/v1/books/${ids.book}`);
    expect(response.status).toBe(200);
    expect(response.body.data.authors[0].author.name).toContain(suffix);
    expect(response.body.data.categories[0].category.slug).toBe(`kategori-${suffix}`);
  });

  it('memperbarui metadata buku dan eksemplar', async () => {
    const book = await staff.patch(`/api/v1/books/${ids.book}`).send({ edition: 'Edisi Uji', language: 'Indonesia', pageCount: 123 });
    expect(book.status).toBe(200);
    expect(book.body.data.edition).toBe('Edisi Uji');

    const copy = await staff.patch(`/api/v1/books/copies/${ids.copy}`).send({ status: 'MAINTENANCE', condition: 'MINOR_DAMAGE' });
    expect(copy.status).toBe(200);
    expect(copy.body.data.status).toBe('MAINTENANCE');

    const restore = await staff.patch(`/api/v1/books/copies/${ids.copy}`).send({ status: 'AVAILABLE', condition: 'GOOD' });
    expect(restore.status).toBe(200);
    expect(restore.body.data.status).toBe('AVAILABLE');
  });

  it('memuat daftar eksemplar untuk staf', async () => {
    const response = await staff.get(`/api/v1/books/copies?q=${encodeURIComponent(barcode)}`);
    expect(response.status).toBe(200);
    expect(response.body.data[0].book.title).toBe(title);
  });
});

describe('siklus peminjaman dan pengembalian', () => {
  it('membuat peminjaman untuk anggota aktif dan eksemplar tersedia', async () => {
    const response = await staff.post('/api/v1/loans').send({ memberId: ids.member, copyIds: [ids.copy], notes: 'Peminjaman uji.' });
    expect(response.status).toBe(201);
    loanId = response.body.data.id;
    loanItemId = response.body.data.items[0].id;

    const copy = await prisma.bookCopy.findUniqueOrThrow({ where: { id: ids.copy } });
    expect(copy.status).toBe('BORROWED');
  });

  it('menolak peminjaman kedua untuk eksemplar yang sama', async () => {
    const response = await staff.post('/api/v1/loans').send({ memberId: ids.member, copyIds: [ids.copy] });
    expect(response.status).toBe(409);
  });

  it('menampilkan peminjaman milik anggota pada daftar anggota', async () => {
    const response = await member.get('/api/v1/loans');
    expect(response.status).toBe(200);
    expect(response.body.data.some((loan: { id: number }) => loan.id === loanId)).toBe(true);
  });

  it('membatasi detail peminjaman hanya untuk pemiliknya', async () => {
    const otherMember = await prisma.member.findFirst({ where: { id: { not: ids.member ?? 0 } } });
    if (!otherMember) return;
    const otherUser = await prisma.user.findUniqueOrThrow({ where: { id: otherMember.userId } });
    const agent = request.agent(app);
    const session = await agent.post('/api/v1/auth/login').send({ email: otherUser.email, password: memberPassword });
    if (session.status !== 200) return;
    const response = await agent.get(`/api/v1/loans/${loanId}`);
    expect(response.status).toBe(403);
  });

  it('memperpanjang peminjaman sekali lalu menolak perpanjangan berikutnya', async () => {
    const first = await staff.post(`/api/v1/loans/items/${loanItemId}/renew`);
    expect(first.status).toBe(200);
    const second = await staff.post(`/api/v1/loans/items/${loanItemId}/renew`);
    expect(second.status).toBe(422);
  });

  it('mencatat pengembalian dan mengubah status eksemplar serta transaksi', async () => {
    const response = await staff.post(`/api/v1/loans/${loanId}/returns`).send({ items: [{ loanItemId, condition: 'GOOD' }] });
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('COMPLETED');
    const copy = await prisma.bookCopy.findUniqueOrThrow({ where: { id: ids.copy } });
    expect(copy.status).toBe('AVAILABLE');
  });
});

describe('reservasi dan masa pengambilan', () => {
  it('membuat reservasi anggota dan mencegah duplikasi aktif', async () => {
    const created = await member.post('/api/v1/reservations').send({ bookId: ids.book });
    expect(created.status).toBe(201);
    const duplicate = await member.post('/api/v1/reservations').send({ bookId: ids.book });
    expect(duplicate.status).toBe(409);

    const ready = await staff.post(`/api/v1/reservations/${created.body.data.id}/ready`);
    expect(ready.status).toBe(200);
    expect(ready.body.data.status).toBe('READY');

    const complete = await staff.post(`/api/v1/reservations/${created.body.data.id}/complete`);
    expect(complete.status).toBe(200);
    expect(complete.body.data.status).toBe('COMPLETED');
  });

  it('mengizinkan anggota membatalkan reservasi yang masih menunggu', async () => {
    const created = await member.post('/api/v1/reservations').send({ bookId: ids.book });
    expect(created.status).toBe(201);
    const cancelled = await member.patch(`/api/v1/reservations/${created.body.data.id}/cancel`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');
  });

  it('menampilkan antrean reservasi untuk staf', async () => {
    const response = await staff.get(`/api/v1/books/${ids.book}/reservations/queue`);
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });
});

describe('denda keterlambatan', () => {
  it('menghitung denda berdasarkan hari keterlambatan dan tarif pengaturan', async () => {
    const loan = await staff.post('/api/v1/loans').send({ memberId: ids.member, copyIds: [ids.copy] });
    expect(loan.status).toBe(201);
    const itemId = loan.body.data.items[0].id;
    const settings = await prisma.librarySetting.findFirstOrThrow();
    const dueAt = new Date(Date.now() - 3 * 86_400_000 + 120_000);
    await prisma.loanItem.update({ where: { id: itemId }, data: { dueAt } });

    const returned = await staff.post(`/api/v1/loans/${loan.body.data.id}/returns`).send({ items: [{ loanItemId: itemId, condition: 'GOOD' }] });
    expect(returned.status).toBe(200);

    const fine = await prisma.fine.findFirstOrThrow({ where: { loanItemId: itemId, reason: 'LATE_RETURN' } });
    firstFineId = fine.id;
    expect(fine.amount).toBe(3 * settings.finePerDay);
    expect(fine.status).toBe('UNPAID');
  });

  it('mencatat pembayaran denda dan menolak pemrosesan ulang', async () => {
    const paid = await staff.post(`/api/v1/fines/${firstFineId}/pay`).send({ paymentMethod: 'CASH' });
    expect(paid.status).toBe(200);
    expect(paid.body.data.status).toBe('PAID');
    const again = await staff.post(`/api/v1/fines/${firstFineId}/pay`).send({ paymentMethod: 'CASH' });
    expect(again.status).toBe(409);
  });

  it('menolak anggota membebaskan denda', async () => {
    const response = await member.post(`/api/v1/fines/${firstFineId}/waive`).send({});
    expect(response.status).toBe(403);
  });
});

describe('laporan dan dashboard', () => {
  it('memuat ringkasan dashboard dari database', async () => {
    const response = await staff.get('/api/v1/dashboard/summary');
    expect(response.status).toBe(200);
    expect(response.body.data.books).toBeGreaterThan(0);
    expect(response.body.data.availableCopies).toBeGreaterThanOrEqual(0);
  });

  it('memuat laporan koleksi dan mengekspor CSV', async () => {
    const report = await staff.get('/api/v1/reports/collection');
    expect(report.status).toBe(200);
    expect(report.body.data.some((book: { id: number }) => book.id === ids.book)).toBe(true);

    const csv = await staff.get('/api/v1/reports/collection/export.csv');
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain(title);

    const excel = await staff.get('/api/v1/reports/collection/export.xls');
    expect(excel.status).toBe(200);
    expect(excel.headers['content-type']).toContain('vnd.ms-excel');
    expect(excel.text).toContain(title);

    const pdf = await staff.get('/api/v1/reports/collection/export.pdf');
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect(pdf.body.length).toBeGreaterThan(0);
  });

  it('memuat laporan reservasi dan anggota', async () => {
    const reservations = await staff.get('/api/v1/reports/reservations');
    expect(reservations.status).toBe(200);
    const members = await staff.get('/api/v1/reports/members');
    expect(members.status).toBe(200);
    expect(members.body.data.some((entry: { id: number }) => entry.id === ids.member)).toBe(true);
  });

  it('menghormati hak akses laporan', async () => {
    const response = await member.get('/api/v1/reports/collection');
    expect(response.status).toBe(403);
  });

  it('menyediakan informasi publik tanpa autentikasi', async () => {
    const response = await request(app).get('/api/v1/public/overview');
    expect(response.status).toBe(200);
    expect(response.body.data.stats.titles).toBeGreaterThan(0);
  });
});

describe('kuantitas unit eksemplar', () => {
  it('menghitung unit tersedia dan menolak pinjaman melebihi kuantitas', async () => {
    const originalSettings = await admin.get('/api/v1/settings');
    expect(originalSettings.status).toBe(200);
    const originalMaxActiveLoans: number = originalSettings.body.data.maxActiveLoans;
    await admin.patch('/api/v1/settings').send({ maxActiveLoans: 10 });
    const qBook = await admin.post('/api/v1/books').send({ title: `Buku Kuantitas ${suffix}`, description: 'Buku uji kuantitas.' });
    expect(qBook.status).toBe(201);
    const qBookId: number = qBook.body.data.id;
    const qBarcode = `TST-${suffix}-Q`;
    const qCopy = await admin.post(`/api/v1/books/${qBookId}/copies`).send({ barcode: qBarcode, quantity: 3, condition: 'GOOD' });
    expect(qCopy.status).toBe(201);
    expect(qCopy.body.data.quantity).toBe(3);
    const qCopyId: number = qCopy.body.data.id;

    const qMemberEmail = `anggota.qty.${suffix}@perpustakaan.local`;
    const qMember = await staff.post('/api/v1/members').send({
      name: `Anggota Qty ${suffix}`, email: qMemberEmail, password: memberPassword,
      memberNumber: `QTY-${suffix}`, phone: '081299999999', address: 'Jl. Kuantitas No. 1',
    });
    expect(qMember.status).toBe(201);
    const qMemberId: number = qMember.body.data.id;

    try {
      const first = await staff.post('/api/v1/loans').send({ memberId: qMemberId, copyIds: [qCopyId, qCopyId] });
      expect(first.status).toBe(201);
      expect(first.body.data.items).toHaveLength(2);
      const afterFirst = await prisma.bookCopy.findUniqueOrThrow({ where: { id: qCopyId } });
      expect(afterFirst.status).toBe('AVAILABLE');

      const detail = await request(app).get(`/api/v1/books/${qBookId}`);
      expect(detail.status).toBe(200);
      expect(detail.body.data.totalCopies).toBe(3);
      expect(detail.body.data.availableCopies).toBe(1);

      const second = await staff.post('/api/v1/loans').send({ memberId: qMemberId, copyIds: [qCopyId] });
      expect(second.status).toBe(201);
      const afterSecond = await prisma.bookCopy.findUniqueOrThrow({ where: { id: qCopyId } });
      expect(afterSecond.status).toBe('BORROWED');

      const exceeded = await staff.post('/api/v1/loans').send({ memberId: qMemberId, copyIds: [qCopyId] });
      expect(exceeded.status).toBe(409);

      const filtered = await staff.get('/api/v1/loans?statuses=ACTIVE,PARTIALLY_RETURNED&pageSize=100');
      expect(filtered.status).toBe(200);
      expect(filtered.body.data.every((loan: { status: string }) => ['ACTIVE', 'PARTIALLY_RETURNED'].includes(loan.status))).toBe(true);
    } finally {
      await prisma.fine.deleteMany({ where: { memberId: qMemberId } });
      await prisma.loanItem.deleteMany({ where: { transaction: { memberId: qMemberId } } });
      await prisma.loanTransaction.deleteMany({ where: { memberId: qMemberId } });
      await prisma.notification.deleteMany({ where: { userId: qMember.body.data.user.id } });
      await prisma.bookCopy.deleteMany({ where: { bookId: qBookId } });
      await prisma.bookAuthor.deleteMany({ where: { bookId: qBookId } });
      await prisma.bookCategory.deleteMany({ where: { bookId: qBookId } });
      await prisma.book.deleteMany({ where: { id: qBookId } });
      await prisma.member.deleteMany({ where: { id: qMemberId } });
      await prisma.user.deleteMany({ where: { id: qMember.body.data.user.id } });
      await admin.patch('/api/v1/settings').send({ maxActiveLoans: originalMaxActiveLoans });
    }
  });
});
