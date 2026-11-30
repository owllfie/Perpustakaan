import { Router } from 'express';
import { FineStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, type AuthRequest } from '../../middleware/auth';

export const finesRouter = Router();
finesRouter.use(requireAuth);
const fail = (res: any, status: number, message: string) => res.status(status).json({ success: false, message, errors: [], data: null, meta: null });
const processSchema = z.object({ paymentMethod: z.string().trim().max(30).optional(), notes: z.string().trim().max(500).optional() });

finesRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const member = req.user!.role === Role.ANGGOTA ? await prisma.member.findUnique({ where: { userId: req.user!.id } }) : null;
    if (req.user!.role === Role.ANGGOTA && !member) { fail(res, 404, 'Profil anggota tidak ditemukan.'); return; }
    const fines = await prisma.fine.findMany({ where: member ? { memberId: member.id } : {}, include: { member: { select: { memberNumber: true, user: { select: { name: true } } } }, loanItem: { select: { dueAt: true, returnedAt: true } } }, orderBy: { createdAt: 'desc' } });
    res.json({ success: true, message: 'Denda berhasil dimuat.', data: fines, meta: null });
  } catch (e) { next(e); }
});

finesRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const fine = await prisma.fine.findUnique({ where: { id: Number(req.params.id) }, include: { member: { include: { user: { select: { name: true, email: true } } } }, loanItem: true } });
    if (!fine) { fail(res, 404, 'Denda tidak ditemukan.'); return; }
    if (req.user!.role === Role.ANGGOTA && fine.member.userId !== req.user!.id) { fail(res, 403, 'Denda bukan milik Anda.'); return; }
    res.json({ success: true, message: 'Detail denda berhasil dimuat.', data: fine, meta: null });
  } catch (e) { next(e); }
});

async function updateFine(req: AuthRequest, res: any, status: FineStatus, action: string) {
  const input = processSchema.safeParse(req.body);
  if (!input.success) { fail(res, 400, 'Data pemrosesan denda tidak valid.'); return; }
  const id = Number(req.params.id);
  const result = await prisma.$transaction(async (tx) => {
    const fine = await tx.fine.findUnique({ where: { id }, include: { member: true } });
    if (!fine) throw new Error('NOT_FOUND');
    if (fine.status !== FineStatus.UNPAID) throw new Error('ALREADY_PROCESSED');
    const updated = await tx.fine.update({ where: { id }, data: { status, paidAt: status === FineStatus.PAID ? new Date() : null, processedBy: req.user!.id, paymentMethod: input.data.paymentMethod, notes: input.data.notes } });
    await tx.notification.create({ data: { userId: fine.member.userId, title: status === FineStatus.PAID ? 'Denda dibayar' : 'Denda dibebaskan', message: `Denda sebesar Rp${fine.amount.toLocaleString('id-ID')} telah berstatus ${status === FineStatus.PAID ? 'dibayar' : 'dibebaskan'}.`, type: 'FINE' } });
    await tx.auditLog.create({ data: { userId: req.user!.id, action, entityType: 'FINE', entityId: id, description: `Denda ${id} diproses dengan status ${status}.` } });
    return updated;
  });
  res.json({ success: true, message: status === FineStatus.PAID ? 'Pembayaran denda berhasil dicatat.' : 'Denda berhasil dibebaskan.', data: result, meta: null });
}

finesRouter.post('/:id/pay', requirePermission('fines.manage'), async (req: AuthRequest, res, next) => { try { await updateFine(req, res, FineStatus.PAID, 'FINE_PAID'); } catch (e: any) { if (e.message === 'NOT_FOUND') { fail(res, 404, 'Denda tidak ditemukan.'); return; } if (e.message === 'ALREADY_PROCESSED') { fail(res, 409, 'Denda sudah diproses.'); return; } next(e); } });
finesRouter.post('/:id/waive', requirePermission('fines.waive'), async (req: AuthRequest, res, next) => { try { await updateFine(req, res, FineStatus.WAIVED, 'FINE_WAIVED'); } catch (e: any) { if (e.message === 'NOT_FOUND') { fail(res, 404, 'Denda tidak ditemukan.'); return; } if (e.message === 'ALREADY_PROCESSED') { fail(res, 409, 'Denda sudah diproses.'); return; } next(e); } });
