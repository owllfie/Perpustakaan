import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, requireRoles, type AuthRequest } from '../../middleware/auth';
import { Prisma, Role, CopyStatus, LoanItemStatus } from '@prisma/client';

const querySchema = z.object({
  q: z.string().trim().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  authorId: z.coerce.number().int().positive().optional(),
  availability: z.enum(['available', 'unavailable']).optional(),
  year: z.coerce.number().int().min(0).max(3000).optional(),
  sort: z.enum(['title', 'newest', 'relevance']).default('title'),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(12),
});

export const booksRouter = Router();
const staffOnly = [Role.ADMIN, Role.PETUGAS] as const;

type CopyAvailability = { status: CopyStatus; quantity: number; _count: { loanItems: number } };

function copyTotals(copies: CopyAvailability[]) {
  return {
    availableCopies: copies
      .filter((copy) => copy.status === CopyStatus.AVAILABLE)
      .reduce((total, copy) => total + Math.max(0, copy.quantity - copy._count.loanItems), 0),
    totalCopies: copies.reduce((total, copy) => total + copy.quantity, 0),
  };
}

const hasFreeUnit = {
  status: CopyStatus.AVAILABLE,
  OR: [{ quantity: { gt: 1 } }, { loanItems: { none: { status: LoanItemStatus.BORROWED } } }],
};

booksRouter.get('/', async (req, res, next) => {
  try {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: 'Parameter pencarian tidak valid.', errors: parsed.error.issues, data: null, meta: null });
      return;
    }
    const { q, categoryId, authorId, availability, year, sort, page, pageSize } = parsed.data;
    const where: Prisma.BookWhereInput = {
      deletedAt: null,
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { isbn: { contains: q } },
              { publisher: { contains: q } },
              { authors: { some: { author: { name: { contains: q } } } } },
              { categories: { some: { category: { name: { contains: q } } } } },
            ],
          }
        : {}),
      ...(categoryId ? { categories: { some: { categoryId } } } : {}),
      ...(authorId ? { authors: { some: { authorId } } } : {}),
      ...(year ? { publicationYear: year } : {}),
      ...(availability === 'available' ? { copies: { some: hasFreeUnit } } : {}),
      ...(availability === 'unavailable' ? { copies: { none: hasFreeUnit } } : {}),
    };
    const orderBy: Prisma.BookOrderByWithRelationInput = sort === 'newest' ? { createdAt: 'desc' } : { title: 'asc' };
    const [totalItems, books] = await prisma.$transaction([
      prisma.book.count({ where }),
      prisma.book.findMany({
        where,
        include: {
          authors: { include: { author: true } },
          categories: { include: { category: true } },
          copies: { select: { status: true, quantity: true, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } } },
        },
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    const data = books.map((book) => ({
      ...book,
      ...copyTotals(book.copies),
      copies: undefined,
    }));
    res.json({ success: true, message: 'Katalog berhasil dimuat.', data, meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) } });
  } catch (error) { next(error); }
});

const copyListSchema = z.object({
  q: z.string().trim().optional(),
  status: z.enum(['AVAILABLE', 'BORROWED', 'LOST', 'DAMAGED', 'MAINTENANCE', 'RETIRED']).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

booksRouter.get('/copies', requireAuth, requirePermission('books.manage'), async (req, res, next) => {
  try {
    const parsed = copyListSchema.safeParse(req.query);
    if (!parsed.success) { res.status(400).json({ success: false, message: 'Parameter daftar eksemplar tidak valid.', errors: parsed.error.issues, data: null, meta: null }); return; }
    const { q, status, page, pageSize } = parsed.data;
    const where: Prisma.BookCopyWhereInput = {
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ barcode: { contains: q } }, { book: { title: { contains: q } } }] } : {}),
    };
    const [totalItems, data] = await prisma.$transaction([
      prisma.bookCopy.count({ where }),
      prisma.bookCopy.findMany({ where, include: { book: { select: { id: true, title: true, isbn: true } }, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } }, orderBy: { barcode: 'asc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    const mapped = data.map(({ _count, ...copy }) => ({ ...copy, activeLoans: _count.loanItems, availableQty: Math.max(0, copy.quantity - _count.loanItems) }));
    res.json({ success: true, message: 'Daftar eksemplar berhasil dimuat.', data: mapped, meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) } });
  } catch (error) { next(error); }
});

booksRouter.get('/trash', requireAuth, requirePermission('trash.manage'), async (_req, res, next) => {
  try {
    const data = await prisma.book.findMany({
      where: { deletedAt: { not: null } },
      select: { id: true, title: true, isbn: true, deletedAt: true, _count: { select: { copies: true } } },
      orderBy: { deletedAt: 'desc' },
    });
    res.json({ success: true, message: 'Tempat sampah buku berhasil dimuat.', data, meta: null });
  } catch (error) { next(error); }
});

