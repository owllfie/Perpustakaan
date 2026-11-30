import { describe, expect, it, vi } from 'vitest';
import { daysLate, formatDate, label, money, tone } from './format';

describe('format helpers', () => {
  it('memformat tanggal dalam bahasa Indonesia', () => {
    expect(formatDate('2026-03-05T00:00:00.000Z')).toMatch(/2026/);
    expect(formatDate('2026-03-05T00:00:00.000Z')).toMatch(/Maret/);
  });

  it('menampilkan nilai kosong dengan aman', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('bukan-tanggal')).toBe('—');
  });

  it('memformat rupiah tanpa desimal', () => {
    expect(money(1000)).toContain('1.000');
    expect(money(null)).toContain('0');
  });

  it('menerjemahkan status teknis ke label Indonesia', () => {
    expect(label('AVAILABLE')).toBe('Tersedia');
    expect(label('PARTIALLY_RETURNED')).toBe('Sebagian kembali');
    expect(label('STATUS_BARU')).toBe('STATUS_BARU');
  });

  it('menentukan tone badge berdasarkan status', () => {
    expect(tone('AVAILABLE')).toBe('success');
    expect(tone('UNPAID')).toBe('warning');
    expect(tone('DAMAGED')).toBe('danger');
    expect(tone('READY')).toBe('info');
  });

  it('menghitung hari keterlambatan tanpa nilai negatif', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-03-10T12:00:00.000Z'));
      const threeDaysAgo = new Date(Date.now() - 3 * 86_400_000).toISOString();
      const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
      expect(daysLate(threeDaysAgo)).toBe(3);
      expect(daysLate(tomorrow)).toBe(0);
      expect(daysLate(null)).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
