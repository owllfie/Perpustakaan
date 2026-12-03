import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoanCreatePage, LoansPage, ReturnsPage } from './LoansPages';

const fetchMock = vi.fn();

const loan = {
  id: 1,
  transactionCode: 'TRX-001',
  status: 'ACTIVE',
  borrowedAt: '2026-11-20T00:00:00.000Z',
  member: { memberNumber: 'ANGG-001', user: { name: 'Siti Aminah' } },
  items: [{
    id: 11,
    status: 'BORROWED',
    dueAt: '2026-12-04T00:00:00.000Z',
    renewalCount: 0,
    copy: { barcode: 'BK-0001', book: { title: 'Laskar Pelangi' } },
  }],
};

function respond(data: unknown[]) {
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    text: async () => JSON.stringify({
      success: true,
      message: '',
      data,
      meta: { page: 1, pageSize: 10, totalItems: data.length, totalPages: 1 },
    }),
  } as Response);
}

beforeEach(() => {
  fetchMock.mockReset();
  respond([loan]);
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('dropdown isi tabel peminjaman dan pengembalian', () => {
  it('dropdown peminjaman berisi data tabel dan detail muncul setelah dipilih', async () => {
    render(<MemoryRouter><LoansPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByLabelText('Transaksi peminjaman')).toBeInTheDocument());
    expect(screen.queryByLabelText('Jenis transaksi')).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: '-- Pilih transaksi --' })).toBeDisabled();
    expect(screen.getByRole('option', { name: /TRX-001/ })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Navigasi halaman' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Perpanjang' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Transaksi peminjaman'), '1');
    expect(screen.getByRole('heading', { level: 2, name: /TRX-001/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Perpanjang' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/loans?pageSize=10',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('dropdown pengembalian berisi transaksi returnable dan form muncul setelah dipilih', async () => {
    render(<MemoryRouter><ReturnsPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByLabelText('Transaksi pengembalian')).toBeInTheDocument());
    expect(screen.getByRole('option', { name: /TRX-001/ })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Navigasi halaman' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Catat pengembalian' })).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Transaksi pengembalian'), '1');
    expect(screen.getByRole('heading', { level: 2, name: /TRX-001/ })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Pilih BK-0001' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Catat pengembalian' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/loans?statuses=ACTIVE%2CPARTIALLY_RETURNED&pageSize=10',
      expect.objectContaining({ credentials: 'include' }),
    );
  });

  it('kata kunci dari peminjaman otomatis memilih transaksi pengembalian', async () => {
    render(<MemoryRouter initialEntries={['/admin/pengembalian?q=TRX-001']}><ReturnsPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Catat pengembalian' })).toBeInTheDocument());
    expect(screen.getByLabelText('Transaksi pengembalian')).toHaveValue('1');
  });
});

describe('form buat peminjaman', () => {
  it('menampilkan anggota di kiri, eksemplar di kanan, dan ringkasan konfirmasi di bawah', async () => {
    fetchMock.mockImplementation((url: string) => {
      const target = String(url);
      if (target.includes('/members')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            success: true,
            message: '',
            data: [{ id: 5, memberNumber: 'AGT-0005', status: 'ACTIVE', user: { name: 'Siti Aminah', email: 'siti@example.com' } }],
            meta: null,
          }),
        } as Response);
      }
      if (target.includes('/books/copies')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({
            success: true,
            message: '',
            data: [{ id: 9, barcode: 'BK-0009', quantity: 2, availableQty: 2, condition: 'GOOD', shelfLocation: 'Rak A', book: { id: 3, title: 'Laskar Pelangi' } }],
            meta: null,
          }),
        } as Response);
      }
      return respond([loan]);
    });

    const { container } = render(<MemoryRouter><LoanCreatePage /></MemoryRouter>);
    expect(await screen.findByRole('heading', { name: '1. Pilih anggota' })).toBeInTheDocument();
    const grid = container.querySelector('.loan-create-grid');
    expect(grid?.children[0]).toHaveTextContent('1. Pilih anggota');
    expect(grid?.children[1]).toHaveTextContent('2. Pilih eksemplar tersedia');

    await userEvent.click(screen.getByRole('button', { name: 'Pilih' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tambah unit BK-0009' }));

    expect(screen.getByText('Siti Aminah (AGT-0005)')).toBeInTheDocument();
    expect(screen.getAllByText('BK-0009').length).toBeGreaterThan(1);
    expect(screen.getByRole('button', { name: 'Buat peminjaman' })).toBeEnabled();
  });
});
