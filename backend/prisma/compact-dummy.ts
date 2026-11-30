import '../src/config/env';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const EXTRA_STAFF_EMAILS = [
  'dewi.kartika@perpustakaan.local',
  'rizky.pratama@perpustakaan.local',
  'siti.nurhaliza@perpustakaan.local',
  'bambang.susilo@perpustakaan.local',
];

async function main() {
  const result = await prisma.$transaction(async (tx) => {
    const loans = await tx.loanTransaction.findMany({
      where: { transactionCode: { startsWith: 'TRX-2026-' } },
      select: { id: true },
    });
    const loanIds = loans.map((loan) => loan.id);
    const items = await tx.loanItem.findMany({
      where: { loanTransactionId: { in: loanIds } },
      select: { id: true },
    });
    const itemIds = items.map((item) => item.id);

    const dummyMembers = await tx.member.findMany({
      where: { memberNumber: { startsWith: 'AGT-2026-' } },
      select: { id: true, userId: true },
    });
    const memberIds = dummyMembers.map((member) => member.id);
    const dummyMemberUserIds = dummyMembers.map((member) => member.userId);

    const extraStaff = await tx.user.findMany({
      where: { email: { in: EXTRA_STAFF_EMAILS } },
      select: { id: true },
    });
    const dummyUserIds = [...dummyMemberUserIds, ...extraStaff.map((user) => user.id)];

    const fines = await tx.fine.deleteMany({
      where: { OR: [{ loanItemId: { in: itemIds } }, { memberId: { in: memberIds } }] },
    });
    const loanItems = await tx.loanItem.deleteMany({ where: { id: { in: itemIds } } });
    const loanTransactions = await tx.loanTransaction.deleteMany({ where: { id: { in: loanIds } } });
    const reservations = await tx.reservation.deleteMany({ where: { reservationCode: { startsWith: 'RSV-2026-' } } });
    const notifications = await tx.notification.deleteMany({ where: { userId: { in: dummyUserIds } } });
    const markers = await tx.auditLog.deleteMany({
      where: { action: { in: ['DUMMY_SEED_V1', 'DUMMY_SEED_FINES_V2'] } },
    });
    const dummyLogs = await tx.auditLog.deleteMany({ where: { description: { contains: ' melakukan ' } } });
    const auditByDummyUsers = await tx.auditLog.deleteMany({ where: { userId: { in: dummyUserIds } } });
    const members = await tx.member.deleteMany({ where: { id: { in: memberIds } } });
    const users = await tx.user.deleteMany({ where: { id: { in: dummyUserIds } } });
    const copies = await tx.bookCopy.deleteMany({ where: { barcode: { startsWith: 'BK-2026-' } } });

    return {
      fines: fines.count,
      loanItems: loanItems.count,
      loanTransactions: loanTransactions.count,
      reservations: reservations.count,
      notifications: notifications.count,
      auditLogs: markers.count + dummyLogs.count + auditByDummyUsers.count,
      members: members.count,
      users: users.count,
      copies: copies.count,
    };
  });

  console.log('Data dummy lama dibersihkan:', JSON.stringify(result));
}

main()
  .catch((error) => {
    console.error('Pembersihan gagal:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
