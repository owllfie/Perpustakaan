import '../src/config/env';
import bcrypt from 'bcryptjs';
import {
  PrismaClient,
  Role,
  CopyStatus,
  CopyCondition,
  LoanStatus,
  LoanItemStatus,
  ReservationStatus,
  FineReason,
  FineStatus,
} from '@prisma/client';

const prisma = new PrismaClient();
const MARKER = 'DUMMY_SEED_V1';

function rng(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

const random = rng(20261123);
const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)];
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const daysAhead = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const pad = (value: number, length = 4) => String(value).padStart(length, '0');

const categories = [
  { name: 'Fiksi', slug: 'fiksi', description: 'Novel, cerpen, dan karya sastra fiksi.' },
  { name: 'Non-Fiksi', slug: 'non-fiksi', description: 'Karya berisi fakta dan informasi aktual.' },
  { name: 'Sains', slug: 'sains', description: 'Buku sains, matematika, dan ilmu alam.' },
  { name: 'Teknologi', slug: 'teknologi', description: 'Pemrograman, sistem informasi, dan teknologi.' },
  { name: 'Sejarah', slug: 'sejarah', description: 'Sejarah Indonesia dan peradaban dunia.' },
  { name: 'Biografi', slug: 'biografi', description: 'Riwayat hidup tokoh inspiratif.' },
  { name: 'Pendidikan', slug: 'pendidikan', description: 'Metode belajar dan ilmu kependidikan.' },
  { name: 'Ekonomi', slug: 'ekonomi', description: 'Ekonomi, bisnis, dan manajemen.' },
  { name: 'Hukum', slug: 'hukum', description: 'Hukum, peraturan, dan tata negara.' },
  { name: 'Kesehatan', slug: 'kesehatan', description: 'Kesehatan, gizi, dan kedokteran.' },
  { name: 'Sastra', slug: 'sastra', description: 'Kritik sastra dan kumpulan esai.' },
  { name: 'Anak', slug: 'anak', description: 'Buku bacaan untuk anak usia dini.' },
];

const authors = [
  { name: 'Pramoedya Ananta Toer', biography: 'Sastrawan Indonesia yang menulis Tetralogi Buru.' },
  { name: 'Andrea Hirata', biography: 'Penulis novel Laskar Pelangi dari Belitung.' },
  { name: 'Ayu Utami', biography: 'Penulis novel Saman dan cerita pendek.' },
  { name: 'Eka Kurniawan', biography: 'Penulis novel Cantik Itu Luka.' },
  { name: 'Tere Liye', biography: 'Penulis novel fiksi remaja dan fantasi.' },
  { name: 'Habiburrahman El Shirazy', biography: 'Penulis novel Ayat-Ayat Cinta.' },
  { name: 'Mira W.', biography: 'Penulis novel romansa Indonesia.' },
  { name: 'NH. Dini', biography: 'Sastrawan perempuan Indonesia yang produktif.' },
  { name: 'Chairil Anwar', biography: 'Penyair Pelopor Angkatan 45.' },
  { name: 'Yuval Noah Harari', biography: 'Sejarawan dan penulis Sapiens.' },
  { name: 'George Orwell', biography: 'Penulis novel Nineteen Eighty-Four.' },
  { name: 'Aldous Huxley', biography: 'Penulis novel Brave New World.' },
  { name: 'Haruki Murakami', biography: 'Penulis novel Jepang terkenal.' },
  { name: 'Paulo Coelho', biography: 'Penulis novel motivasi asal Brasil.' },
  { name: 'J.K. Rowling', biography: 'Penulis serial Harry Potter.' },
  { name: 'Agatha Christie', biography: 'Penulis cerita detektif legendaris.' },
  { name: 'Dan Brown', biography: 'Penulis novel thriller sejarah.' },
  { name: 'Robert C. Martin', biography: 'Penulis buku rekayasa perangkat lunak.' },
  { name: 'Donald E. Knuth', biography: 'Ilmuwan komputer dan penulis The Art of Computer Programming.' },
  { name: 'Andrew S. Tanenbaum', biography: 'Penulis buku sistem operasi dan jaringan komputer.' },
  { name: 'Bjarne Stroustrup', biography: 'Pencipta bahasa pemrograman C++.' },
  { name: 'Martin Fowler', biography: 'Penulis buku desain perangkat lunak.' },
  { name: 'Walter Isaacson', biography: 'Penulis biografi tokoh sains dan teknologi.' },
  { name: 'Nassim Nicholas Taleb', biography: 'Penulis buku Antifragile dan The Black Swan.' },
  { name: 'Daniel Kahneman', biography: 'Psikolog dan penulis Thinking, Fast and Slow.' },
  { name: 'Malcolm Gladwell', biography: 'Penulis buku psikologi sosial populer.' },
  { name: 'Sinta Nuriyah', biography: 'Tokoh pendidikan dan pemberdayaan perempuan.' },
  { name: 'M. Quraish Shihab', biography: 'Ulama dan penulis tafsir Al-Qur’an.' },
  { name: 'M. C. Ricklefs', biography: 'Sejarawan Australia yang menulis sejarah Indonesia modern.' },
  { name: 'Sudarsono', biography: 'Penulis buku hukum Indonesia.' },
  { name: 'Philip Kotler', biography: 'Pakarnya pemasaran modern asal Amerika Serikat.' },
  { name: 'Wardani', biography: 'Penulis buku dasar-dasar kependidikan.' },
  { name: 'Supari', biography: 'Penulis buku gizi dan kesehatan masyarakat.' },
  { name: 'Dewi Kartika', biography: 'Penulis buku bacaan anak Indonesia.' },
  { name: 'Ratna Sari', biography: 'Penulis dongeng dan cerita rakyat Nusantara.' },
];

