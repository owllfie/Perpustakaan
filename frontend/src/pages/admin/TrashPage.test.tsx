import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TrashPage } from './TrashPage';

const fetchMock = vi.fn();
const trashed = {
  id: 1,
  title: 'Buku yang dihapus',
  isbn: '9781234567890',
  deletedAt: '2026-11-23T00:00:00.000Z',
  _count: { copies: 2 },
};

let trash: typeof trashed[];

function respond(data: unknown, message = 'Data berhasil dimuat.') {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ success: true, message, data, meta: null }),
  } as Response;
}

beforeEach(() => {
  trash = [trashed];
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    if (options?.method === 'POST' && String(url).includes('/books/trash/1/restore')) {
      trash = [];
      return respond({ id: 1 }, 'Buku berhasil dipulihkan.');
    }
    return respond(trash);
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('halaman tempat sampah', () => {
  it('menampilkan buku terhapus dan memulihkannya', async () => {
    render(<MemoryRouter><TrashPage /></MemoryRouter>);
    expect(await screen.findByText('Buku yang dihapus')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Pulihkan' }));
    await waitFor(() => expect(screen.getByText('Buku berhasil dipulihkan.')).toBeInTheDocument());
    expect(await screen.findByText('Tempat sampah kosong')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/books/trash/1/restore',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });
});
