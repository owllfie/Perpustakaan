import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, type AuthRequest } from '../../middleware/auth';

export const catalogRouter = Router();
const staff = [Role.ADMIN, Role.PETUGAS] as const;
const fail = (res: any, status: number, message: string) => res.status(status).json({ success: false, message, errors: [], data: null, meta: null });
const authorSchema = z.object({ name: z.string().trim().min(2).max(150), biography: z.string().trim().max(5000).optional().nullable() });
const categorySchema = z.object({ name: z.string().trim().min(2).max(100), slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), description: z.string().trim().max(1000).optional().nullable() });

catalogRouter.get('/authors', async (_req, res, next) => { try { const data = await prisma.author.findMany({ orderBy: { name: 'asc' } }); res.json({ success: true, message: 'Penulis berhasil dimuat.', data, meta: null }); } catch (e) { next(e); } });
catalogRouter.post('/authors', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => { try { const input = authorSchema.safeParse(req.body); if (!input.success) { fail(res, 400, 'Data penulis tidak valid.'); return; } const data = await prisma.author.create({ data: input.data }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'AUTHOR_CREATED', entityType: 'AUTHOR', entityId: data.id, description: `Penulis ${data.name} dibuat.` } }); res.status(201).json({ success: true, message: 'Penulis berhasil dibuat.', data, meta: null }); } catch (e) { next(e); } });
catalogRouter.patch('/authors/:id', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => { try { const input = authorSchema.partial().safeParse(req.body); if (!input.success) { fail(res, 400, 'Data penulis tidak valid.'); return; } const id = Number(req.params.id); const data = await prisma.author.update({ where: { id }, data: input.data }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'AUTHOR_UPDATED', entityType: 'AUTHOR', entityId: id, description: `Penulis ${data.name} diperbarui.` } }); res.json({ success: true, message: 'Penulis berhasil diperbarui.', data, meta: null }); } catch (e: any) { if (e.code === 'P2025') { fail(res, 404, 'Penulis tidak ditemukan.'); return; } next(e); } });

catalogRouter.delete('/authors/:id', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { fail(res, 400, 'ID penulis tidak valid.'); return; }
    await prisma.$transaction(async (tx) => {
      const referenceCount = await tx.bookAuthor.count({ where: { authorId: id } });
      if (referenceCount > 0) throw new Error('AUTHOR_IN_USE');
      const author = await tx.author.findUnique({ where: { id } });
      if (!author) throw new Error('AUTHOR_NOT_FOUND');
      await tx.bookAuthor.deleteMany({ where: { authorId: id } });
      await tx.author.delete({ where: { id } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'AUTHOR_DELETED', entityType: 'AUTHOR', entityId: id, description: `Penulis ${author.name} dihapus.` } });
    });
    res.json({ success: true, message: 'Penulis berhasil dihapus.', data: null, meta: null });
  } catch (e: any) {
    if (e.message === 'AUTHOR_IN_USE') { fail(res, 409, 'Penulis masih digunakan oleh buku dan tidak dapat dihapus.'); return; }
    if (e.message === 'AUTHOR_NOT_FOUND') { fail(res, 404, 'Penulis tidak ditemukan.'); return; }
    next(e);
  }
});

catalogRouter.get('/categories', async (_req, res, next) => { try { const data = await prisma.category.findMany({ orderBy: { name: 'asc' } }); res.json({ success: true, message: 'Kategori berhasil dimuat.', data, meta: null }); } catch (e) { next(e); } });
catalogRouter.post('/categories', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => { try { const input = categorySchema.safeParse(req.body); if (!input.success) { fail(res, 400, 'Data kategori tidak valid.'); return; } const data = await prisma.category.create({ data: input.data }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'CATEGORY_CREATED', entityType: 'CATEGORY', entityId: data.id, description: `Kategori ${data.name} dibuat.` } }); res.status(201).json({ success: true, message: 'Kategori berhasil dibuat.', data, meta: null }); } catch (e: any) { if (e.code === 'P2002') { fail(res, 409, 'Nama atau slug kategori sudah digunakan.'); return; } next(e); } });
catalogRouter.patch('/categories/:id', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => { try { const input = categorySchema.partial().safeParse(req.body); if (!input.success) { fail(res, 400, 'Data kategori tidak valid.'); return; } const id = Number(req.params.id); const data = await prisma.category.update({ where: { id }, data: input.data }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'CATEGORY_UPDATED', entityType: 'CATEGORY', entityId: id, description: `Kategori ${data.name} diperbarui.` } }); res.json({ success: true, message: 'Kategori berhasil diperbarui.', data, meta: null }); } catch (e: any) { if (e.code === 'P2025') { fail(res, 404, 'Kategori tidak ditemukan.'); return; } if (e.code === 'P2002') { fail(res, 409, 'Nama atau slug kategori sudah digunakan.'); return; } next(e); } });

catalogRouter.delete('/categories/:id', requireAuth, requirePermission('books.manage'), async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { fail(res, 400, 'ID kategori tidak valid.'); return; }
    await prisma.$transaction(async (tx) => {
      const referenceCount = await tx.bookCategory.count({ where: { categoryId: id } });
      if (referenceCount > 0) throw new Error('CATEGORY_IN_USE');
      const category = await tx.category.findUnique({ where: { id } });
      if (!category) throw new Error('CATEGORY_NOT_FOUND');
      await tx.bookCategory.deleteMany({ where: { categoryId: id } });
      await tx.category.delete({ where: { id } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'CATEGORY_DELETED', entityType: 'CATEGORY', entityId: id, description: `Kategori ${category.name} dihapus.` } });
    });
    res.json({ success: true, message: 'Kategori berhasil dihapus.', data: null, meta: null });
  } catch (e: any) {
    if (e.message === 'CATEGORY_IN_USE') { fail(res, 409, 'Kategori masih digunakan oleh buku dan tidak dapat dihapus.'); return; }
    if (e.message === 'CATEGORY_NOT_FOUND') { fail(res, 404, 'Kategori tidak ditemukan.'); return; }
    next(e);
  }
});
