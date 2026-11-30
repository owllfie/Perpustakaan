import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CatalogPage } from './CatalogPage';

function response(data: unknown, meta: unknown = null) {
  return new Response(JSON.stringify({ success: true, message: 'ok', data, meta }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

describe('CatalogPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('menampilkan empty state ketika katalog kosong', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/categories') || url.includes('/authors')) return response([]);
      return response([], { page: 1, pageSize: 12, totalItems: 0, totalPages: 0 });
    }));

    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByText('Buku tidak ditemukan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset filter' })).toBeInTheDocument();
  });

  it('menampilkan daftar buku beserta ketersediaan', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/categories') || url.includes('/authors')) return response([]);
      return response([
        { id: 1, title: 'Buku Uji', publisher: 'Penerbit Uji', publicationYear: 2025, authors: [{ author: { id: 1, name: 'Penulis Uji' } }], categories: [], availableCopies: 2, totalCopies: 3 },
      ], { page: 1, pageSize: 12, totalItems: 1, totalPages: 1 });
    }));

    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByText('Buku Uji')).toBeInTheDocument();
    expect(screen.getByText('2 dari 3 tersedia')).toBeInTheDocument();
    expect(screen.getByText('Penulis Uji')).toBeInTheDocument();
  });

  it('menampilkan pesan error ketika permintaan gagal', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/categories') || url.includes('/authors')) return response([]);
      return new Response(JSON.stringify({ success: false, message: 'Server bermasalah.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    }));

    render(<MemoryRouter><CatalogPage /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Server bermasalah.');
  });
});
