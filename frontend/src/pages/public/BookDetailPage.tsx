import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApiData } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage } from '../../lib/api';
import type { Book } from '../../lib/types';
import { Alert, BookCover, Loading } from '../../components/ui';

export function BookDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: book, loading, error } = useApiData<Book>(id ? `/books/${id}` : null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function reserve() {
    if (!book) return;
    setSubmitting(true);
    setMessage('');
    setFailure('');
    try {
      await api('/reservations', { method: 'POST', body: { bookId: book.id } });
      setMessage('Reservasi berhasil dibuat. Pantau statusnya pada halaman reservasi.');
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <main className="public-main"><Loading text="Memuat detail buku..." /></main>;
  if (error) return <main className="public-main"><Alert kind="danger">{error}</Alert><Link to="/katalog">Kembali ke katalog</Link></main>;
  if (!book) return null;

  const copySummary = (book.copies ?? []).reduce<Record<string, number>>((acc, copy) => {
    acc[copy.status] = (acc[copy.status] ?? 0) + (copy.quantity ?? 1);
    return acc;
  }, {});
  const shelves = [...new Set((book.copies ?? []).map((copy) => copy.shelfLocation).filter(Boolean))];

  return (
    <main className="public-main">
      <Link to="/katalog" className="back-link">← Kembali ke katalog</Link>
      <div className="book-detail">
        <BookCover title={book.title} url={book.coverImageUrl} size="large" />
        <div className="book-detail-body">
          <span className="eyebrow">{book.categories?.map((item) => item.category.name).join(' · ') || 'Koleksi perpustakaan'}</span>
          <h1>{book.title}</h1>
          {book.subtitle && <p className="subtitle">{book.subtitle}</p>}
          <p className="authors">{book.authors?.map((item) => item.author.name).join(', ') || 'Penulis belum dicatat'}</p>

          <div className={`availability-banner ${book.availableCopies ? 'available' : 'unavailable'}`}>
            <strong>{book.availableCopies} dari {book.totalCopies} unit tersedia</strong>
            <span>{book.availableCopies ? 'Silakan hubungi petugas untuk meminjam.' : 'Semua unit sedang dipinjam atau tidak tersedia.'}</span>
          </div>

          {message && <Alert kind="success">{message}</Alert>}
          {failure && <Alert kind="danger">{failure}</Alert>}

          {user?.role === 'ANGGOTA' && (
            <button type="button" onClick={reserve} disabled={submitting}>{submitting ? 'Memproses...' : 'Reservasi buku ini'}</button>
          )}
          {!user && (
            <p className="muted"><Link to="/login">Masuk sebagai anggota</Link> untuk membuat reservasi.</p>
          )}

          <dl className="detail-list">
            <div><dt>ISBN</dt><dd>{book.isbn || '—'}</dd></div>
            <div><dt>Penerbit</dt><dd>{book.publisher || '—'}</dd></div>
            <div><dt>Tahun terbit</dt><dd>{book.publicationYear ?? '—'}</dd></div>
            <div><dt>Edisi</dt><dd>{book.edition || '—'}</dd></div>
            <div><dt>Bahasa</dt><dd>{book.language || '—'}</dd></div>
            <div><dt>Jumlah halaman</dt><dd>{book.pageCount ?? '—'}</dd></div>
            <div><dt>Lokasi rak</dt><dd>{shelves.join(', ') || 'Tanyakan petugas'}</dd></div>
          </dl>

          <section className="prose">
            <h2>Deskripsi</h2>
            <p>{book.description || 'Deskripsi belum tersedia untuk buku ini.'}</p>
          </section>

          <section>
            <h2>Ringkasan eksemplar</h2>
            <ul className="pill-list">
              {Object.entries(copySummary).map(([status, count]) => (
                <li key={status}><span className={`badge badge-${status === 'AVAILABLE' ? 'success' : 'neutral'}`}>{status}</span> {count}</li>
              ))}
              {Object.keys(copySummary).length === 0 && <li className="muted">Belum ada eksemplar tercatat.</li>}
            </ul>
            {(book.copies ?? []).length > 0 && (
              <ul className="pill-list">
                {(book.copies ?? []).map((copy) => <li key={copy.id}>{copy.barcode}: {copy.quantity ?? 1} unit</li>)}
              </ul>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
