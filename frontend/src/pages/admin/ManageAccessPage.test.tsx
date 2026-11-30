import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../../context/AuthContext';
import { ManageAccessPage } from './ManageAccessPage';

const fetchMock = vi.fn();
let savedBody: unknown = null;

const accessData = {
  permissions: [
    { key: 'books.manage', label: 'Kelola buku', description: 'Mengubah koleksi.', group: 'Koleksi', roles: ['ADMIN', 'PETUGAS'] },
    { key: 'access.manage', label: 'Kelola akses', description: 'Mengubah izin.', group: 'Sistem', roles: ['ADMIN'] },
  ],
  roles: ['ADMIN', 'PETUGAS', 'ANGGOTA'],
  matrix: {
    ADMIN: { 'books.manage': true, 'access.manage': true },
    PETUGAS: { 'books.manage': true, 'access.manage': false },
    ANGGOTA: { 'books.manage': false, 'access.manage': false },
  },
  protected: [{ role: 'ADMIN', key: 'access.manage' }],
};

function respond(data: unknown, message = 'Data berhasil dimuat.') {
  return {
    ok: true,
    status: 200,
    text: async () => JSON.stringify({ success: true, message, data, meta: null }),
  } as Response;
}

beforeEach(() => {
  savedBody = null;
  fetchMock.mockReset();
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const target = String(url);
    if (target.includes('/auth/me')) {
      return respond({ id: 1, name: 'Admin', email: 'admin@perpustakaan.local', role: 'ADMIN', permissions: ['access.manage'] });
    }
    if (target.includes('/access') && options?.method === 'PUT') {
      savedBody = JSON.parse(String(options.body));
      return respond({ changed: ['PETUGAS:books.manage=false'] }, 'Hak akses berhasil diperbarui.');
    }
    if (target.includes('/access')) return respond(accessData);
    return respond([]);
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('halaman kelola akses', () => {
  it('menyimpan perubahan izin yang dipilih', async () => {
    render(<MemoryRouter><AuthProvider><ManageAccessPage /></AuthProvider></MemoryRouter>);

    expect(await screen.findByText('Kelola Akses')).toBeInTheDocument();
    expect(screen.getByLabelText('Admin - Kelola akses')).toBeDisabled();

    await userEvent.click(screen.getByLabelText('Petugas - Kelola buku'));
    const save = screen.getByRole('button', { name: 'Simpan perubahan (1)' });
    expect(save).toBeEnabled();
    await userEvent.click(save);

    await waitFor(() => expect(savedBody).toEqual({
      updates: [{ role: 'PETUGAS', permission: 'books.manage', allowed: false }],
    }));
    expect(await screen.findByText('Hak akses berhasil diperbarui.')).toBeInTheDocument();
  });
});
