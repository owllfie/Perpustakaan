import { Router } from 'express';
import { z } from 'zod';
import { CopyStatus, LoanItemStatus, LoanStatus, MemberStatus, Prisma, ReservationStatus, Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission, type AuthRequest } from '../../middleware/auth';

const createSchema = z.object({ memberId: z.number().int().positive(), copyIds: z.array(z.number().int().positive()).min(1).max(20), notes: z.string().trim().max(500).optional() });
const returnSchema = z.object({ items: z.array(z.object({ loanItemId: z.number().int().positive(), condition: z.enum(['GOOD', 'MINOR_DAMAGE', 'MAJOR_DAMAGE']).optional() })).min(1) });
const listSchema = z.object({
  status: z.nativeEnum(LoanStatus).optional(),
  statuses: z.string().trim().optional(),
  memberId: z.coerce.number().int().positive().optional(),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export const loansRouter = Router();
loansRouter.use(requireAuth);

function code(prefix: string) { return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`; }
function responseError(res: any, status: number, message: string) { res.status(status).json({ success: false, message, errors: [], data: null, meta: null }); }

loansRouter.get('/', async (req: AuthRequest, res, next) => {
  try {
    const parsed = listSchema.safeParse(req.query);
    if (!parsed.success) { responseError(res, 400, 'Parameter daftar peminjaman tidak valid.'); return; }
    const { status, statuses, memberId, q, page, pageSize } = parsed.data;
    const statusList = statuses ? statuses.split(',').filter(Boolean) : [];
    if (statusList.some((value) => !Object.values(LoanStatus).includes(value as LoanStatus))) { responseError(res, 400, 'Filter status peminjaman tidak valid.'); return; }
    const where: Prisma.LoanTransactionWhereInput = {
      ...(req.user!.role === Role.ANGGOTA ? { member: { userId: req.user!.id } } : {}),
      ...(status ? { status } : statusList.length ? { status: { in: statusList as LoanStatus[] } } : {}),
      ...(memberId ? { memberId } : {}),
      ...(q ? { OR: [{ transactionCode: { contains: q } }, { member: { memberNumber: { contains: q } } }, { member: { user: { name: { contains: q } } } }, { items: { some: { copy: { barcode: { contains: q } } } } }] } : {}),
    };
    const [totalItems, loans] = await prisma.$transaction([
      prisma.loanTransaction.count({ where }),
      prisma.loanTransaction.findMany({
        where,
        include: { member: { include: { user: { select: { name: true, email: true } } } }, items: { include: { copy: { include: { book: { select: { title: true, isbn: true } } } } } } },
        orderBy: { borrowedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    res.json({ success: true, message: 'Data peminjaman berhasil dimuat.', data: loans, meta: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) } });
  } catch (error) { next(error); }
});

loansRouter.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const loan = await prisma.loanTransaction.findUnique({ where: { id: Number(req.params.id) }, include: { member: { include: { user: { select: { name: true, email: true } } } }, items: { include: { copy: { include: { book: true } }, fines: true } } } });
    if (!loan) { responseError(res, 404, 'Transaksi peminjaman tidak ditemukan.'); return; }
    if (req.user!.role === Role.ANGGOTA && loan.member.userId !== req.user!.id) { responseError(res, 403, 'Transaksi bukan milik Anda.'); return; }
    res.json({ success: true, message: 'Detail peminjaman berhasil dimuat.', data: loan, meta: null });
  } catch (error) { next(error); }
});

loansRouter.post('/', requirePermission('loans.manage'), async (req: AuthRequest, res, next) => {
  try {
    const input = createSchema.safeParse(req.body);
    if (!input.success) { responseError(res, 400, 'Data peminjaman tidak valid.'); return; }
    const copyIds = input.data.copyIds;
    const requestedUnits = new Map<number, number>();
    for (const copyId of copyIds) requestedUnits.set(copyId, (requestedUnits.get(copyId) ?? 0) + 1);
    const uniqueCopyIds = [...requestedUnits.keys()];
    const result = await prisma.$transaction(async (tx) => {
      const settings = await tx.librarySetting.findFirst();
      const member = await tx.member.findUnique({ where: { id: input.data.memberId }, include: { user: true } });
      if (!member || member.status !== MemberStatus.ACTIVE || (member.membershipExpiresAt && member.membershipExpiresAt < new Date()) || !member.user.isActive) throw new Error('MEMBER_NOT_ELIGIBLE');
      const activeCount = await tx.loanItem.count({ where: { transaction: { memberId: member.id }, status: LoanItemStatus.BORROWED } });
      if (activeCount + copyIds.length > (settings?.maxActiveLoans ?? 3)) throw new Error('LOAN_LIMIT');
      await tx.$queryRaw(Prisma.sql`SELECT id FROM book_copies WHERE id IN (${Prisma.join(uniqueCopyIds)}) FOR UPDATE`);
      const copies = await tx.bookCopy.findMany({ where: { id: { in: uniqueCopyIds } }, select: { id: true, status: true, condition: true, quantity: true, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } } });
      if (copies.length !== uniqueCopyIds.length || copies.some((copy) => copy.status !== CopyStatus.AVAILABLE || copy._count.loanItems + (requestedUnits.get(copy.id) ?? 0) > copy.quantity)) throw new Error('COPY_UNAVAILABLE');
      const dueAt = new Date(); dueAt.setDate(dueAt.getDate() + (settings?.loanDurationDays ?? 7));
      const transaction = await tx.loanTransaction.create({ data: { transactionCode: code('PJM'), memberId: member.id, processedBy: req.user!.id, notes: input.data.notes, items: { create: copyIds.map((bookCopyId) => ({ bookCopyId, dueAt, conditionAtBorrow: copies.find((copy) => copy.id === bookCopyId)!.condition })) } }, include: { items: true } });
      for (const copy of copies) {
        const remaining = copy.quantity - copy._count.loanItems - (requestedUnits.get(copy.id) ?? 0);
        await tx.bookCopy.update({ where: { id: copy.id }, data: { status: remaining <= 0 ? CopyStatus.BORROWED : CopyStatus.AVAILABLE } });
      }
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'LOAN_CREATED', entityType: 'LOAN_TRANSACTION', entityId: transaction.id, description: `Peminjaman ${transaction.transactionCode} dibuat.` } });
      await tx.notification.create({ data: { userId: member.userId, title: 'Peminjaman berhasil', message: `Peminjaman ${transaction.transactionCode} berhasil dibuat. Silakan periksa tanggal jatuh tempo.`, type: 'LOAN' } });
      return transaction;
    });
    res.status(201).json({ success: true, message: 'Peminjaman berhasil dibuat.', data: result, meta: null });
  } catch (error: any) {
    const messages: Record<string, [number, string]> = { MEMBER_NOT_ELIGIBLE: [422, 'Anggota tidak aktif, kedaluwarsa, atau akunnya tidak aktif.'], LOAN_LIMIT: [422, 'Batas peminjaman anggota telah tercapai.'], COPY_UNAVAILABLE: [409, 'Salah satu eksemplar tidak tersedia atau kuantitasnya habis.'] };
    if (messages[error.message]) { responseError(res, ...messages[error.message]); return; } next(error);
  }
});

loansRouter.post('/:id/returns', requirePermission('returns.manage'), async (req: AuthRequest, res, next) => {
  try {
    const transactionId = Number(req.params.id); const input = returnSchema.safeParse(req.body);
    if (!Number.isInteger(transactionId) || !input.success) { responseError(res, 400, 'Data pengembalian tidak valid.'); return; }
    const result = await prisma.$transaction(async (tx) => {
      const transaction = await tx.loanTransaction.findUnique({ where: { id: transactionId }, include: { items: { include: { copy: true } }, member: true } });
      if (!transaction) throw new Error('LOAN_NOT_FOUND');
      const settings = await tx.librarySetting.findFirst();
      for (const returned of input.data.items) {
        const item = transaction.items.find((candidate) => candidate.id === returned.loanItemId);
        if (!item || item.status !== LoanItemStatus.BORROWED) throw new Error('ITEM_NOT_BORROWED');
        await tx.loanItem.update({ where: { id: item.id }, data: { status: LoanItemStatus.RETURNED, returnedAt: new Date(), receivedBy: req.user!.id, conditionAtReturn: returned.condition } });
        const activeAfter = await tx.loanItem.count({ where: { bookCopyId: item.bookCopyId, status: LoanItemStatus.BORROWED } });
        const nextCopyStatus = returned.condition === 'MAJOR_DAMAGE' ? CopyStatus.DAMAGED : activeAfter < item.copy.quantity ? CopyStatus.AVAILABLE : CopyStatus.BORROWED;
        await tx.bookCopy.update({ where: { id: item.bookCopyId }, data: { status: nextCopyStatus } });
        if (nextCopyStatus === CopyStatus.AVAILABLE) {
          const alreadyReady = await tx.reservation.findFirst({ where: { bookId: item.copy.bookId, status: ReservationStatus.READY } });
          if (!alreadyReady) {
            const waiting = await tx.reservation.findFirst({ where: { bookId: item.copy.bookId, status: ReservationStatus.WAITING }, orderBy: { queueNumber: 'asc' }, include: { book: true } });
            if (waiting) {
              const expiresAt = new Date();
              expiresAt.setDate(expiresAt.getDate() + (settings?.reservationHoldDays ?? 2));
              await tx.reservation.update({ where: { id: waiting.id }, data: { status: ReservationStatus.READY, readyAt: new Date(), expiresAt } });
              await tx.notification.create({ data: { userId: (await tx.member.findUniqueOrThrow({ where: { id: waiting.memberId }, select: { userId: true } })).userId, title: 'Reservasi siap diambil', message: `Buku “${waiting.book.title}” siap diambil sampai ${expiresAt.toISOString().slice(0, 10)}.`, type: 'RESERVATION' } });
            }
          }
        }
        const returnedAt = new Date();
        const lateDays = Math.max(0, Math.ceil((returnedAt.getTime() - item.dueAt.getTime()) / 86_400_000));
        if (lateDays > 0) {
          await tx.fine.create({ data: { loanItemId: item.id, memberId: transaction.memberId, reason: 'LATE_RETURN', amount: lateDays * (settings?.finePerDay ?? 1000) } });
        }
      }
      const remaining = await tx.loanItem.count({ where: { loanTransactionId: transactionId, status: LoanItemStatus.BORROWED } });
      const status = remaining === 0 ? LoanStatus.COMPLETED : LoanStatus.PARTIALLY_RETURNED;
      const updated = await tx.loanTransaction.update({ where: { id: transactionId }, data: { status }, include: { items: true } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'BOOK_RETURNED', entityType: 'LOAN_TRANSACTION', entityId: transactionId, description: `Pengembalian dicatat untuk ${transaction.transactionCode}.` } });
      await tx.notification.create({ data: { userId: transaction.member.userId, title: 'Pengembalian dicatat', message: `Pengembalian untuk ${transaction.transactionCode} telah dicatat.`, type: 'RETURN' } });
      return updated;
    });
    res.json({ success: true, message: 'Pengembalian berhasil dicatat.', data: result, meta: null });
  } catch (error: any) { if (error.message === 'LOAN_NOT_FOUND') { responseError(res, 404, 'Transaksi tidak ditemukan.'); return; } if (error.message === 'ITEM_NOT_BORROWED') { responseError(res, 409, 'Item sudah dikembalikan atau tidak termasuk transaksi.'); return; } next(error); }
});

loansRouter.post('/items/:id/renew', async (req: AuthRequest, res, next) => {
  try {
    const itemId = Number(req.params.id);
    const result = await prisma.$transaction(async (tx) => {
      const item = await tx.loanItem.findUnique({ where: { id: itemId }, include: { transaction: { include: { member: true } }, copy: { include: { book: true } } } });
      if (!item || item.status !== LoanItemStatus.BORROWED) throw new Error('ITEM_NOT_BORROWED');
      const isStaff = req.user!.role === Role.ADMIN || req.user!.role === Role.PETUGAS;
      if (!isStaff && item.transaction.member.userId !== req.user!.id) throw new Error('FORBIDDEN');
      const settings = await tx.librarySetting.findFirst();
      if (item.renewalCount >= (settings?.maxRenewals ?? 1)) throw new Error('RENEWAL_LIMIT');
      const waitingReservation = await tx.reservation.findFirst({ where: { bookId: item.copy.bookId, status: ReservationStatus.WAITING, memberId: { not: item.transaction.memberId } } });
      if (waitingReservation) throw new Error('RESERVATION_PRIORITY');
      const base = item.dueAt > new Date() ? item.dueAt : new Date();
      const dueAt = new Date(base); dueAt.setDate(dueAt.getDate() + (settings?.loanDurationDays ?? 7));
      const updated = await tx.loanItem.update({ where: { id: item.id }, data: { dueAt, renewalCount: { increment: 1 } } });
      await tx.auditLog.create({ data: { userId: req.user!.id, action: 'LOAN_RENEWED', entityType: 'LOAN_ITEM', entityId: item.id, description: `Perpanjangan item peminjaman ${item.id} dicatat.` } });
      await tx.notification.create({ data: { userId: item.transaction.member.userId, title: 'Peminjaman diperpanjang', message: `Tanggal jatuh tempo item peminjaman diperbarui menjadi ${dueAt.toISOString().slice(0, 10)}.`, type: 'LOAN' } });
      return updated;
    });
    res.json({ success: true, message: 'Peminjaman berhasil diperpanjang.', data: result, meta: null });
  } catch (e: any) {
    const messages: Record<string, [number, string]> = { ITEM_NOT_BORROWED: [409, 'Item tidak sedang dipinjam.'], FORBIDDEN: [403, 'Anda tidak memiliki akses ke peminjaman ini.'], RENEWAL_LIMIT: [422, 'Batas perpanjangan telah tercapai.'], RESERVATION_PRIORITY: [409, 'Perpanjangan ditolak karena ada antrean reservasi.'] };
    if (messages[e.message]) { responseError(res, ...messages[e.message]); return; } next(e);
  }
});
