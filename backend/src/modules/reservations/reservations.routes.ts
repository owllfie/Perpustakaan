import { Router } from 'express';
import { z } from 'zod';
import { ReservationStatus, Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, type AuthRequest } from '../../middleware/auth';

export const reservationsRouter = Router();
reservationsRouter.use(requireAuth);
const createSchema = z.object({ bookId: z.number().int().positive() });
const error = (res: any, status: number, message: string) => res.status(status).json({ success: false, message, errors: [], data: null, meta: null });

reservationsRouter.post('/', async (req: AuthRequest, res, next) => {
  try {
    if (req.user!.role !== Role.ANGGOTA) { error(res, 403, 'Reservasi hanya dapat dibuat oleh anggota.'); return; }
    const input = createSchema.safeParse(req.body); if (!input.success) { error(res, 400, 'Data reservasi tidak valid.'); return; }
    const reservation = await prisma.$transaction(async (tx) => {
      const member = await tx.member.findUnique({ where: { userId: req.user!.id } });
      if (!member || member.status !== 'ACTIVE') throw new Error('MEMBER_NOT_ELIGIBLE');
      const settings = await tx.librarySetting.findFirst();
      const activeCount = await tx.reservation.count({ where: { memberId: member.id, status: { in: [ReservationStatus.WAITING, ReservationStatus.READY] } } });
      if (activeCount >= (settings?.maxActiveReservations ?? 3)) throw new Error('RESERVATION_LIMIT');
      const duplicate = await tx.reservation.findFirst({ where: { memberId: member.id, bookId: input.data.bookId, status: { in: [ReservationStatus.WAITING, ReservationStatus.READY] } } });
      if (duplicate) throw new Error('DUPLICATE_RESERVATION');
      const book = await tx.book.findFirst({ where: { id: input.data.bookId, deletedAt: null } }); if (!book) throw new Error('BOOK_NOT_FOUND');
      const last = await tx.reservation.findFirst({ where: { bookId: book.id, status: ReservationStatus.WAITING }, orderBy: { queueNumber: 'desc' } });
      const reservation = await tx.reservation.create({ data: { reservationCode: ` RSV-${Date.now()}-${Math.floor(Math.random() * 1000)}`.trim(), memberId: member.id, bookId: book.id, queueNumber: (last?.queueNumber ?? 0) + 1 } });
      await tx.notification.create({ data: { userId: member.userId, title: 'Reservasi berhasil', message: `Reservasi untuk buku “${book.title}” masuk antrean nomor ${reservation.queueNumber}.`, type: 'RESERVATION' } });
      return reservation;
    });
    res.status(201).json({ success: true, message: 'Reservasi berhasil dibuat.', data: reservation, meta: null });
  } catch (e: any) { const messages: Record<string, [number, string]> = { MEMBER_NOT_ELIGIBLE: [422, 'Anggota tidak aktif.'], RESERVATION_LIMIT: [422, 'Batas reservasi aktif telah tercapai.'], DUPLICATE_RESERVATION: [409, 'Anda sudah memiliki reservasi aktif untuk buku ini.'], BOOK_NOT_FOUND: [404, 'Buku tidak ditemukan.'] }; if (messages[e.message]) { error(res, ...messages[e.message]); return; } next(e); }
});

reservationsRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const member = req.user!.role === Role.ANGGOTA ? await prisma.member.findUnique({ where: { userId: req.user!.id } }) : null;
    const reservations = await prisma.reservation.findMany({ where: member ? { memberId: member.id } : {}, include: { book: { select: { id: true, title: true, isbn: true } }, member: { select: { memberNumber: true, user: { select: { name: true } } } } }, orderBy: { reservedAt: 'desc' } });
    res.json({ success: true, message: 'Reservasi berhasil dimuat.', data: reservations, meta: null });
  } catch (e) { next(e); }
});

reservationsRouter.patch('/:id/cancel', async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id); const reservation = await prisma.reservation.findUnique({ where: { id }, include: { member: true } });
    if (!reservation) { error(res, 404, 'Reservasi tidak ditemukan.'); return; }
    if (req.user!.role === Role.ANGGOTA && reservation.member.userId !== req.user!.id) { error(res, 403, 'Reservasi bukan milik Anda.'); return; }
    if (reservation.status !== ReservationStatus.WAITING && reservation.status !== ReservationStatus.READY) { error(res, 409, 'Reservasi tidak dapat dibatalkan pada status ini.'); return; }
    const updated = await prisma.reservation.update({ where: { id }, data: { status: ReservationStatus.CANCELLED } });
    res.json({ success: true, message: 'Reservasi dibatalkan.', data: updated, meta: null });
  } catch (e) { next(e); }
});

reservationsRouter.post('/:id/complete', requirePermission('reservations.manage'), async (req, res, next) => {
  try { const id = Number(req.params.id); const reservation = await prisma.reservation.findUnique({ where: { id } }); if (!reservation) { error(res, 404, 'Reservasi tidak ditemukan.'); return; } if (reservation.status !== ReservationStatus.READY) { error(res, 409, 'Hanya reservasi siap diambil yang dapat diselesaikan.'); return; } const updated = await prisma.reservation.update({ where: { id }, data: { status: ReservationStatus.COMPLETED } }); res.json({ success: true, message: 'Reservasi diselesaikan.', data: updated, meta: null }); } catch (e) { next(e); }
});

reservationsRouter.post('/:id/ready', requirePermission('reservations.manage'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const reservation = await tx.reservation.findUnique({ where: { id }, include: { book: true, member: true } });
      if (!reservation) throw new Error('NOT_FOUND');
      if (reservation.status !== ReservationStatus.WAITING) throw new Error('INVALID_STATUS');
      const settings = await tx.librarySetting.findFirst();
      const expiresAt = new Date(); expiresAt.setDate(expiresAt.getDate() + (settings?.reservationHoldDays ?? 2));
      const updated = await tx.reservation.update({ where: { id }, data: { status: ReservationStatus.READY, readyAt: new Date(), expiresAt } });
      await tx.notification.create({ data: { userId: reservation.member.userId, title: 'Reservasi siap diambil', message: `Buku “${reservation.book.title}” siap diambil sampai ${expiresAt.toISOString().slice(0, 10)}.`, type: 'RESERVATION' } });
      return updated;
    });
    res.json({ success: true, message: 'Reservasi ditandai siap diambil.', data: result, meta: null });
  } catch (e: any) { if (e.message === 'NOT_FOUND') { error(res, 404, 'Reservasi tidak ditemukan.'); return; } if (e.message === 'INVALID_STATUS') { error(res, 409, 'Reservasi tidak sedang menunggu.'); return; } next(e); }
});
