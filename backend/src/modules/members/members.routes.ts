import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Role, MemberStatus, Prisma, FineStatus, LoanItemStatus, LoanStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, type AuthRequest } from '../../middleware/auth';

export const membersRouter = Router();
membersRouter.use(requireAuth);
const staff = [Role.ADMIN, Role.PETUGAS] as const;
const memberSchema = z.object({ name: z.string().trim().min(2).max(150), email: z.string().email(), password: z.string().min(8), memberNumber: z.string().trim().min(1).max(50), phone: z.string().trim().max(30).optional().nullable(), address: z.string().trim().max(500).optional().nullable(), membershipExpiresAt: z.string().datetime().optional().nullable() });
const profileSchema = z.object({ name: z.string().trim().min(2).max(150).optional(), phone: z.string().trim().max(30).optional().nullable(), address: z.string().trim().max(500).optional().nullable(), membershipExpiresAt: z.string().datetime().optional().nullable() });
const fail = (res: any, status: number, message: string) => res.status(status).json({ success: false, message, errors: [], data: null, meta: null });
const listSchema = z.object({
  q: z.string().trim().optional(),
  status: z.nativeEnum(MemberStatus).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

membersRouter.get('/', requirePermission('members.manage'), async (req, res, next) => {
  try {
    const parsed = listSchema.safeParse(req.query);
    if (!parsed.success) { fail(res, 400, 'Parameter daftar anggota tidak valid.'); return; }
    const { q, status, page, pageSize } = parsed.data;
    const where: Prisma.MemberWhereInput = {
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ memberNumber: { contains: q } }, { phone: { contains: q } }, { user: { name: { contains: q } } }, { user: { email: { contains: q } } }] } : {}),
    };
    const [totalItems, members] = await prisma.$transaction([
      prisma.member.count({ where }),
      prisma.member.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true, isActive: true, createdAt: true } }, _count: { select: { loans: true, reservations: true, fines: true } } },
        orderBy: { memberNumber: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    res.json({ success: true, message: 'Data anggota berhasil dimuat.', data: members, meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) } });
  } catch (e) { next(e); }
});

membersRouter.post('/', requirePermission('members.manage'), async (req: AuthRequest, res, next) => {
  try {
    const input = memberSchema.safeParse(req.body); if (!input.success) { fail(res, 400, 'Data anggota tidak valid.'); return; }
    const { name, email, password, memberNumber, phone, address, membershipExpiresAt } = input.data;
    const member = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { name, email: email.toLowerCase(), passwordHash: await bcrypt.hash(password, 12), role: Role.ANGGOTA } });
      return tx.member.create({ data: { userId: user.id, memberNumber, phone, address, membershipExpiresAt: membershipExpiresAt ? new Date(membershipExpiresAt) : null }, include: { user: { select: { id: true, name: true, email: true, role: true } } } });
    });
    await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'MEMBER_CREATED', entityType: 'MEMBER', entityId: member.id, description: `Anggota ${member.memberNumber} dibuat.` } });
    res.status(201).json({ success: true, message: 'Anggota berhasil didaftarkan.', data: member, meta: null });
  } catch (e: any) { if (e.code === 'P2002') { fail(res, 409, 'Email atau nomor anggota sudah digunakan.'); return; } next(e); }
});

