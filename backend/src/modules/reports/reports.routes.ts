import { Router, type NextFunction, type Request, type Response } from 'express';
import { Role, LoanItemStatus, FineStatus, CopyStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { requireAuth, requirePermission } from '../../middleware/auth';
import { csv, excelXml, pdfTable } from '../../lib/export';
import { buildReportRows, isReportType, reportFilenames, reportTitles } from './report-data';

export const reportsRouter = Router();
reportsRouter.use(['/reports', '/dashboard'], requireAuth, requirePermission('reports.view'));

reportsRouter.get('/dashboard/summary', async (_req, res, next) => {
  try {
    const [books, copies, members, activeLoans, unpaidFines] = await Promise.all([
      prisma.book.count({ where: { deletedAt: null } }),
      prisma.bookCopy.findMany({ where: { status: CopyStatus.AVAILABLE }, select: { quantity: true, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } } }),
      prisma.member.count({ where: { status: 'ACTIVE' } }),
      prisma.loanItem.count({ where: { status: LoanItemStatus.BORROWED } }),
      prisma.fine.aggregate({ where: { status: FineStatus.UNPAID }, _sum: { amount: true }, _count: true }),
    ]);
    const availableCopies = copies.reduce((sum, copy) => sum + Math.max(0, copy.quantity - copy._count.loanItems), 0);
    res.json({ success: true, message: 'Ringkasan dashboard berhasil dimuat.', data: { books, availableCopies, activeMembers: members, activeLoanItems: activeLoans, unpaidFineCount: unpaidFines._count, unpaidFineAmount: unpaidFines._sum.amount ?? 0 }, meta: null });
  } catch (e) { next(e); }
});

reportsRouter.get('/reports/loans', async (req, res, next) => {
  try {
    const from = typeof req.query.from === 'string' ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' ? new Date(req.query.to) : undefined;
    const loans = await prisma.loanTransaction.findMany({ where: { borrowedAt: { gte: from, lte: to } }, include: { member: { select: { memberNumber: true, user: { select: { name: true } } } }, items: { select: { status: true, dueAt: true, returnedAt: true, copy: { select: { barcode: true, book: { select: { title: true } } } } } } }, orderBy: { borrowedAt: 'desc' } });
    res.json({ success: true, message: 'Laporan peminjaman berhasil dimuat.', data: loans, meta: { from, to } });
  } catch (e) { next(e); }
});

reportsRouter.get('/reports/returns', async (req, res, next) => {
  try {
    const from = typeof req.query.from === 'string' ? new Date(req.query.from) : undefined;
    const to = typeof req.query.to === 'string' ? new Date(req.query.to) : undefined;
    const data = await prisma.loanItem.findMany({
      where: { returnedAt: { gte: from, lte: to }, status: 'RETURNED' },
      include: {
        transaction: { include: { member: { select: { memberNumber: true, user: { select: { name: true } } } } } },
        copy: { include: { book: { select: { title: true } } } },
      },
      orderBy: { returnedAt: 'desc' },
    });
    res.json({ success: true, message: 'Laporan pengembalian berhasil dimuat.', data, meta: { from, to } });
  } catch (e) { next(e); }
});

reportsRouter.get('/reports/collection', async (_req, res, next) => {
  try {
    const books = await prisma.book.findMany({
      where: { deletedAt: null },
      include: {
        authors: { include: { author: { select: { name: true } } } },
        categories: { include: { category: { select: { name: true } } } },
        copies: { select: { barcode: true, status: true, quantity: true, shelfLocation: true, condition: true, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } } },
      },
      orderBy: { title: 'asc' },
    });
    const count = (copies: { status: string; quantity: number; _count: { loanItems: number } }[], status: string) =>
      copies.filter((copy) => copy.status === status).reduce((sum, copy) => sum + (status === 'AVAILABLE' ? Math.max(0, copy.quantity - copy._count.loanItems) : copy.quantity), 0);
    const data = books.map((book) => ({
      ...book,
      totalCopies: book.copies.reduce((sum, copy) => sum + copy.quantity, 0),
      availableCopies: count(book.copies, 'AVAILABLE'),
      borrowedCopies: count(book.copies, 'BORROWED'),
      damagedCopies: count(book.copies, 'DAMAGED'),
      lostCopies: count(book.copies, 'LOST'),
      retiredCopies: count(book.copies, 'RETIRED'),
      maintenanceCopies: count(book.copies, 'MAINTENANCE'),
    }));
    res.json({ success: true, message: 'Laporan koleksi berhasil dimuat.', data, meta: { totalItems: data.length } });
  } catch (e) { next(e); }
});