const books: [string, string, string, string, number, number, string][] = [
  ['Bumi Manusia', 'Pramoedya Ananta Toer', 'fiksi', 'Hasta Mitra', 1980, 535, 'Novel sejarah tentang pergerakan nasional Indonesia.'],
  ['Anak Semua Bangsa', 'Pramoedya Ananta Toer', 'fiksi', 'Hasta Mitra', 1980, 435, 'Sekuel Bumi Manusia yang mengikuti perjuangan Minke.'],
  ['Laskar Pelangi', 'Andrea Hirata', 'fiksi', 'Bentang Pustaka', 2005, 529, 'Kisah anak-anak Belitung dalam menempuh pendidikan.'],
  ['Sang Pemimpi', 'Andrea Hirata', 'fiksi', 'Bentang Pustaka', 2006, 396, 'Lanjutan kisah Ikal dan sahabat-sahabatnya.'],
  ['Saman', 'Ayu Utami', 'sastra', 'Kepustakaan Populer Gramedia', 1998, 253, 'Novel yang mengangkat tokoh perempuan Indonesia.'],
  ['Cantik Itu Luka', 'Eka Kurniawan', 'fiksi', 'Bentang Pustaka', 2002, 368, 'Novel tentang cinta, kekerasan, dan sejarah Indonesia.'],
  ['Ranggular', 'Eka Kurniawan', 'sastra', 'Bentang Pustaka', 2016, 214, 'Kumpulan cerita pendek pilihan.'],
  ['Hafalan Shalat Delisa', 'Tere Liye', 'fiksi', 'Republika', 2005, 240, 'Kisah keluarga yang selamat dari tsunami Aceh.'],
  ['Bumi', 'Tere Liye', 'fiksi', 'Sapu Laut', 2014, 415, 'Petualangan Raib dan Eliana melintasi dunia paralel.'],
  ['Ayat-Ayat Cinta', 'Habiburrahman El Shirazy', 'fiksi', 'Republika', 2004, 408, 'Novel cinta dan keimanan di Kairo.'],
  ['Ketika Cinta Bertasbih', 'Habiburrahman El Shirazy', 'fiksi', 'Republika', 2007, 520, 'Kisah perjuangan hidup dan cinta seorang mahasiswa.'],
  ['Cinta Suci Zahrana', 'Habiburrahman El Shirazy', 'fiksi', 'Republika', 2010, 412, 'Kisah cinta, keimanan, dan keluarga.'],
  ['Dokter Nona Friska', 'Mira W.', 'fiksi', 'Gramedia', 2003, 312, 'Roman romansa dengan latar dunia medis.'],
  ['Pintu Hari Ini', 'Mira W.', 'fiksi', 'Gramedia', 2008, 288, 'Kisah pilihan hidup dan cinta.'],
  ['Hati yang Damai', 'NH. Dini', 'sastra', 'Kepustakaan Populer Gramedia', 1985, 194, 'Kumpulan cerita pendek tentang kehidupan perempuan.'],
  ['Derai-derai Cemara', 'Chairil Anwar', 'sastra', 'Pustaka Jaya', 1995, 128, 'Kumpulan puisi Chairil Anwar.'],
  ['Sapiens: Riwayat Singkat Umat Manusia', 'Yuval Noah Harari', 'sejarah', 'Kepustakaan Populer Gramedia', 2017, 528, 'Sejarah singkat perkembangan umat manusia.'],
  ['Homo Deus', 'Yuval Noah Harari', 'sejarah', 'Kepustakaan Populer Gramedia', 2018, 496, 'Masa depan umat manusia di era teknologi.'],
  ['1984', 'George Orwell', 'fiksi', 'Kepustakaan Populer Gramedia', 1949, 328, 'Novel distopia tentang pengawasan Negara.'],
  ['Animal Farm', 'George Orwell', 'fiksi', 'Kepustakaan Populer Gramedia', 1945, 152, 'Alegori politik dalam bentuk dongeng hewan.'],
  ['Brave New World', 'Aldous Huxley', 'fiksi', 'Gramedia', 1932, 288, 'Novel distopia tentang masyarakat masa depan.'],
  ['Norwegian Wood', 'Haruki Murakami', 'fiksi', 'Kepustakaan Populer Gramedia', 1987, 400, 'Novel tentang cinta dan kehilangan.'],
  ['Kafka on the Shore', 'Haruki Murakami', 'fiksi', 'Kepustakaan Populer Gramedia', 2002, 505, 'Novel surealis tentang pencarian jati diri.'],
  ['The Alchemist', 'Paulo Coelho', 'fiksi', 'Kepustakaan Populer Gramedia', 1988, 208, 'Kisah pencarian harta dan takdir diri.'],
  ['Harry Potter and the Philosopher’s Stone', 'J.K. Rowling', 'anak', 'Gramedia', 1997, 320, 'Petualangan pertama Harry Potter di Hogwarts.'],
  ['Harry Potter and the Chamber of Secrets', 'J.K. Rowling', 'anak', 'Gramedia', 1998, 352, 'Misteri Kamar Rahasia di Hogwarts.'],
  ['Murder on the Orient Express', 'Agatha Christie', 'fiksi', 'Gramedia', 1934, 256, 'Misteri pembunuhan di kereta Orient Express.'],
  ['The Da Vinci Code', 'Dan Brown', 'fiksi', 'Gramedia', 2003, 489, 'Thriller sejarah tentang rahasia Maria Magdalena.'],
  ['Clean Code', 'Robert C. Martin', 'teknologi', 'Erlangga', 2008, 464, 'Panduan menulis kode yang bersih dan mudah dipelihara.'],
  ['The Clean Coder', 'Robert C. Martin', 'teknologi', 'Erlangga', 2011, 280, 'Disiplin dan profesionalisme seorang programmer.'],
  ['The Art of Computer Programming', 'Donald E. Knuth', 'teknologi', 'Addison-Wesley', 1968, 650, 'Karya klasik tentang algoritma komputer.'],
  ['Computer Networks', 'Andrew S. Tanenbaum', 'teknologi', 'Prentice Hall', 1981, 880, 'Buku referensi jaringan komputer.'],
  ['Modern Operating Systems', 'Andrew S. Tanenbaum', 'teknologi', 'Prentice Hall', 1992, 1100, 'Buku referensi sistem operasi modern.'],
  ['The C++ Programming Language', 'Bjarne Stroustrup', 'teknologi', 'Addison-Wesley', 1985, 1320, 'Buku panduan lengkap bahasa C++.'],
  ['Refactoring', 'Martin Fowler', 'teknologi', 'Addison-Wesley', 1999, 448, 'Teknik perbaikan struktur kode tanpa mengubah perilaku.'],
  ['Steve Jobs', 'Walter Isaacson', 'biografi', 'Kepustakaan Populer Gramedia', 2011, 656, 'Biografi pendiri Apple Inc.'],
  ['Einstein: His Life and Universe', 'Walter Isaacson', 'biografi', 'Kepustakaan Populer Gramedia', 2007, 704, 'Biografi Albert Einstein.'],
  ['Antifragile', 'Nassim Nicholas Taleb', 'ekonomi', 'Kepustakaan Populer Gramedia', 2012, 544, 'Hidup di dunia yang penuh ketidakpastian.'],
  ['The Black Swan', 'Nassim Nicholas Taleb', 'ekonomi', 'Kepustakaan Populer Gramedia', 2007, 528, 'Tentang peristiwa langka yang berdampak besar.'],
  ['Thinking, Fast and Slow', 'Daniel Kahneman', 'kesehatan', 'Kepustakaan Populer Gramedia', 2011, 499, 'Psikologi cara manusia berpikir dan mengambil keputusan.'],
  ['Outliers', 'Malcolm Gladwell', 'pendidikan', 'Kepustakaan Populer Gramedia', 2008, 320, 'Faktor di balik kesuksesan luar biasa.'],
  ['The Tipping Point', 'Malcolm Gladwell', 'ekonomi', 'Kepustakaan Populer Gramedia', 2000, 304, 'Bagaimana ide kecil menjadi tren besar.'],
  ['Perempuan dan Pendidikan', 'Sinta Nuriyah', 'pendidikan', 'Pustaka Alvabet', 2014, 220, 'Catatan tentang pendidikan dan pemberdayaan perempuan.'],
  ['Tafsir Al-Misbah', 'M. Quraish Shihab', 'hukum', 'Lentera Hati', 2002, 780, 'Tafsir Al-Qur’an dengan pendekatan kontekstual.'],
  ['Sejarah Indonesia Modern', 'M. C. Ricklefs', 'sejarah', 'Yayasan Obor Indonesia', 2008, 656, 'Sejarah Indonesia sejak masa kolonial.'],
  ['Pengantar Ilmu Hukum', 'Sudarsono', 'hukum', 'Rineka Cipta', 2012, 288, 'Dasar-dasar ilmu hukum di Indonesia.'],
  ['Manajemen Pemasaran', 'Philip Kotler', 'ekonomi', 'Erlangga', 2016, 840, 'Buku teks manajemen pemasaran modern.'],
  ['Dasar-Dasar Kependidikan', 'Wardani', 'pendidikan', 'Rineka Cipta', 2015, 210, 'Pengantar ilmu kependidikan untuk guru.'],
  ['Gizi dan Kesehatan Masyarakat', 'Supari', 'kesehatan', 'Rajawali Pers', 2013, 320, 'Prinsip gizi untuk kesehatan masyarakat.'],
  ['Cerita Bergambar Si Kancil', 'Dewi Kartika', 'anak', 'Mizan', 2018, 48, 'Kumpulan dongeng bergambar untuk anak.'],
  ['Dongeng Nusantara', 'Ratna Sari', 'anak', 'Mizan', 2019, 64, 'Dongeng rakyat dari berbagai daerah di Indonesia.'],
];