booksRouter.post('/trash/:id/restore', requireAuth, requirePermission('trash.manage'), async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ success: false, message: 'ID buku tidak valid.', errors: [], data: null, meta: null }); return; }
    const existing = await prisma.book.findFirst({ where: { id, deletedAt: { not: null } } });
    if (!existing) { res.status(404).json({ success: false, message: 'Buku tidak ditemukan di tempat sampah.', errors: [], data: null, meta: null }); return; }
    const book = await prisma.book.update({ where: { id }, data: { deletedAt: null } });
    await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'BOOK_RESTORED', entityType: 'BOOK', entityId: id, description: `Buku ${book.title} dipulihkan dari tempat sampah.` } });
    res.json({ success: true, message: 'Buku berhasil dipulihkan.', data: book, meta: null });
  } catch (error) { next(error); }
});

booksRouter.delete('/trash/:id', requireAuth, requirePermission('trash.manage'), async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ success: false, message: 'ID buku tidak valid.', errors: [], data: null, meta: null }); return; }
    const book = await prisma.book.findFirst({ where: { id, deletedAt: { not: null } }, select: { id: true, title: true, copies: { select: { id: true } } } });
    if (!book) { res.status(404).json({ success: false, message: 'Buku tidak ditemukan di tempat sampah.', errors: [], data: null, meta: null }); return; }
    const copyIds = book.copies.map((copy) => copy.id);
    const [loanItems, reservations] = await Promise.all([
      copyIds.length ? prisma.loanItem.count({ where: { bookCopyId: { in: copyIds } } }) : Promise.resolve(0),
      prisma.reservation.count({ where: { bookId: id } }),
    ]);
    if (loanItems > 0 || reservations > 0) { res.status(409).json({ success: false, message: 'Buku memiliki riwayat transaksi dan hanya dapat dipulihkan, bukan dihapus permanen.', errors: [], data: null, meta: null }); return; }
    await prisma.$transaction(async (tx) => {
      await tx.bookCategory.deleteMany({ where: { bookId: id } });
      await tx.bookAuthor.deleteMany({ where: { bookId: id } });
      await tx.bookCopy.deleteMany({ where: { bookId: id } });
      await tx.book.delete({ where: { id } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'BOOK_DELETED_PERMANENTLY', entityType: 'BOOK', entityId: id, description: `Buku ${book.title} dihapus permanen dari tempat sampah.` } });
    });
    res.json({ success: true, message: 'Buku berhasil dihapus permanen.', data: null, meta: null });
  } catch (error) { next(error); }
});

booksRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ success: false, message: 'ID buku tidak valid.', errors: [], data: null, meta: null }); return; }
    const book = await prisma.book.findFirst({ where: { id, deletedAt: null }, include: { authors: { include: { author: true } }, categories: { include: { category: true } }, copies: { select: { id: true, barcode: true, status: true, quantity: true, shelfLocation: true, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } } } } });
    if (!book) { res.status(404).json({ success: false, message: 'Buku tidak ditemukan.', errors: [], data: null, meta: null }); return; }
    res.json({ success: true, message: 'Detail buku berhasil dimuat.', data: { ...book, ...copyTotals(book.copies) }, meta: null });
  } catch (error) { next(error); }
});

const bookSchema = z.object({ title: z.string().trim().min(1).max(255), isbn: z.string().trim().max(32).optional().nullable(), subtitle: z.string().trim().max(255).optional().nullable(), publisher: z.string().trim().max(255).optional().nullable(), publicationYear: z.number().int().min(0).max(3000).optional().nullable(), edition: z.string().trim().max(100).optional().nullable(), language: z.string().trim().max(100).optional().nullable(), pageCount: z.number().int().nonnegative().max(100000).optional().nullable(), coverImageUrl: z.string().trim().url().max(1000).optional().nullable(), description: z.string().trim().max(10000).optional().nullable(), authorIds: z.array(z.number().int().positive()).max(50).optional(), categoryIds: z.array(z.number().int().positive()).max(50).optional() });
const copySchema = z.object({ barcode: z.string().trim().min(1).max(80), quantity: z.number().int().min(1).max(1000).optional(), acquisitionDate: z.string().datetime().optional().nullable(), acquisitionPrice: z.number().int().nonnegative().optional().nullable(), shelfLocation: z.string().trim().max(100).optional().nullable(), condition: z.enum(['GOOD', 'MINOR_DAMAGE', 'MAJOR_DAMAGE']).optional(), notes: z.string().trim().max(1000).optional().nullable() });

