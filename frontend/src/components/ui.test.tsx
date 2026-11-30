import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Badge, EmptyState, Pagination } from './ui';

describe('komponen UI', () => {
  it('menampilkan badge status dengan label Indonesia', () => {
    render(<Badge value="BORROWED" />);
    expect(screen.getByText('Dipinjam')).toBeInTheDocument();
  });

  it('menampilkan empty state dengan aksi', () => {
    render(<EmptyState title="Tidak ada data" description="Silakan tambahkan data." action={<button type="button">Tambah</button>} />);
    expect(screen.getByText('Tidak ada data')).toBeInTheDocument();
    expect(screen.getByText('Silakan tambahkan data.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah' })).toBeInTheDocument();
  });

  it('memanggil onPage ketika tombol pagination diklik', async () => {
    const onPage = vi.fn();
    render(<Pagination meta={{ page: 2, pageSize: 10, totalItems: 30, totalPages: 3 }} onPage={onPage} />);
    expect(screen.getByText(/Halaman 2 dari 3/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    expect(onPage).toHaveBeenCalledWith(3);
    await userEvent.click(screen.getByRole('button', { name: 'Sebelumnya' }));
    expect(onPage).toHaveBeenCalledWith(1);
  });

  it('tidak menampilkan pagination bila hanya satu halaman', () => {
    const { container } = render(<Pagination meta={{ page: 1, pageSize: 10, totalItems: 5, totalPages: 1 }} onPage={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
});