const memberNames = [
  'Siti Rahmawati', 'Ahmad Fauzi', 'Dewi Anggraini', 'Budi Santoso', 'Rina Wulandari',
  'Muhammad Rizky', 'Nur Aini', 'Agus Setiawan', 'Fitri Handayani', 'Slamet Riyadi',
  'Maya Sari', 'Hendra Gunawan', 'Lia Kartika', 'Wahyu Hidayat', 'Intan Permata',
  'Joko Susilo', 'Ratna Puspita', 'Arif Maulana', 'Suci Ramadhani', 'Teguh Prasetyo',
  'Yuni Kartika', 'Fajar Nugroho', 'Nelawati', 'Reza Mahendra', 'Dwi Cahyani',
  'Bambang Wibowo', 'Ayu Lestari', 'Roni Saputra', 'Laras Utami', 'Eko Purnomo',
  'Wulan Sari', 'Hasyim Asyari', 'Nadia Putri', 'Iwan Kurniawan', 'Erma Susanti',
  'Vina Anggraini', 'Deden Suhendar', 'Tuti Maryati', 'Firman Hakim', 'Nining Sri Wahyuni',
];

const streets = [
  'Jl. Melati No. 12', 'Jl. Mawar No. 8', 'Jl. Kenanga No. 21', 'Jl. Anggrek No. 5',
  'Jl. Cempaka No. 17', 'Jl. Flamboyan No. 33', 'Jl. Kamboja No. 9', 'Jl. Bougenville No. 14',
];
const cities = ['Bandung', 'Jakarta Selatan', 'Yogyakarta', 'Semarang', 'Surabaya', 'Malang', 'Bogor', 'Depok'];

