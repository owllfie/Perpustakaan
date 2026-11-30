import { LoanItemStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export type ReportType = 'collection' | 'loans' | 'returns' | 'overdue' | 'members' | 'reservations' | 'fines';

export const reportTitles: Record<ReportType, string> = {
  collection: 'Laporan Koleksi Buku',
  loans: 'Laporan Peminjaman',
  returns: 'Laporan Pengembalian',
  overdue: 'Laporan Peminjaman Terlambat',
  members: 'Laporan Anggota',
  reservations: 'Laporan Reservasi',
  fines: 'Laporan Denda',
};

export const reportFilenames: Record<ReportType, string> = {
  collection: 'laporan-koleksi',
  loans: 'laporan-peminjaman',
  returns: 'laporan-pengembalian',
  overdue: 'laporan-keterlambatan',
  members: 'laporan-anggota',
  reservations: 'laporan-reservasi',
  fines: 'laporan-denda',
};

export const reportTypes = Object.keys(reportTitles) as ReportType[];

export function isReportType(value: string): value is ReportType {
  return reportTypes.includes(value as ReportType);
}

const iso = (value: Date | null | undefined) => value?.toISOString() ?? '';

/** One source of truth for CSV, Excel, PDF, and print output. */
export async function buildReportRows(type: ReportType, from?: Date, to?: Date): Promise<string[][]> {
  if (type === 'collection') {
    const books = await prisma.book.findMany({
      where: { deletedAt: null },
      include: {
        authors: { include: { author: { select: { name: true } } } },
        copies: { select: { status: true, quantity: true, _count: { select: { loanItems: { where: { status: LoanItemStatus.BORROWED } } } } } },
      },
      orderBy: { title: 'asc' },
    });
    const rows = [['Judul', 'ISBN', 'Penulis', 'Penerbit', 'Tahun', 'Total eksemplar', 'Tersedia', 'Dipinjam', 'Rusak', 'Hilang', 'Nonaktif']];
    for (const book of books) {
      const count = (status: string) =>
        book.copies
          .filter((copy) => copy.status === status)
          .reduce((sum, copy) => sum + (status === 'AVAILABLE' ? Math.max(0, copy.quantity - copy._count.loanItems) : copy.quantity), 0);
      rows.push([
        book.title,
        book.isbn ?? '',
        book.authors.map((item) => item.author.name).join('; '),
        book.publisher ?? '',
        String(book.publicationYear ?? ''),
        String(book.copies.reduce((sum, copy) => sum + copy.quantity, 0)),
        String(count('AVAILABLE')),
        String(count('BORROWED')),
        String(count('DAMAGED')),
        String(count('LOST')),
        String(count('RETIRED')),
      ]);
    }
    return rows;
  }

  if (type === 'loans') {
    const loans = await prisma.loanTransaction.findMany({
      where: { borrowedAt: { gte: from, lte: to } },
      include: { member: { select: { memberNumber: true, user: { select: { name: true } } } }, items: { include: { copy: { include: { book: true } } } } },
      orderBy: { borrowedAt: 'desc' },
    });
    const rows = [['Kode transaksi', 'Nomor anggota', 'Nama anggota', 'Judul', 'Barcode', 'Dipinjam', 'Jatuh tempo', 'Status']];
    for (const loan of loans) {
      for (const item of loan.items) {
        rows.push([loan.transactionCode, loan.member.memberNumber, loan.member.user.name, item.copy.book.title, item.copy.barcode, iso(loan.borrowedAt), iso(item.dueAt), item.status]);
      }
    }
    return rows;
  }

  if (type === 'returns' || type === 'overdue') {
    const overdue = type === 'overdue';
    const data = await prisma.loanItem.findMany({
      where: overdue ? { status: 'BORROWED', dueAt: { lt: new Date() } } : { returnedAt: { gte: from, lte: to }, status: 'RETURNED' },
      include: { transaction: { include: { member: { select: { memberNumber: true, user: { select: { name: true } } } } } }, copy: { include: { book: { select: { title: true } } } } },
      orderBy: overdue ? { dueAt: 'asc' } : { returnedAt: 'desc' },
    });
    const rows = overdue
      ? [['Kode transaksi', 'Nomor anggota', 'Nama anggota', 'Judul', 'Barcode', 'Jatuh tempo', 'Hari terlambat']]
      : [['Kode transaksi', 'Nomor anggota', 'Nama anggota', 'Judul', 'Barcode', 'Dikembalikan', 'Jatuh tempo']];
    for (const item of data) {
      const base = [item.transaction.transactionCode, item.transaction.member.memberNumber, item.transaction.member.user.name, item.copy.book.title, item.copy.barcode];
      rows.push(overdue
        ? [...base, iso(item.dueAt), String(Math.max(0, Math.ceil((Date.now() - item.dueAt.getTime()) / 86_400_000)))]
        : [...base, iso(item.returnedAt), iso(item.dueAt)]);
    }
    return rows;
  }

  if (type === 'members') {
    const data = await prisma.member.findMany({ include: { user: { select: { name: true, email: true, isActive: true } } }, orderBy: { memberNumber: 'asc' } });
    const rows = [['Nomor anggota', 'Nama', 'Email', 'Telepon', 'Status', 'Bergabung', 'Kedaluwarsa', 'Akun aktif']];
    for (const member of data) {
      rows.push([member.memberNumber, member.user.name, member.user.email, member.phone ?? '', member.status, iso(member.joinedAt), iso(member.membershipExpiresAt), member.user.isActive ? 'Ya' : 'Tidak']);
    }
    return rows;
  }

  if (type === 'reservations') {
    const data = await prisma.reservation.findMany({ include: { book: { select: { title: true } }, member: { select: { memberNumber: true, user: { select: { name: true } } } } }, orderBy: { reservedAt: 'desc' } });
    const rows = [['Kode reservasi', 'Nomor anggota', 'Nama anggota', 'Judul', 'Antrean', 'Status', 'Direservasi', 'Siap diambil', 'Kedaluwarsa']];
    for (const item of data) {
      rows.push([item.reservationCode, item.member.memberNumber, item.member.user.name, item.book.title, String(item.queueNumber), item.status, iso(item.reservedAt), iso(item.readyAt), iso(item.expiresAt)]);
    }
    return rows;
  }

  const data = await prisma.fine.findMany({ include: { member: { select: { memberNumber: true, user: { select: { name: true } } } } }, orderBy: { createdAt: 'desc' } });
  const rows = [['Anggota', 'Nama', 'Alasan', 'Nominal', 'Status', 'Dibuat']];
  for (const fine of data) {
    rows.push([fine.member.memberNumber, fine.member.user.name, fine.reason, String(fine.amount), fine.status, iso(fine.createdAt)]);
  }
  return rows;
}
