const dateFormatter = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export function formatDate(value?: string | Date | null): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter.format(date);
}

export function formatDateTime(value?: string | Date | null): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return dateTimeFormatter.format(date);
}

export function money(value?: number | string | null): string {
  const numeric = typeof value === 'string' ? Number(value) : value ?? 0;
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(numeric || 0);
}

export function inputDate(value?: string | Date | null): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export function inputDateTime(value?: string | Date | null): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 16);
}

const labels: Record<string, string> = {
  ACTIVE: 'Aktif',
  INACTIVE: 'Tidak aktif',
  SUSPENDED: 'Ditangguhkan',
  BORROWED: 'Dipinjam',
  RETURNED: 'Dikembalikan',
  LOST: 'Hilang',
  COMPLETED: 'Selesai',
  PARTIALLY_RETURNED: 'Sebagian kembali',
  CANCELLED: 'Dibatalkan',
  WAITING: 'Menunggu',
  READY: 'Siap diambil',
  EXPIRED: 'Kedaluwarsa',
  UNPAID: 'Belum dibayar',
  PAID: 'Lunas',
  WAIVED: 'Dibebaskan',
  AVAILABLE: 'Tersedia',
  DAMAGED: 'Rusak',
  MAINTENANCE: 'Perawatan',
  RETIRED: 'Dinonaktifkan',
  GOOD: 'Baik',
  MINOR_DAMAGE: 'Rusak ringan',
  MAJOR_DAMAGE: 'Rusak berat',
  LATE_RETURN: 'Terlambat',
  LOST_BOOK: 'Buku hilang',
  DAMAGE: 'Kerusakan',
  OTHER: 'Lainnya',
  ADMIN: 'Admin',
  PETUGAS: 'Petugas',
  ANGGOTA: 'Anggota',
  LOAN: 'Peminjaman',
  RETURN: 'Pengembalian',
  RESERVATION: 'Reservasi',
  FINE: 'Denda',
  SYSTEM: 'Sistem',
};

export function label(value?: string | null): string {
  if (!value) return '—';
  return labels[value] ?? value;
}

export function tone(value?: string | null): string {
  switch (value) {
    case 'ACTIVE':
    case 'AVAILABLE':
    case 'PAID':
    case 'GOOD':
    case 'COMPLETED':
      return 'success';
    case 'WAITING':
    case 'UNPAID':
    case 'BORROWED':
    case 'MINOR_DAMAGE':
      return 'warning';
    case 'SUSPENDED':
    case 'LOST':
    case 'DAMAGED':
    case 'MAJOR_DAMAGE':
    case 'EXPIRED':
    case 'CANCELLED':
      return 'danger';
    case 'READY':
    case 'PARTIALLY_RETURNED':
      return 'info';
    default:
      return 'neutral';
  }
}

export function daysLate(dueAt?: string | null): number {
  if (!dueAt) return 0;
  return Math.max(0, Math.ceil((Date.now() - new Date(dueAt).getTime()) / 86_400_000));
}
