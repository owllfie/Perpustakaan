import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BooksPage } from './BooksPages';

const fetchMock = vi.fn();

function respond(data: unknown, message = 'Data berhasil dimuat.') {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ success: true, message, data, meta: null }),
  } as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string) => {
    const target = String(url);
    if (target.includes('/authors')) {
      return respond([
        { id: 1, name: 'Pramoedya Ananta Toer' },
        { id: 2, name: 'Andrea Hirata' },
      ]);
    }
    if (target.includes('/categories')) {
      return respond([
        { id: 1, name: 'Fiksi', slug: 'fiksi' },
        { id: 2, name: 'Sejarah', slug: 'sejarah' },
      ]);
    }
    return respond([]);
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('form tambah buku', () => {
  it('menyediakan pencarian penulis dan kategori tanpa menghapus pilihan', async () => {
    render(<MemoryRouter><BooksPage initialAdd /></MemoryRouter>);

    const authorSearch = await screen.findByLabelText('Cari penulis');
    expect(await screen.findByText('Pramoedya Ananta Toer')).toBeInTheDocument();
    expect(screen.getByText('Andrea Hirata')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Pramoedya Ananta Toer' }));
    await userEvent.type(authorSearch, 'pramo');
    expect(screen.queryByText('Andrea Hirata')).not.toBeInTheDocument();
    expect(screen.getByText('Pramoedya Ananta Toer')).toBeInTheDocument();

    const categorySearch = screen.getByLabelText('Cari kategori');
    await userEvent.type(categorySearch, 'fiksi');
    expect(screen.queryByText('Sejarah')).not.toBeInTheDocument();
    expect(screen.getByText('Fiksi')).toBeInTheDocument();

    await userEvent.clear(authorSearch);
    expect(screen.getByRole('checkbox', { name: 'Pramoedya Ananta Toer' })).toBeChecked();
  });
});