const extraStaff = [
  { name: 'Dewi Kartika', email: 'dewi.kartika@perpustakaan.local', role: Role.PETUGAS },
  { name: 'Rizky Pratama', email: 'rizky.pratama@perpustakaan.local', role: Role.PETUGAS },
  { name: 'Siti Nurhaliza', email: 'siti.nurhaliza@perpustakaan.local', role: Role.PETUGAS },
  { name: 'Bambang Susilo', email: 'bambang.susilo@perpustakaan.local', role: Role.ADMIN },
];

const auditActions = [
  'BOOK_CREATED', 'BOOK_UPDATED', 'COPY_CREATED', 'AUTHOR_CREATED', 'CATEGORY_CREATED',
  'MEMBER_CREATED', 'MEMBER_UPDATED', 'LOAN_CREATED', 'LOAN_RETURNED', 'RESERVATION_CREATED',
  'RESERVATION_READY', 'FINE_CREATED', 'FINE_PAID', 'NOTIFICATION_READ', 'STAFF_CREATED',
];

async function main() {
  const marker = await prisma.auditLog.findFirst({ where: { action: MARKER } });
  if (marker) {
    console.log('Data dummy sudah pernah di-seed. Lewati.');
    return;
  }

  const passwordHash = await bcrypt.hash(process.env.SEED_MEMBER_PASSWORD ?? 'Anggota12345!', 12);
  const staffPasswordHash = await bcrypt.hash(process.env.SEED_STAFF_PASSWORD ?? 'Petugas12345!', 12);

  const categoryRecords = [];
  for (const item of categories) {
    categoryRecords.push(await prisma.category.upsert({ where: { slug: item.slug }, update: {}, create: item }));
  }
  const categoryBySlug = new Map(categoryRecords.map((item) => [item.slug, item]));

  const authorRecords = [];
  for (const item of authors) {
    const found = await prisma.author.findFirst({ where: { name: item.name } });
    authorRecords.push(found ?? await prisma.author.create({ data: item }));
  }
  const authorByName = new Map(authorRecords.map((item) => [item.name, item]));

  const bookRecords = [];
  for (let index = 0; index < books.length; index += 1) {
    const [title, authorName, categorySlug, publisher, year, pageCount, description] = books[index];
    const isbn = `978623900${pad(index + 1, 4)}`;
    const book = await prisma.book.upsert({
      where: { isbn },
      update: {},
      create: { isbn, title, publisher, publicationYear: year, pageCount, language: 'Indonesia', description },
    });
    const author = authorByName.get(authorName)!;
    const category = categoryBySlug.get(categorySlug)!;
    await prisma.bookAuthor.upsert({
      where: { bookId_authorId: { bookId: book.id, authorId: author.id } },
      update: {},
      create: { bookId: book.id, authorId: author.id },
    });
    await prisma.bookCategory.upsert({
      where: { bookId_categoryId: { bookId: book.id, categoryId: category.id } },
      update: {},
      create: { bookId: book.id, categoryId: category.id },
    });
    bookRecords.push(book);
  }

  const copyRecords = [];
  let barcodeNumber = 1;
  const shelves = ['A-01', 'A-02', 'B-01', 'B-02', 'C-01', 'C-02', 'D-01', 'D-02'];
  for (let index = 0; index < bookRecords.length; index += 1) {
    const book = bookRecords[index];
    const quantity = 1 + (index % 3);
    const barcode = `BK-2026-${pad(barcodeNumber++, 4)}`;
    const copy = await prisma.bookCopy.upsert({
      where: { barcode },
      update: { quantity },
      create: {
        bookId: book.id,
        barcode,
        quantity,
        shelfLocation: `Rak ${pick(shelves)}`,
        acquisitionDate: daysAgo(60),
        acquisitionPrice: 45000 + Math.floor(random() * 40000),
        condition: CopyCondition.GOOD,
        status: CopyStatus.AVAILABLE,
      },
    });
    copyRecords.push(copy);
  }

  const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@perpustakaan.local' } });
  const baseStaff = await prisma.user.findUniqueOrThrow({ where: { email: 'petugas@perpustakaan.local' } });
  const staffRecords = [admin, baseStaff];
  for (const item of extraStaff) {
    const user = await prisma.user.upsert({
      where: { email: item.email },
      update: {},
      create: {
        name: item.name,
        email: item.email,
        role: item.role,
        passwordHash: item.role === Role.ADMIN ? await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD ?? 'Admin12345!', 12) : staffPasswordHash,
      },
    });
    staffRecords.push(user);
  }

  const memberRecords = [];
  for (let index = 0; index < memberNames.length; index += 1) {
    const name = memberNames[index];
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@perpustakaan.local`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { name, email, role: Role.ANGGOTA, passwordHash },
    });
    const status = index % 11 === 0 ? 'INACTIVE' : index % 13 === 0 ? 'SUSPENDED' : 'ACTIVE';
    const member = await prisma.member.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        memberNumber: `AGT-2026-${pad(index + 1)}`,
        phone: `0812-${1000 + index}-${2000 + index * 3}`,
        address: `${pick(streets)}, ${pick(cities)}`,
        joinedAt: daysAgo(30 + index * 4),
        membershipExpiresAt: daysAhead(365 - index * 2),
        status: status as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED',
      },
    });
    memberRecords.push({ member, user });
  }

  const loanItems: { item: Awaited<ReturnType<typeof prisma.loanItem.create>>; daysLate: number }[] = [];
  const usedCopyIds = new Set<number>();
  const activeByCopy = new Map<number, number>();
  for (let index = 0; index < 30; index += 1) {
    const transactionCode = `TRX-2026-${pad(index + 1)}`;
    const existing = await prisma.loanTransaction.findUnique({ where: { transactionCode } });
    if (existing) continue;

    const borrower = memberRecords[index % memberRecords.length];
    const processor = staffRecords[index % staffRecords.length];
    const borrowedAt = daysAgo(index * 3 + 2);
    const status = index % 7 === 0 ? LoanStatus.CANCELLED : index % 5 === 0 ? LoanStatus.COMPLETED : index % 3 === 0 ? LoanStatus.PARTIALLY_RETURNED : LoanStatus.ACTIVE;
    const loan = await prisma.loanTransaction.create({
      data: {
        transactionCode,
        memberId: borrower.member.id,
        processedBy: processor.id,
        borrowedAt,
        status,
        notes: status === LoanStatus.CANCELLED ? 'Dibatalkan oleh anggota.' : null,
      },
    });

    const availableCopies = copyRecords.filter((copy) => !usedCopyIds.has(copy.id));
    const itemCount = 1;
    for (let itemIndex = 0; itemIndex < itemCount && itemIndex < availableCopies.length; itemIndex += 1) {
      const copy = availableCopies[itemIndex];
      usedCopyIds.add(copy.id);
      const dueAt = daysAhead(14 - (index % 20));
      const returned = status === LoanStatus.COMPLETED || (status === LoanStatus.PARTIALLY_RETURNED && itemIndex === 0);
      const daysLate = returned && index % 4 === 0 ? 3 + (index % 9) : 0;
      const item = await prisma.loanItem.create({
        data: {
          loanTransactionId: loan.id,
          bookCopyId: copy.id,
          dueAt,
          returnedAt: returned ? daysAhead(-14 + (index % 20) + daysLate) : null,
          status: returned ? LoanItemStatus.RETURNED : LoanItemStatus.BORROWED,
          conditionAtBorrow: CopyCondition.GOOD,
          conditionAtReturn: returned ? CopyCondition.GOOD : null,
          receivedBy: returned ? processor.id : null,
          renewalCount: index % 6 === 0 ? 1 : 0,
        },
      });
      loanItems.push({ item, daysLate });
      if (!returned) activeByCopy.set(copy.id, (activeByCopy.get(copy.id) ?? 0) + 1);
      await prisma.bookCopy.update({
        where: { id: copy.id },
        data: { status: (activeByCopy.get(copy.id) ?? 0) >= copy.quantity ? CopyStatus.BORROWED : CopyStatus.AVAILABLE },
      });
    }
  }

  const queueByBook = new Map<number, number>();
  for (let index = 0; index < 30; index += 1) {
    const reservationCode = `RSV-2026-${pad(index + 1)}`;
    const existing = await prisma.reservation.findUnique({ where: { reservationCode } });
    if (existing) continue;
    const member = memberRecords[(index + 3) % memberRecords.length];
    const book = bookRecords[(index * 7) % bookRecords.length];
    const queue = (queueByBook.get(book.id) ?? 0) + 1;
    queueByBook.set(book.id, queue);
    const status = index % 6 === 0 ? ReservationStatus.COMPLETED : index % 5 === 0 ? ReservationStatus.CANCELLED : index % 4 === 0 ? ReservationStatus.READY : ReservationStatus.WAITING;
    await prisma.reservation.create({
      data: {
        reservationCode,
        memberId: member.member.id,
        bookId: book.id,
        status,
        queueNumber: queue,
        reservedAt: daysAgo(index + 1),
        readyAt: status === ReservationStatus.READY || status === ReservationStatus.COMPLETED ? daysAgo(Math.max(0, index - 2)) : null,
        expiresAt: status === ReservationStatus.READY ? daysAhead(2) : null,
        completedAt: status === ReservationStatus.COMPLETED ? daysAgo(Math.max(0, index - 4)) : null,
      },
    });
  }

  for (const { item, daysLate } of loanItems) {
    if (daysLate === 0 || random() > 0.55) continue;
    const existing = await prisma.fine.findUnique({ where: { loanItemId_reason: { loanItemId: item.id, reason: FineReason.LATE_RETURN } } });
    if (existing) continue;
    const status = random() > 0.7 ? FineStatus.PAID : random() > 0.85 ? FineStatus.WAIVED : FineStatus.UNPAID;
    const processor = pick(staffRecords);
    const loan = await prisma.loanTransaction.findUniqueOrThrow({ where: { id: item.loanTransactionId } });
    await prisma.fine.create({
      data: {
        loanItemId: item.id,
        memberId: loan.memberId,
        reason: FineReason.LATE_RETURN,
        amount: daysLate * 2000,
        status,
        paidAt: status === FineStatus.PAID ? daysAgo(1) : null,
        processedBy: status === FineStatus.UNPAID ? null : processor.id,
        paymentMethod: status === FineStatus.PAID ? 'CASH' : null,
        notes: status === FineStatus.WAIVED ? 'Dibebaskan oleh petugas.' : null,
      },
    });
  }

  const notificationTemplates = [
    ['Peminjaman disetujui', 'Peminjaman buku Anda telah disetujui petugas.'],
    ['Buku siap diambil', 'Reservasi buku Anda sudah siap diambil di perpustakaan.'],
    ['Jatuh tempo', 'Beberapa buku pinjaman Anda akan segera jatuh tempo.'],
    ['Denda baru', 'Ada denda keterlambatan pada akun Anda.'],
  ];
  for (const { member, user } of memberRecords) {
    for (let index = 0; index < 1; index += 1) {
      const [title, message] = notificationTemplates[(member.id + index) % notificationTemplates.length];
      await prisma.notification.create({
        data: { userId: user.id, title, message, type: index === 0 ? 'LOAN' : 'RESERVATION', createdAt: daysAgo(index + member.id % 20) },
      });
    }
  }

  for (let index = 0; index < 40; index += 1) {
    const actor = staffRecords[index % staffRecords.length];
    const action = auditActions[index % auditActions.length];
    const entityType = action.split('_')[0];
    await prisma.auditLog.create({
      data: {
        userId: actor.id,
        action,
        entityType,
        entityId: index + 1,
        description: `${actor.name} melakukan ${action.toLowerCase()} pada ${entityType.toLowerCase()} #${index + 1}.`,
        ipAddress: `192.168.1.${10 + (index % 40)}`,
        createdAt: daysAgo(index % 45),
      },
    });
  }

  await prisma.auditLog.create({
    data: { userId: admin.id, action: MARKER, entityType: 'SYSTEM', description: 'Data dummy realistis berhasil di-seed.' },
  });

  console.log(`Seed dummy selesai: ${bookRecords.length} buku, ${copyRecords.length} eksemplar, ${memberRecords.length} anggota, 30 transaksi, 30 reservasi, 40 audit log.`);
}

