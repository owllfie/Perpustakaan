import { Link } from 'react-router-dom';

export function HomePage() {
  return (
    <main className="public-main landing-page">
      <section className="landing-hero">
        <div>
          <span className="eyebrow">Sistem Informasi Perpustakaan</span>
          <h1>Temukan Pengetahuan<br />Dalam <span className="gradient-text">Satu Platform</span></h1>
          <p>Kelola koleksi, temukan buku favorit, dan nikmati layanan perpustakaan yang lebih mudah, cepat, dan transparan.</p>
          <Link to="/login" className="button-link hero-login">Login</Link>
        </div>
        <div className="landing-visual" aria-label="Ilustrasi perpustakaan">
          <div className="visual-glow" />
          <div className="visual-card visual-card-back" />
          <div className="visual-card visual-card-front"><span className="visual-icon">▣</span><strong>Koleksi Buku</strong><small>Jelajahi dunia pengetahuan</small><div className="visual-lines"><i /><i /><i /></div></div>
          <div className="visual-book book-one">P</div><div className="visual-book book-two">B</div><div className="visual-book book-three">K</div>
        </div>
      </section>
    </main>
  );
}