booksRouter.post('/', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try {
    const input = bookSchema.safeParse(req.body); if (!input.success) { res.status(400).json({ success: false, message: 'Data buku tidak valid.', errors: input.error.issues, data: null, meta: null }); return; }
    const { authorIds, categoryIds, ...bookData } = input.data;
    const book = await prisma.book.create({ data: { ...bookData, ...(authorIds ? { authors: { create: authorIds.map((authorId) => ({ author: { connect: { id: authorId } } })) } } : {}), ...(categoryIds ? { categories: { create: categoryIds.map((categoryId) => ({ category: { connect: { id: categoryId } } })) } } : {}) } });
    await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'BOOK_CREATED', entityType: 'BOOK', entityId: book.id, description: `Buku ${book.title} dibuat.` } });
    res.status(201).json({ success: true, message: 'Buku berhasil dibuat.', data: book, meta: null });
  } catch (error: any) { if (error.code === 'P2002') { res.status(409).json({ success: false, message: 'ISBN sudah digunakan.', errors: [], data: null, meta: null }); return; } next(error); }
});

booksRouter.patch('/:id', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id); const input = bookSchema.partial().safeParse(req.body); if (!Number.isInteger(id) || !input.success) { res.status(400).json({ success: false, message: 'Data perubahan buku tidak valid.', errors: [], data: null, meta: null }); return; }
    const existing = await prisma.book.findFirst({ where: { id, deletedAt: null } }); if (!existing) { res.status(404).json({ success: false, message: 'Buku tidak ditemukan.', errors: [], data: null, meta: null }); return; }
    const { authorIds, categoryIds, ...bookData } = input.data;
    const book = await prisma.book.update({ where: { id }, data: { ...bookData, ...(authorIds ? { authors: { deleteMany: {}, create: authorIds.map((authorId) => ({ author: { connect: { id: authorId } } })) } } : {}), ...(categoryIds ? { categories: { deleteMany: {}, create: categoryIds.map((categoryId) => ({ category: { connect: { id: categoryId } } })) } } : {}) } });
    await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'BOOK_UPDATED', entityType: 'BOOK', entityId: book.id, description: `Buku ${book.title} diperbarui.` } });
    res.json({ success: true, message: 'Buku berhasil diperbarui.', data: book, meta: null });
  } catch (error: any) { if (error.code === 'P2025') { res.status(404).json({ success: false, message: 'Buku tidak ditemukan.', errors: [], data: null, meta: null }); return; } if (error.code === 'P2002') { res.status(409).json({ success: false, message: 'ISBN sudah digunakan.', errors: [], data: null, meta: null }); return; } next(error); }
});

booksRouter.delete('/:id', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try { const id = Number(req.params.id); const existing = await prisma.book.findFirst({ where: { id, deletedAt: null } }); if (!existing) { res.status(404).json({ success: false, message: 'Buku tidak ditemukan.', errors: [], data: null, meta: null }); return; } const book = await prisma.book.update({ where: { id }, data: { deletedAt: new Date() } }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'BOOK_DELETED', entityType: 'BOOK', entityId: id, description: `Buku ${book.title} dipindahkan ke tempat sampah.` } }); res.json({ success: true, message: 'Buku berhasil dipindahkan ke tempat sampah.', data: book, meta: null }); } catch (error) { next(error); }
});

booksRouter.get('/:id/copies', async (req, res, next) => {
  try { const bookId = Number(req.params.id); const copies = await prisma.bookCopy.findMany({ where: { bookId }, orderBy: { barcode: 'asc' } }); res.json({ success: true, message: 'Eksemplar berhasil dimuat.', data: copies, meta: null }); } catch (error) { next(error); }
});

booksRouter.post('/:id/copies', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try { const bookId = Number(req.params.id); const input = copySchema.safeParse(req.body); if (!Number.isInteger(bookId) || !input.success) { res.status(400).json({ success: false, message: 'Data eksemplar tidak valid.', errors: [], data: null, meta: null }); return; } const data = { ...input.data, acquisitionDate: input.data.acquisitionDate ? new Date(input.data.acquisitionDate) : null }; const copy = await prisma.bookCopy.create({ data: { ...data, bookId } }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'COPY_CREATED', entityType: 'BOOK_COPY', entityId: copy.id, description: `Eksemplar ${copy.barcode} ditambahkan.` } }); res.status(201).json({ success: true, message: 'Eksemplar berhasil ditambahkan.', data: copy, meta: null }); } catch (error: any) { if (error.code === 'P2002') { res.status(409).json({ success: false, message: 'Barcode sudah digunakan.', errors: [], data: null, meta: null }); return; } if (error.code === 'P2003') { res.status(404).json({ success: false, message: 'Buku tidak ditemukan.', errors: [], data: null, meta: null }); return; } next(error); }
});