reportsRouter.get('/reports/fines', async (_req, res, next) => {
  try { const data = await prisma.fine.findMany({ include: { member: { select: { memberNumber: true, user: { select: { name: true } } } } }, orderBy: { createdAt: 'desc' } }); const summary = await prisma.fine.groupBy({ by: ['status'], _sum: { amount: true }, _count: true }); res.json({ success: true, message: 'Laporan denda berhasil dimuat.', data, meta: { summary } }); } catch (e) { next(e); }
});

reportsRouter.get('/reports/members', async (_req, res, next) => {
  try { const data = await prisma.member.findMany({ include: { user: { select: { name: true, email: true, isActive: true } }, _count: { select: { loans: true, reservations: true, fines: true } } }, orderBy: { joinedAt: 'desc' } }); res.json({ success: true, message: 'Laporan anggota berhasil dimuat.', data, meta: null }); } catch (e) { next(e); }
});

reportsRouter.get('/reports/reservations', async (_req, res, next) => {
  try { const data = await prisma.reservation.findMany({ include: { book: { select: { title: true } }, member: { select: { memberNumber: true, user: { select: { name: true } } } } }, orderBy: { reservedAt: 'desc' } }); res.json({ success: true, message: 'Laporan reservasi berhasil dimuat.', data, meta: null }); } catch (e) { next(e); }
});

reportsRouter.get('/reports/overdue', async (_req, res, next) => {
  try {
    const data = await prisma.loanItem.findMany({
      where: { status: 'BORROWED', dueAt: { lt: new Date() } },
      include: {
        transaction: { include: { member: { select: { memberNumber: true, user: { select: { name: true } } } } } },
        copy: { include: { book: { select: { title: true } } } },
      },
      orderBy: { dueAt: 'asc' },
    });
    res.json({ success: true, message: 'Laporan keterlambatan berhasil dimuat.', data, meta: { totalItems: data.length } });
  } catch (e) { next(e); }
});

function exportHandler(format: 'csv' | 'xls' | 'pdf') {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const type = req.params.type;
      if (!isReportType(type)) {
        res.status(404).json({ success: false, message: 'Jenis laporan tidak dikenal.' });
        return;
      }
      const fromRaw = typeof req.query.from === 'string' && req.query.from ? req.query.from : undefined;
      const toRaw = typeof req.query.to === 'string' && req.query.to ? req.query.to : undefined;
      const from = fromRaw ? new Date(fromRaw) : undefined;
      const to = toRaw ? new Date(toRaw) : undefined;
      if ((fromRaw && Number.isNaN(from!.getTime())) || (toRaw && Number.isNaN(to!.getTime()))) {
        res.status(400).json({ success: false, message: 'Format tanggal tidak valid.' });
        return;
      }
      const rows = await buildReportRows(type, from, to);
      const filename = reportFilenames[type];
      if (format === 'csv') {
        res.type('text/csv; charset=utf-8').attachment(`${filename}.csv`).send(`\uFEFF${csv(rows)}`);
      } else if (format === 'xls') {
        res.type('application/vnd.ms-excel; charset=utf-8').attachment(`${filename}.xls`).send(excelXml(rows));
      } else {
        res.type('application/pdf').attachment(`${filename}.pdf`).send(pdfTable(reportTitles[type], rows));
      }
    } catch (e) { next(e); }
  };
}

reportsRouter.get('/reports/:type/export.csv', exportHandler('csv'));
reportsRouter.get('/reports/:type/export.xls', exportHandler('xls'));
reportsRouter.get('/reports/:type/export.pdf', exportHandler('pdf'));