async function seedExtraFines() {
  const marker = await prisma.auditLog.findFirst({ where: { action: 'DUMMY_SEED_FINES_V2' } });
  if (marker) return;

  const returnedItems = await prisma.loanItem.findMany({ where: { status: LoanItemStatus.RETURNED, returnedAt: { not: null } } });
  const admin = await prisma.user.findFirstOrThrow({ where: { role: Role.ADMIN } });
  let created = 0;
  for (const item of returnedItems) {
    const loan = await prisma.loanTransaction.findUniqueOrThrow({ where: { id: item.loanTransactionId } });
    const lateDays = Math.max(0, Math.ceil((item.returnedAt!.getTime() - item.dueAt.getTime()) / 86400000));
    const reasons: { reason: FineReason; amount: number; status: FineStatus }[] = [];
    if (lateDays > 0) reasons.push({ reason: FineReason.LATE_RETURN, amount: lateDays * 2000, status: FineStatus.UNPAID });
    if (item.id % 5 === 0) reasons.push({ reason: FineReason.DAMAGE, amount: 25000, status: FineStatus.PAID });
    if (item.id % 11 === 0) reasons.push({ reason: FineReason.LOST_BOOK, amount: 85000, status: FineStatus.WAIVED });

    for (const entry of reasons) {
      const existing = await prisma.fine.findUnique({ where: { loanItemId_reason: { loanItemId: item.id, reason: entry.reason } } });
      if (existing) continue;
      await prisma.fine.create({
        data: {
          loanItemId: item.id,
          memberId: loan.memberId,
          reason: entry.reason,
          amount: entry.amount,
          status: entry.status,
          paidAt: entry.status === FineStatus.PAID ? daysAgo(2) : null,
          processedBy: entry.status === FineStatus.UNPAID ? null : admin.id,
          paymentMethod: entry.status === FineStatus.PAID ? 'CASH' : null,
          notes: entry.status === FineStatus.WAIVED ? 'Dibebaskan oleh petugas.' : null,
        },
      });
      created += 1;
    }
  }

  await prisma.auditLog.create({
    data: { userId: admin.id, action: 'DUMMY_SEED_FINES_V2', entityType: 'SYSTEM', description: `${created} denda tambahan dibuat.` },
  });
  console.log(`Denda tambahan: ${created} catatan.`);
}

main()
  .then(seedExtraFines)
  .catch((error) => {
    console.error('Seed dummy gagal:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
