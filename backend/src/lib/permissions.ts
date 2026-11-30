import { Role } from '@prisma/client';

export type PermissionDefinition = {
  key: string;
  label: string;
  description: string;
  group: string;
  roles: Role[];
};

export const PERMISSIONS: PermissionDefinition[] = [
  { key: 'dashboard.view', label: 'Lihat dashboard', description: 'Membuka dashboard sesuai peran.', group: 'Umum', roles: [Role.ADMIN, Role.PETUGAS, Role.ANGGOTA] },
  { key: 'catalog.view', label: 'Lihat katalog', description: 'Melihat katalog dan detail ketersediaan buku.', group: 'Umum', roles: [Role.ADMIN, Role.PETUGAS, Role.ANGGOTA] },
  { key: 'profile.manage', label: 'Kelola profil sendiri', description: 'Melihat dan memperbarui profil akun sendiri.', group: 'Umum', roles: [Role.ADMIN, Role.PETUGAS, Role.ANGGOTA] },
  { key: 'books.manage', label: 'Kelola buku', description: 'Menambah, mengubah, dan menghapus buku, eksemplar, penulis, serta kategori.', group: 'Koleksi', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'trash.manage', label: 'Kelola tempat sampah', description: 'Memulihkan atau menghapus permanen buku yang berada di tempat sampah.', group: 'Koleksi', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'members.manage', label: 'Kelola anggota', description: 'Melihat, menambah, mengubah, dan menonaktifkan anggota.', group: 'Operasional', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'loans.manage', label: 'Proses peminjaman', description: 'Membuat dan memperpanjang transaksi peminjaman.', group: 'Operasional', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'returns.manage', label: 'Proses pengembalian', description: 'Mencatat pengembalian eksemplar.', group: 'Operasional', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'reservations.manage', label: 'Kelola reservasi', description: 'Mengubah status antrean reservasi.', group: 'Operasional', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'fines.manage', label: 'Kelola denda', description: 'Mencatat pembayaran denda.', group: 'Operasional', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'fines.waive', label: 'Membebaskan denda', description: 'Mengubah denda menjadi dibebaskan.', group: 'Operasional', roles: [Role.ADMIN] },
  { key: 'reports.view', label: 'Lihat laporan', description: 'Melihat, mengekspor, dan mencetak laporan.', group: 'Laporan & Sistem', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'settings.view', label: 'Lihat pengaturan', description: 'Melihat kebijakan dan pengaturan perpustakaan.', group: 'Laporan & Sistem', roles: [Role.ADMIN, Role.PETUGAS] },
  { key: 'settings.manage', label: 'Ubah pengaturan', description: 'Mengubah kebijakan dan pengaturan perpustakaan.', group: 'Laporan & Sistem', roles: [Role.ADMIN] },
  { key: 'staff.manage', label: 'Kelola akun staf', description: 'Membuat dan mengubah akun admin serta petugas.', group: 'Laporan & Sistem', roles: [Role.ADMIN] },
  { key: 'audit.view', label: 'Lihat audit log', description: 'Melihat riwayat aktivitas pengguna.', group: 'Laporan & Sistem', roles: [Role.ADMIN] },
  { key: 'access.manage', label: 'Kelola akses', description: 'Mengubah matriks izin untuk setiap peran.', group: 'Laporan & Sistem', roles: [Role.ADMIN] },
  { key: 'member.loans', label: 'Lihat peminjaman sendiri', description: 'Melihat peminjaman aktif dan riwayat sendiri.', group: 'Area Anggota', roles: [Role.ANGGOTA] },
  { key: 'member.reservations', label: 'Kelola reservasi sendiri', description: 'Membuat dan membatalkan reservasi sendiri.', group: 'Area Anggota', roles: [Role.ANGGOTA] },
  { key: 'member.fines', label: 'Lihat denda sendiri', description: 'Melihat denda dan status pembayaran sendiri.', group: 'Area Anggota', roles: [Role.ANGGOTA] },
];

export const PERMISSION_KEYS = PERMISSIONS.map((permission) => permission.key);

export const PROTECTED_PERMISSIONS = [
  { role: Role.ADMIN, key: 'dashboard.view' },
  { role: Role.ADMIN, key: 'access.manage' },
  { role: Role.PETUGAS, key: 'dashboard.view' },
  { role: Role.ANGGOTA, key: 'dashboard.view' },
] as const;

export function isPermissionKey(value: string): boolean {
  return PERMISSION_KEYS.includes(value);
}

export function defaultRolesFor(key: string): Role[] {
  return PERMISSIONS.find((permission) => permission.key === key)?.roles ?? [];
}
