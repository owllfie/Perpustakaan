import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApiData } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { Book } from '../../lib/types';
import { Alert, ConfirmDialog, EmptyState, Loading, PageHeader } from '../../components/ui';

type TrashedBook = Book & { deletedAt: string; _count?: { copies: number } };

export function TrashPage() {
  const { data, loading, error, reload } = useApiData<TrashedBook[]>('/books/trash');
  const [restoring, setRestoring] = useState<number | null>(null);
  const [removing, setRemoving] = useState<TrashedBook | null>(null);
  const [permanentlyDeleting, setPermanentlyDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');

  async function restore(book: TrashedBook) {
    setRestoring(book.id); setNotice(''); setFailure('');
    try {
      const response = await api(`/books/trash/${book.id}/restore`, { method: 'POST' });
      setNotice(response.message);
      reload();
    } catch (err) { setFailure(errorMessage(err)); } finally { setRestoring(null); }
  }

  async function removePermanent() {
    if (!removing) return;
    setPermanentlyDeleting(true); setNotice(''); setFailure('');
    try {
      const response = await api(`/books/trash/${removing.id}`, { method: 'DELETE' });
      setNotice(response.message);
      setRemoving(null);
      reload();
    } catch (err) { setFailure(errorMessage(err)); } finally { setPermanentlyDeleting(false); }
  }

  return (
    <>
      <PageHeader title="Tempat sampah" description="Buku yang dihapus disimpan sementara di sini. Pulihkan atau hapus permanen setelah memastikan tidak ada riwayat transaksi." actions={<Link className="button-link" to="/admin/buku">Kembali ke buku</Link>} />
      {notice && <Alert kind="success">{notice}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {!loading && (data ?? []).length === 0 && <EmptyState title="Tempat sampah kosong" description="Buku yang dihapus akan muncul di sini sampai dipulihkan atau dihapus permanen." />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Judul</th><th>ISBN</th><th>Eksemplar</th><th>Dihapus pada</th><th>Aksi</th></tr></thead>
            <tbody>
              {data.map((book) => (
                <tr key={book.id}>
                  <td><strong>{book.title}</strong></td>
                  <td>{book.isbn || '—'}</td>
                  <td>{book._count?.copies ?? 0}</td>
                  <td>{formatDate(book.deletedAt)}</td>
                  <td className="actions">
                    <button type="button" className="secondary small-button" disabled={restoring === book.id} onClick={() => restore(book)}>{restoring === book.id ? 'Memulihkan...' : 'Pulihkan'}</button>
                    <button type="button" className="small-button" onClick={() => { setNotice(''); setFailure(''); setRemoving(book); }}>Hapus permanen</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={removing !== null}
        title="Hapus permanen"
        message={removing ? <>Buku <strong>{removing.title}</strong> akan dihapus permanen dari tempat sampah. Tindakan ini tidak dapat dibatalkan.</> : ''}
        confirmLabel="Hapus permanen"
        busy={permanentlyDeleting}
        onConfirm={removePermanent}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