booksRouter.patch('/copies/:copyId', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try { const id = Number(req.params.copyId); const input = copySchema.partial().extend({ status: z.enum(['AVAILABLE', 'BORROWED', 'LOST', 'DAMAGED', 'MAINTENANCE', 'RETIRED']).optional() }).safeParse(req.body); if (!Number.isInteger(id) || !input.success) { res.status(400).json({ success: false, message: 'Data perubahan eksemplar tidak valid.', errors: [], data: null, meta: null }); return; } if (input.data.quantity !== undefined) { const activeLoans = await prisma.loanItem.count({ where: { bookCopyId: id, status: LoanItemStatus.BORROWED } }); if (activeLoans > input.data.quantity) { res.status(409).json({ success: false, message: `Kuantitas tidak boleh lebih kecil dari ${activeLoans} unit yang sedang dipinjam.`, errors: [], data: null, meta: null }); return; } } const data = { ...input.data, ...(input.data.acquisitionDate !== undefined ? { acquisitionDate: input.data.acquisitionDate ? new Date(input.data.acquisitionDate) : null } : {}) }; const copy = await prisma.bookCopy.update({ where: { id }, data }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'COPY_UPDATED', entityType: 'BOOK_COPY', entityId: id, description: `Eksemplar ${copy.barcode} diperbarui.` } }); res.json({ success: true, message: 'Eksemplar berhasil diperbarui.', data: copy, meta: null }); } catch (error: any) { if (error.code === 'P2025') { res.status(404).json({ success: false, message: 'Eksemplar tidak ditemukan.', errors: [], data: null, meta: null }); return; } if (error.code === 'P2002') { res.status(409).json({ success: false, message: 'Barcode sudah digunakan.', errors: [], data: null, meta: null }); return; } next(error); }
});

booksRouter.delete('/copies/:id', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ success: false, message: 'ID eksemplar tidak valid.', errors: [], data: null, meta: null }); return; }
    await prisma.$transaction(async (tx) => {
      const copy = await tx.bookCopy.findUnique({ where: { id } });
      if (!copy) throw new Error('COPY_NOT_FOUND');
      if (copy.status !== CopyStatus.AVAILABLE) throw new Error('COPY_NOT_AVAILABLE');
      const loanHistory = await tx.loanItem.count({ where: { bookCopyId: id } });
      if (loanHistory > 0) throw new Error('COPY_HAS_HISTORY');
      await tx.bookCopy.delete({ where: { id } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'COPY_DELETED', entityType: 'BOOK_COPY', entityId: id, description: `Eksemplar ${copy.barcode} dihapus.` } });
    });
    res.json({ success: true, message: 'Eksemplar berhasil dihapus.', data: null, meta: null });
  } catch (e: any) {
    const messages: Record<string, [number, string]> = {
      COPY_NOT_FOUND: [404, 'Eksemplar tidak ditemukan.'],
      COPY_NOT_AVAILABLE: [409, 'Eksemplar tidak tersedia dan tidak dapat dihapus.'],
      COPY_HAS_HISTORY: [409, 'Eksemplar memiliki riwayat peminjaman dan tidak dapat dihapus.'],
    };
    if (messages[e.message]) { const [status, message] = messages[e.message]; res.status(status).json({ success: false, message, errors: [], data: null, meta: null }); return; }
    next(e);
  }
});

booksRouter.get('/copies/:copyId/history', requireAuth, requirePermission('books.manage'), async (req, res, next) => {
  try { const copyId = Number(req.params.copyId); const data = await prisma.loanItem.findMany({ where: { bookCopyId: copyId }, include: { transaction: { include: { member: { select: { memberNumber: true, user: { select: { name: true } } } } } }, receiver: { select: { name: true, email: true } } }, orderBy: { createdAt: 'desc' } }); res.json({ success: true, message: 'Riwayat eksemplar berhasil dimuat.', data, meta: null }); } catch (e) { next(e); }
});

booksRouter.get('/:id/reservations/queue', requireAuth, requirePermission('books.manage'), async (req, res, next) => {
  try {
    const bookId = Number(req.params.id);
    if (!Number.isInteger(bookId) || bookId < 1) {
      res.status(400).json({ success: false, message: 'ID buku tidak valid.', errors: [], data: null, meta: null });
      return;
    }
    const data = await prisma.reservation.findMany({
      where: { bookId, status: { in: ['WAITING', 'READY'] } },
      include: { member: { select: { memberNumber: true, user: { select: { name: true } } } } },
      orderBy: { queueNumber: 'asc' },
    });
    res.json({ success: true, message: 'Antrean reservasi berhasil dimuat.', data, meta: null });
  } catch (e) { next(e); }
});
