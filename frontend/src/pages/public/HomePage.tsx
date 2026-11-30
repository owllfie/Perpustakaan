import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApiData } from '../../hooks/useApi';
import { useAuth } from '../../context/AuthContext';
import type { Book } from '../../lib/types';
import { BookCover } from '../../components/ui';

type PublicOverview = {
  library: {
    name: string;
    address: string | null;
    phone: string | null;
    email: string | null;
  } | null;
  stats: {
    titles: number;
    totalCopies: number;
    availableCopies: number;
    activeMembers: number;
  };
  latestBooks: Book[];
  popularCategories: {
    id: number;
    name: string;
    slug: string;
    bookCount: number;
  }[];
};

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const { data: overview } = useApiData<PublicOverview>('/public/overview');

  const libraryName = overview?.library?.name || 'Perpustakaan';
  const latestBooks = overview?.latestBooks ?? [];
  const featuredBooks = latestBooks.slice(0, 3);
  const categories = overview?.popularCategories ?? [];

  function handleSearch(event: React.FormEvent) {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/katalog?q=${encodeURIComponent(term)}` : '/katalog');
  }

  return (
    <main className="landing-page">
      <section className="editorial-hero">
        <div>
          <span className="eyebrow">{libraryName}</span>
          <h1>
            Temukan Pengetahuan dalam <em>Satu Ruang</em> Terbuka.
          </h1>
          <p className="hero-lead">
            Telusuri koleksi buku, periksa ketersediaan eksemplar secara real-time, kelola reservasi, dan pantau peminjaman Anda dengan rapi dan transparan.
          </p>

          <form className="hero-search" onSubmit={handleSearch} role="search">
            <label htmlFor="home-search" className="sr-only">Cari judul, penulis, atau ISBN</label>
            <input
              id="home-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari judul buku, penulis, atau ISBN..."
            />
            <button type="submit">Cari Katalog</button>
          </form>

          <div className="hero-actions">
            <Link to="/katalog" className="button-link">Jelajahi Katalog</Link>
            {user ? (
              <Link to={user.role === 'ANGGOTA' ? '/anggota/dashboard' : '/admin/dashboard'} className="button-link secondary">
                Buka Dashboard
              </Link>
            ) : (
              <Link to="/login" className="button-link secondary">Masuk Anggota / Staf</Link>
            )}
          </div>

          <div className="hero-metrics">
            <div className="hero-metric">
              <strong>{overview ? overview.stats.titles : '—'}</strong>
              <span>Judul koleksi</span>
            </div>
            <div className="hero-metric">
              <strong>{overview ? overview.stats.availableCopies : '—'}</strong>
              <span>Eksemplar tersedia</span>
            </div>
            <div className="hero-metric">
              <strong>{overview ? overview.stats.activeMembers : '—'}</strong>
              <span>Anggota aktif</span>
            </div>
          </div>
        </div>

        <div className="hero-showcase" aria-label="Sorotan koleksi perpustakaan">
          <div className="showcase-card">
            <span className="showcase-tag">Kurasi Perpustakaan</span>
            <h2>Arsip &amp; Literasi Terpadu</h2>
            <p>Akses cepat menuju katalog bibliografi, lokasi rak fisik, serta antrean reservasi anggota.</p>

            <div className="showcase-books">
              {featuredBooks.length > 0 ? (
                featuredBooks.map((book) => (
                  <div className="spine-card" key={book.id}>
                    <strong>{book.title}</strong>
                    <small>{book.authors?.[0]?.author.name ?? 'Koleksi Umum'}</small>
                  </div>
                ))
              ) : (
                <>
                  <div className="spine-card"><strong>Katalog Digital</strong><small>Pencarian cepat</small></div>
                  <div className="spine-card"><strong>Sirkulasi Rak</strong><small>Status eksemplar</small></div>
                  <div className="spine-card"><strong>Reservasi Online</strong><small>Antrean adil</small></div>
                </>
              )}
            </div>
          </div>

          <div className="showcase-note">
            <div>
              <strong>Layanan Peminjaman &amp; Pengembalian</strong>
              <small>
                {overview?.library?.address
                  ? overview.library.address
                  : 'Proses langsung di meja layanan dengan riwayat transaksi otomatis.'}
              </small>
            </div>
            <Link to="/katalog" className="small-button">Lihat Semua →</Link>
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="landing-section">
          <div className="section-heading">
            <div>
              <h2>Kategori Populer</h2>
              <p>Pilih topik bacaan sesuai minat dan kebutuhan studi Anda.</p>
            </div>
            <Link to="/katalog">Semua kategori →</Link>
          </div>
          <div className="category-strip">
            {categories.map((category) => (
              <Link key={category.id} to={`/katalog?categoryId=${category.id}`} className="category-pill">
                <span>{category.name}</span>
                <small className="muted">({category.bookCount})</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {latestBooks.length > 0 && (
        <section className="landing-section">
          <div className="section-heading">
            <div>
              <h2>Koleksi Terbaru</h2>
              <p>Buku yang baru ditambahkan dan siap ditelusuri di katalog.</p>
            </div>
            <Link to="/katalog?sort=newest">Lihat selengkapnya →</Link>
          </div>
          <div className="book-grid">
            {latestBooks.slice(0, 4).map((book) => (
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
        </section>
      )}

      <section className="steps-band">
        <div className="section-heading">
          <div>
            <h2>Cara Menggunakan Layanan</h2>
            <p>Alur sederhana dari pencarian hingga pengembalian koleksi.</p>
          </div>
        </div>
        <div className="steps-grid">
          <article className="step-card">
            <span className="step-number">01</span>
            <h3>Cari &amp; Periksa Stok</h3>
            <p>Gunakan katalog untuk melihat detail bibliografi, lokasi rak, dan jumlah eksemplar yang tersedia.</p>
          </article>
          <article className="step-card">
            <span className="step-number">02</span>
            <h3>Reservasi atau Pinjam</h3>
            <p>Anggota dapat memesan judul yang sedang dipinjam atau langsung memproses peminjaman di meja petugas.</p>
          </article>
          <article className="step-card">
            <span className="step-number">03</span>
            <h3>Pantau Jatuh Tempo</h3>
            <p>Cek peminjaman aktif, riwayat bacaan, notifikasi, dan status denda langsung dari area anggota.</p>
          </article>
        </div>

        {(overview?.library?.address || overview?.library?.phone || overview?.library?.email) && (
          <div className="library-contact-bar">
            {overview.library.address && <span><strong>Alamat:</strong> {overview.library.address}</span>}
            {overview.library.phone && <span><strong>Telepon:</strong> {overview.library.phone}</span>}
            {overview.library.email && <span><strong>Email:</strong> {overview.library.email}</span>}
          </div>
        )}
      </section>
    </main>
  );
}
