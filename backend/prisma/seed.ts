import '../src/config/env';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '@prisma/client';
import { PERMISSIONS } from '../src/lib/permissions';

const prisma = new PrismaClient();

const categories = [
  { name: 'Umum', slug: 'umum', description: 'Koleksi umum perpustakaan.' },
  { name: 'Fiksi', slug: 'fiksi', description: 'Novel, cerpen, dan karya fiksi.' },
  { name: 'Sains', slug: 'sains', description: 'Buku sains dan teknologi.' },
  { name: 'Sejarah', slug: 'sejarah', description: 'Sejarah Indonesia dan dunia.' },
];

const authors = [
  { name: 'Pramoedya Ananta Toer', biography: 'Sastrawan Indonesia.' },
  { name: 'Andrea Hirata', biography: 'Penulis novel Laskar Pelangi.' },
  { name: 'Yuval Noah Harari', biography: 'Sejarawan dan penulis Sapiens.' },
];

async function main() {
  for (const permission of PERMISSIONS) {
    for (const role of Object.values(Role)) {
      await prisma.rolePermission.upsert({
        where: { role_permission: { role, permission: permission.key } },
        update: {},
        create: { role, permission: permission.key, allowed: permission.roles.includes(role) },
      });
    }
  }

  await prisma.librarySetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      libraryName: 'Perpustakaan Daerah',
      libraryAddress: 'Jl. Contoh No. 1',
      libraryPhone: '021-0000000',
      libraryEmail: 'info@perpustakaan.local',
    },
  });

  for (const category of categories) {
    await prisma.category.upsert({ where: { slug: category.slug }, update: {}, create: category });
  }

  const authorRecords = [];
  for (const author of authors) {
    authorRecords.push(
      await prisma.author.upsert({ where: { id: authors.indexOf(author) + 1 }, update: {}, create: { id: authors.indexOf(author) + 1, ...author } }),
    );
  }

  const passwordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345!', 12);
  await prisma.user.upsert({
    where: { email: 'admin@perpustakaan.local' },
    update: {},
    create: { name: 'Administrator', email: 'admin@perpustakaan.local', passwordHash, role: Role.ADMIN },
  });

  const staffPasswordHash = await bcrypt.hash(process.env.SEED_STAFF_PASSWORD ?? 'Petugas12345!', 12);
  await prisma.user.upsert({
    where: { email: 'petugas@perpustakaan.local' },
    update: {},
    create: { name: 'Petugas Perpustakaan', email: 'petugas@perpustakaan.local', passwordHash: staffPasswordHash, role: Role.PETUGAS },
  });

  const memberPasswordHash = await bcrypt.hash(process.env.SEED_MEMBER_PASSWORD ?? 'Anggota12345!', 12);
  const memberUser = await prisma.user.upsert({
    where: { email: 'anggota@perpustakaan.local' },
    update: {},
    create: { name: 'Anggota Demo', email: 'anggota@perpustakaan.local', passwordHash: memberPasswordHash, role: Role.ANGGOTA },
  });
  await prisma.member.upsert({
    where: { userId: memberUser.id },
    update: {},
    create: { userId: memberUser.id, memberNumber: 'AGT-0001', phone: '081200000000', address: 'Jl. Contoh No. 2' },
  });

  const books = [
    {
      isbn: '9789799731234',
      title: 'Bumi Manusia',
      publisher: 'Hasta Mitra',
      publicationYear: 1980,
      language: 'Indonesia',
      pageCount: 535,
      description: 'Novel sejarah karya Pramoedya Ananta Toer.',
      authorId: 1,
      categorySlug: 'fiksi',
      copyBarcodes: ['BK-0001'],
    },
    {
      isbn: '9789793062792',
      title: 'Laskar Pelangi',
      publisher: 'Bentang Pustaka',
      publicationYear: 2005,
      language: 'Indonesia',
      pageCount: 529,
      description: 'Kisah anak-anak Belitung dalam menempuh pendidikan.',
      authorId: 2,
      categorySlug: 'fiksi',
      copyBarcodes: ['BK-0003'],
    },
    {
      isbn: '9786024240777',
      title: 'Sapiens: Riwayat Singkat Umat Manusia',
      publisher: 'Kepustakaan Populer Gramedia',
      publicationYear: 2017,
      language: 'Indonesia',
      pageCount: 528,
      description: 'Sejarah singkat perkembangan umat manusia.',
      authorId: 3,
      categorySlug: 'sejarah',
      copyBarcodes: ['BK-0004'],
    },
  ];

  for (const item of books) {
    const book = await prisma.book.upsert({
      where: { isbn: item.isbn },
      update: {},
      create: {
        isbn: item.isbn,
        title: item.title,
        publisher: item.publisher,
        publicationYear: item.publicationYear,
        language: item.language,
        pageCount: item.pageCount,
        description: item.description,
      },
    });

    await prisma.bookAuthor.upsert({
      where: { bookId_authorId: { bookId: book.id, authorId: item.authorId } },
      update: {},
      create: { bookId: book.id, authorId: item.authorId },
    });

    const category = await prisma.category.findUniqueOrThrow({ where: { slug: item.categorySlug } });
    await prisma.bookCategory.upsert({
      where: { bookId_categoryId: { bookId: book.id, categoryId: category.id } },
      update: {},
      create: { bookId: book.id, categoryId: category.id },
    });

    for (const barcode of item.copyBarcodes) {
      await prisma.bookCopy.upsert({
        where: { barcode },
        update: {},
        create: { bookId: book.id, barcode, shelfLocation: 'Rak A-01' },
      });
    }
  }

  console.log('Seed development selesai.');
}

main()
  .catch((error) => {
    console.error('Seed gagal:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
