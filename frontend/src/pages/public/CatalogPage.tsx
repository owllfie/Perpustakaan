import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApiData, useDebouncedValue } from '../../hooks/useApi';
import { qs } from '../../lib/api';
import type { Author, Book, Category } from '../../lib/types';
import { BookCover, EmptyState, Loading, Pagination, Alert } from '../../components/ui';

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);
  const debouncedSearch = useDebouncedValue(search, 200);
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (debouncedSearch !== q) update({ q: debouncedSearch });
  }, [debouncedSearch]);
  const filters = {
    q: params.get('q') ?? '',
    categoryId: params.get('categoryId') ?? '',
    authorId: params.get('authorId') ?? '',
    availability: params.get('availability') ?? '',
    year: params.get('year') ?? '',
    sort: params.get('sort') ?? 'title',
    page: Number(params.get('page') ?? 1),
  };
  const path = `/books${qs({ ...filters, pageSize: 12 })}`;
  const { data: books, meta, loading, error } = useApiData<Book[]>(path);
  const { data: categories } = useApiData<Category[]>('/categories');
  const { data: authors } = useApiData<Author[]>('/authors');

  function update(next: Record<string, string | number>) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === '' || value === undefined) merged.delete(key);
      else merged.set(key, String(value));
    }
    if (!('page' in next)) merged.delete('page');
    setParams(merged);
  }

  return (
    <main className="public-main">
      <div className="page-header">
        <div>
          <h1>Katalog buku</h1>
          <p>Telusuri koleksi berdasarkan judul, penulis, kategori, tahun terbit, dan ketersediaan.</p>
        </div>
      </div>

      <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); update({ q: search }); }}>
        <div className="field grow">
          <label htmlFor="catalog-search">Pencarian</label>
          <input id="catalog-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Judul, ISBN, penulis, penerbit..." />
        </div>
        <div className="field">
          <label htmlFor="catalog-category">Kategori</label>
          <select id="catalog-category" value={filters.categoryId} onChange={(event) => update({ categoryId: event.target.value })}>
            <option value="">Semua kategori</option>
            {categories?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="catalog-author">Penulis</label>
          <select id="catalog-author" value={filters.authorId} onChange={(event) => update({ authorId: event.target.value })}>
            <option value="">Semua penulis</option>
            {authors?.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="catalog-availability">Ketersediaan</label>
          <select id="catalog-availability" value={filters.availability} onChange={(event) => update({ availability: event.target.value })}>
            <option value="">Semua</option>
            <option value="available">Tersedia</option>
            <option value="unavailable">Tidak tersedia</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="catalog-year">Tahun</label>
          <input id="catalog-year" type="number" min="0" max="3000" value={filters.year} onChange={(event) => update({ year: event.target.value })} placeholder="Semua" />
        </div>
        <div className="field">
          <label htmlFor="catalog-sort">Urutkan</label>
          <select id="catalog-sort" value={filters.sort} onChange={(event) => update({ sort: event.target.value })}>
            <option value="title">Judul A-Z</option>
            <option value="newest">Terbaru</option>
          </select>
        </div>
        <button type="submit">Terapkan</button>
      </form>

      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading text="Memuat katalog..." />}
      {!loading && !error && books?.length === 0 && (
        <EmptyState title="Buku tidak ditemukan" description="Coba ubah kata kunci atau filter pencarian Anda." action={<button type="button" className="secondary" onClick={() => { setSearch(''); setParams(new URLSearchParams()); }}>Reset filter</button>} />
      )}
      {books && books.length > 0 && (
        <div className="book-grid">
          {books.map((book) => (
            <Link className="book-card" key={book.id} to={`/buku/${book.id}`}>
              <BookCover title={book.title} url={book.coverImageUrl} />
              <div>
                <strong>{book.title}</strong>
                <small>{book.authors?.map((item) => item.author.name).join(', ') || 'Penulis belum dicatat'}</small>
                <small>{book.categories?.map((item) => item.category.name).join(' · ') || 'Tanpa kategori'}</small>
                <span className={book.availableCopies ? 'availability available' : 'availability unavailable'}>
                  {book.availableCopies} dari {book.totalCopies} tersedia
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
      <Pagination meta={meta} onPage={(page) => update({ page })} />
    </main>
  );
}