membersRouter.get('/me/summary', async (req: AuthRequest, res, next) => {
  try {
    const member = await prisma.member.findUnique({
      where: { userId: req.user!.id },
      include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
    });
    if (!member) { fail(res, 404, 'Profil anggota tidak ditemukan.'); return; }
    const [activeLoans, overdueItems, reservations, unpaidFines, notifications] = await Promise.all([
      prisma.loanTransaction.findMany({
        where: { memberId: member.id, status: { in: ['ACTIVE', 'PARTIALLY_RETURNED'] } },
        include: { items: { include: { copy: { include: { book: { select: { title: true } } } } } } },
        orderBy: { borrowedAt: 'desc' },
      }),
      prisma.loanItem.count({ where: { transaction: { memberId: member.id }, status: 'BORROWED', dueAt: { lt: new Date() } } }),
      prisma.reservation.findMany({ where: { memberId: member.id, status: { in: ['WAITING', 'READY'] } }, include: { book: { select: { id: true, title: true } } }, orderBy: { reservedAt: 'desc' } }),
      prisma.fine.aggregate({ where: { memberId: member.id, status: 'UNPAID' }, _sum: { amount: true }, _count: true }),
      prisma.notification.findMany({ where: { userId: req.user!.id }, orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);
    const dueDates = activeLoans.flatMap((loan) => loan.items.filter((item) => item.status === 'BORROWED').map((item) => item.dueAt));
    res.json({
      success: true,
      message: 'Ringkasan anggota berhasil dimuat.',
      data: {
        member,
        activeLoans,
        overdueItems,
        nearestDueAt: dueDates.length ? new Date(Math.min(...dueDates.map((date) => date.getTime()))) : null,
        activeReservations: reservations,
        unpaidFineCount: unpaidFines._count,
        unpaidFineAmount: unpaidFines._sum.amount ?? 0,
        notifications,
      },
      meta: null,
    });
  } catch (e) { next(e); }
});

membersRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try { const id = Number(req.params.id); const member = await prisma.member.findUnique({ where: { id }, include: { user: { select: { id: true, name: true, email: true, role: true, isActive: true } }, _count: { select: { loans: true, reservations: true, fines: true } } } }); if (!member) { fail(res, 404, 'Anggota tidak ditemukan.'); return; } if (req.user!.role === Role.ANGGOTA && member.userId !== req.user!.id) { fail(res, 403, 'Profil bukan milik Anda.'); return; } res.json({ success: true, message: 'Profil anggota berhasil dimuat.', data: member, meta: null }); } catch (e) { next(e); }
});

async function memberResource(req: AuthRequest, res: any, id: number) {
  const member = await prisma.member.findUnique({ where: { id }, select: { id: true, userId: true } });
  if (!member) { fail(res, 404, 'Anggota tidak ditemukan.'); return null; }
  if (req.user!.role === Role.ANGGOTA && member.userId !== req.user!.id) { fail(res, 403, 'Data bukan milik Anda.'); return null; }
  return member;
}

membersRouter.get('/:id/loans', async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || !(await memberResource(req, res, id))) return;
    const data = await prisma.loanTransaction.findMany({ where: { memberId: id }, include: { items: { include: { copy: { include: { book: { select: { title: true, isbn: true } } } }, fines: true } } }, orderBy: { borrowedAt: 'desc' } });
    res.json({ success: true, message: 'Riwayat peminjaman anggota berhasil dimuat.', data, meta: null });
  } catch (e) { next(e); }
});

membersRouter.get('/:id/fines', async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || !(await memberResource(req, res, id))) return;
    const data = await prisma.fine.findMany({ where: { memberId: id }, include: { loanItem: { select: { dueAt: true, returnedAt: true, copy: { select: { barcode: true, book: { select: { title: true } } } } } } }, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, message: 'Denda anggota berhasil dimuat.', data, meta: null });
  } catch (e) { next(e); }
});

membersRouter.get('/:id/reservations', async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || !(await memberResource(req, res, id))) return;
    const data = await prisma.reservation.findMany({ where: { memberId: id }, include: { book: { select: { id: true, title: true, isbn: true } } }, orderBy: { reservedAt: 'desc' } });
    res.json({ success: true, message: 'Reservasi anggota berhasil dimuat.', data, meta: null });
  } catch (e) { next(e); }
});

