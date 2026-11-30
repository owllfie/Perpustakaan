import { Router } from 'express';
import { CopyStatus, LoanItemStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, type AuthRequest } from '../../middleware/auth';

export const systemRouter = Router();
const fail = (res: any, status: number, message: string) => res.status(status).json({ success: false, message, errors: [], data: null, meta: null });
const settingsSchema = z.object({ loanDurationDays: z.number().int().positive().max(365).optional(), maxActiveLoans: z.number().int().positive().max(100).optional(), finePerDay: z.number().int().nonnegative().max(100000000).optional(), maxRenewals: z.number().int().nonnegative().max(20).optional(), reservationHoldDays: z.number().int().positive().max(30).optional(), maxActiveReservations: z.number().int().positive().max(100).optional(), libraryName: z.string().trim().min(1).max(255).optional(), libraryAddress: z.string().trim().max(500).optional().nullable(), libraryPhone: z.string().trim().max(50).optional().nullable(), libraryEmail: z.string().email().optional().nullable() });

systemRouter.get('/settings', requireAuth, requirePermission('settings.view'), async (_req, res, next) => { try { const settings = await prisma.librarySetting.findFirst(); res.json({ success: true, message: 'Pengaturan berhasil dimuat.', data: settings, meta: null }); } catch (e) { next(e); } });
systemRouter.patch('/settings', requireAuth, requirePermission('settings.manage'), async (req: AuthRequest, res, next) => { try { const input = settingsSchema.safeParse(req.body); if (!input.success) { fail(res, 400, 'Pengaturan tidak valid.'); return; } const current = await prisma.librarySetting.findFirst(); const settings = current ? await prisma.librarySetting.update({ where: { id: current.id }, data: input.data }) : await prisma.librarySetting.create({ data: input.data }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'SETTINGS_UPDATED', entityType: 'LIBRARY_SETTING', entityId: settings.id, description: 'Pengaturan perpustakaan diperbarui.' } }); res.json({ success: true, message: 'Pengaturan berhasil disimpan.', data: settings, meta: null }); } catch (e) { next(e); } });

systemRouter.get('/public/overview', async (_req, res, next) => {
  try {
    const [settings, titles, copySummary, activeMembers, latestBooks, categoryGroups, activeOnAvailable] = await Promise.all([
      prisma.librarySetting.findFirst(),
      prisma.book.count({ where: { deletedAt: null } }),
      prisma.bookCopy.groupBy({ by: ['status'], _sum: { quantity: true } }),
      prisma.member.count({ where: { status: 'ACTIVE' } }),
      prisma.book.findMany({
        where: { deletedAt: null },
        include: {
          authors: { include: { author: { select: { name: true } } } },
          categories: { include: { category: { select: { name: true, slug: true } } } },
          copies: { select: { status: true, quantity: true, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.bookCategory.groupBy({ by: ['categoryId'], _count: { categoryId: true }, orderBy: { _count: { categoryId: 'desc' } }, take: 6 }),
      prisma.loanItem.count({ where: { status: LoanItemStatus.BORROWED, copy: { status: CopyStatus.AVAILABLE } } }),
    ]);
    const categoryIds = categoryGroups.map((group) => group.categoryId);
    const categories = categoryIds.length ? await prisma.category.findMany({ where: { id: { in: categoryIds } } }) : [];
    const totalCopies = copySummary.reduce((sum, item) => sum + (item._sum.quantity ?? 0), 0);
    const availableCopies = Math.max(0, copySummary.filter((item) => item.status === CopyStatus.AVAILABLE).reduce((sum, item) => sum + (item._sum.quantity ?? 0), 0) - activeOnAvailable);
    res.json({
      success: true,
      message: 'Informasi perpustakaan berhasil dimuat.',
      data: {
        library: settings ? { name: settings.libraryName, address: settings.libraryAddress, phone: settings.libraryPhone, email: settings.libraryEmail } : null,
        stats: { titles, totalCopies, availableCopies, activeMembers },
        latestBooks: latestBooks.map((book) => ({
          ...book,
          availableCopies: book.copies.filter((copy) => copy.status === CopyStatus.AVAILABLE).reduce((sum, copy) => sum + Math.max(0, copy.quantity - copy._count.loanItems), 0),
          totalCopies: book.copies.reduce((sum, copy) => sum + copy.quantity, 0),
          copies: undefined,
        })),
        popularCategories: categoryGroups
          .map((group) => {
            const category = categories.find((item) => item.id === group.categoryId);
            return category ? { id: category.id, name: category.name, slug: category.slug, bookCount: group._count.categoryId } : null;
          })
          .filter((item): item is NonNullable<typeof item> => item !== null),
      },
      meta: null,
    });
  } catch (e) { next(e); }
});

systemRouter.get('/notifications', requireAuth, async (req: AuthRequest, res, next) => { try { const data = await prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 100 }); res.json({ success: true, message: 'Notifikasi berhasil dimuat.', data, meta: null }); } catch (e) { next(e); } });
systemRouter.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res, next) => { try { const id = Number(req.params.id); const existing = await prisma.notification.findFirst({ where: { id, userId: req.user!.id } }); if (!existing) { fail(res, 404, 'Notifikasi tidak ditemukan.'); return; } const data = await prisma.notification.update({ where: { id }, data: { readAt: new Date() } }); res.json({ success: true, message: 'Notifikasi ditandai telah dibaca.', data, meta: null }); } catch (e) { next(e); } });
systemRouter.patch('/notifications/read-all', requireAuth, async (req: AuthRequest, res, next) => { try { await prisma.notification.updateMany({ where: { userId: req.user!.id, readAt: null }, data: { readAt: new Date() } }); res.json({ success: true, message: 'Semua notifikasi ditandai telah dibaca.', data: null, meta: null }); } catch (e) { next(e); } });

systemRouter.get('/audit-logs', requireAuth, requirePermission('audit.view'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1); const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 25));
    const action = typeof req.query.action === 'string' ? req.query.action : undefined; const entityType = typeof req.query.entityType === 'string' ? req.query.entityType : undefined;
    const where = { ...(action ? { action } : {}), ...(entityType ? { entityType } : {}) };
    const [totalItems, data] = await prisma.$transaction([prisma.auditLog.count({ where }), prisma.auditLog.findMany({ where, include: { user: { select: { name: true, email: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize })]);
    res.json({ success: true, message: 'Audit log berhasil dimuat.', data, meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) } });
  } catch (e) { next(e); }
});