membersRouter.patch('/:id', async (req: AuthRequest, res, next) => {
  try { const id = Number(req.params.id); const input = profileSchema.safeParse(req.body); const current = await prisma.member.findUnique({ where: { id } }); if (!current) { fail(res, 404, 'Anggota tidak ditemukan.'); return; } if (req.user!.role === Role.ANGGOTA && current.userId !== req.user!.id) { fail(res, 403, 'Profil bukan milik Anda.'); return; } if (req.user!.role === Role.ANGGOTA && input.success && input.data.membershipExpiresAt !== undefined) { fail(res, 403, 'Anggota tidak dapat mengubah masa keanggotaan.'); return; } if (!input.success) { fail(res, 400, 'Data profil tidak valid.'); return; } const { name, phone, address, membershipExpiresAt } = input.data; const updated = await prisma.$transaction(async (tx) => { if (name !== undefined) await tx.user.update({ where: { id: current.userId }, data: { name } }); return tx.member.update({ where: { id }, data: { phone, address, ...(membershipExpiresAt !== undefined ? { membershipExpiresAt: membershipExpiresAt ? new Date(membershipExpiresAt) : null } : {}) }, include: { user: { select: { id: true, name: true, email: true, isActive: true } } } }); }); res.json({ success: true, message: 'Profil anggota berhasil diperbarui.', data: updated, meta: null }); } catch (e) { next(e); }
});

membersRouter.patch('/:id/status', requirePermission('members.manage'), async (req: AuthRequest, res, next) => {
  try { const id = Number(req.params.id); const status = z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).safeParse(req.body.status); if (!status.success) { fail(res, 400, 'Status anggota tidak valid.'); return; } const member = await prisma.member.update({ where: { id }, data: { status: status.data } }); await prisma.auditLog.create({ data: { userId: req.user!.id, action: 'MEMBER_STATUS_CHANGED', entityType: 'MEMBER', entityId: id, description: `Status anggota diubah menjadi ${status.data}.` } }); res.json({ success: true, message: 'Status anggota berhasil diperbarui.', data: member, meta: null }); } catch (e: any) { if (e.code === 'P2025') { fail(res, 404, 'Anggota tidak ditemukan.'); return; } next(e); }
});

// Anggota dengan riwayat transaksi tidak dihapus, cukup dinonaktifkan bersama akunnya.
membersRouter.delete('/:id', requirePermission('members.manage'), async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { fail(res, 400, 'ID anggota tidak valid.'); return; }
    await prisma.$transaction(async (tx) => {
      const member = await tx.member.findUnique({ where: { id }, select: { id: true, userId: true, memberNumber: true } });
      if (!member) throw new Error('MEMBER_NOT_FOUND');
      const activeLoans = await tx.loanTransaction.count({ where: { memberId: id, status: { in: [LoanStatus.ACTIVE, LoanStatus.PARTIALLY_RETURNED] } } });
      const borrowedItems = await tx.loanItem.count({ where: { transaction: { memberId: id }, status: LoanItemStatus.BORROWED } });
      if (activeLoans > 0 || borrowedItems > 0) throw new Error('MEMBER_HAS_ACTIVE_LOANS');
      const unpaidFines = await tx.fine.count({ where: { memberId: id, status: FineStatus.UNPAID } });
      if (unpaidFines > 0) throw new Error('MEMBER_HAS_UNPAID_FINES');
      await tx.member.update({ where: { id }, data: { status: MemberStatus.INACTIVE } });
      await tx.user.update({ where: { id: member.userId }, data: { isActive: false } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'MEMBER_DEACTIVATED', entityType: 'MEMBER', entityId: id, description: `Anggota ${member.memberNumber} dinonaktifkan.` } });
    });
    res.json({ success: true, message: 'Anggota berhasil dinonaktifkan.', data: null, meta: null });
  } catch (e: any) {
    const messages: Record<string, [number, string]> = {
      MEMBER_NOT_FOUND: [404, 'Anggota tidak ditemukan.'],
      MEMBER_HAS_ACTIVE_LOANS: [409, 'Anggota masih memiliki peminjaman aktif dan tidak dapat dinonaktifkan.'],
      MEMBER_HAS_UNPAID_FINES: [409, 'Anggota masih memiliki denda belum dibayar dan tidak dapat dinonaktifkan.'],
    };
    if (messages[e.message]) { const [status, message] = messages[e.message]; fail(res, status, message); return; }
    next(e);
  }
});
