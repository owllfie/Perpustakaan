import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../lib/api';
import { Loading } from './ui';

type NavItem = { to: string; label: string; end?: boolean; permission?: string };

const staffNav: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', end: true, permission: 'dashboard.view' },
  { to: '/admin/buku', label: 'Buku & Koleksi', permission: 'books.manage' },
  { to: '/admin/eksemplar', label: 'Eksemplar', permission: 'books.manage' },
  { to: '/admin/penulis', label: 'Penulis', permission: 'books.manage' },
  { to: '/admin/kategori', label: 'Kategori', permission: 'books.manage' },
  { to: '/admin/anggota', label: 'Anggota', permission: 'members.manage' },
  { to: '/admin/peminjaman', label: 'Peminjaman', permission: 'loans.manage' },
  { to: '/admin/pengembalian', label: 'Pengembalian', permission: 'returns.manage' },
  { to: '/admin/reservasi', label: 'Reservasi', permission: 'reservations.manage' },
  { to: '/admin/denda', label: 'Denda', permission: 'fines.manage' },
  { to: '/admin/laporan', label: 'Laporan', permission: 'reports.view' },
  { to: '/admin/pengaturan', label: 'Pengaturan', permission: 'settings.view' },
  { to: '/admin/pengguna', label: 'Pengguna Staf', permission: 'staff.manage' },
  { to: '/admin/audit-log', label: 'Audit Log', permission: 'audit.view' },
  { to: '/admin/manage-access', label: 'Kelola Akses', permission: 'access.manage' },
  { to: '/admin/tempat-sampah', label: 'Tempat Sampah', permission: 'trash.manage' },
];

const memberNav: NavItem[] = [
  { to: '/anggota/dashboard', label: 'Dashboard', end: true, permission: 'dashboard.view' },
  { to: '/anggota/profil', label: 'Profil Saya', permission: 'profile.manage' },
  { to: '/anggota/peminjaman', label: 'Peminjaman Aktif', permission: 'member.loans' },
  { to: '/anggota/riwayat', label: 'Riwayat', permission: 'member.loans' },
  { to: '/anggota/reservasi', label: 'Reservasi', permission: 'member.reservations' },
  { to: '/anggota/denda', label: 'Denda', permission: 'member.fines' },
];

const navIcons: Record<string, string> = {
  Dashboard: '🏠',
  'Buku & Koleksi': '📚',
  'Tempat Sampah': '🗑️',
  Eksemplar: '📦',
  Penulis: '✍️',
  Kategori: '🏷️',
  Anggota: '👥',
  Peminjaman: '📖',
  Pengembalian: '📥',
  Reservasi: '🕓',
  Denda: '💰',
  Laporan: '📊',
  Pengaturan: '⚙️',
  'Profil Saya': '👤',
  'Peminjaman Aktif': '📖',
  Riwayat: '🕓',
  'Pengguna Staf': '👤',
  'Audit Log': '🕓',
  'Kelola Akses': '🔐',
};

const roleLabels: Record<Role, string> = { ADMIN: 'Admin', PETUGAS: 'Petugas', ANGGOTA: 'Anggota' };

export function RequireAuth({ roles, permission, children }: { roles?: Role[]; permission?: string; children: ReactNode }) {
  const { user, loading, can } = useAuth();
  const location = useLocation();
  if (loading) return <div className="app-loading"><Loading text="Memeriksa sesi..." /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  const denied = (roles && !roles.includes(user.role)) || (permission && !can(permission));
  if (denied) {
    return (
      <div className="app-loading">
        <div className="denied">
          <h1>Akses ditolak</h1>
          <p>Akun Anda tidak memiliki izin untuk membuka halaman ini.</p>
          <Link to={user.role === 'ANGGOTA' ? '/anggota/dashboard' : '/admin/dashboard'}>Kembali ke dashboard</Link>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

export function RedirectToDashboard() {
  const { user, loading } = useAuth();
  if (loading) return <div className="app-loading"><Loading text="Memeriksa sesi..." /></div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'ANGGOTA' ? '/anggota/dashboard' : '/admin/dashboard'} replace />;
}

export function PublicLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  return (
    <div className="public-shell">
      <header className="public-nav">
        <Link to="/" className="brand">
          <span className="brand-mark">P</span>
          <span>
            <strong>Perpustakaan</strong>
            <small>Sistem Informasi Perpustakaan</small>
          </span>
        </Link>
        <nav>
          {user ? (
            <Link to={user.role === 'ANGGOTA' ? '/anggota/dashboard' : '/admin/dashboard'} className="button-link">Dashboard</Link>
          ) : (
            <Link to="/login" className="button-link">Masuk</Link>
          )}
        </nav>
      </header>
      <Outlet />
      {pathname !== '/' && (
        <footer className="public-footer">
          <p>Perpustakaan Daerah — melayani dengan data yang akurat dan transparan.</p>
          <p>Butuh bantuan? Hubungi petugas perpustakaan pada jam layanan.</p>
        </footer>
      )}
    </div>
  );
}

export function AppLayout({ scope }: { scope: 'member' | 'staff' }) {
  const { user, logout, can } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [now, setNow] = useState(() => new Date());
  const nav = (scope === 'staff' ? staffNav : memberNav).filter((item) => !item.permission || can(item.permission));

  const activeLabel = pathname === '/admin/peminjaman/buat'
    ? 'Buat Peminjaman'
    : nav.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))?.label ?? 'Dashboard';
  const initials = (user?.name ?? 'P').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase();
  const firstName = user?.name.split(' ')[0] ?? '';
  const timeLabel = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateLabel = now.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  const dashboardPath = user?.role === 'ANGGOTA' ? '/anggota/dashboard' : '/admin/dashboard';

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  function searchCatalog(event: React.FormEvent) {
    event.preventDefault();
    const term = search.trim();
    if (!term) return;
    navigate(`/katalog?q=${encodeURIComponent(term)}`);
    setSearch('');
  }

  function closeSidebar() {
    setOpen(false);
    setAccountOpen(false);
  }

  return (
    <div className={`app-shell ${open ? 'sidebar-open' : ''}`}>
      {open && <div className="sidebar-overlay" onClick={closeSidebar} aria-hidden="true" />}
      <aside className="sidebar">
        <div className="sidebar-head">
          <Link to={dashboardPath} className="brand sidebar-brand" onClick={closeSidebar}>
            <span className="brand-mark">P</span>
            <span><strong>Perpustakaan</strong><small>{scope === 'staff' ? 'Ruang kerja staf' : 'Area anggota'}</small></span>
          </Link>
          <button type="button" className="sidebar-close" aria-label="Tutup menu" onClick={closeSidebar}>×</button>
        </div>
        <nav>
          <span className="nav-section">Menu utama</span>
          {nav.map((item) => (
            <NavLink key={item.to} to={item.to} end={'end' in item ? item.end : false} onClick={closeSidebar}>
              <span className="nav-icon" aria-hidden="true">{navIcons[item.label] ?? '•'}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-account">
          {user && (
            <>
              <button type="button" className="account-toggle" onClick={() => setAccountOpen((value) => !value)} aria-expanded={accountOpen}>
                <span className="account-avatar">{initials}</span>
                <span className="account-meta">
                  <strong>{user.name}</strong>
                  <span className="role-badge">{user.role ? roleLabels[user.role] : ''}</span>
                </span>
                <span className="account-chevron" aria-hidden="true">⌄</span>
              </button>
              {accountOpen && (
                <div className="account-menu">
                  <div className="account-email">{user.email}</div>
                  <button type="button" onClick={handleLogout}><span>🚪</span> Keluar</button>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <button type="button" className="icon-button" aria-label="Buka menu" onClick={() => setOpen((value) => !value)}>☰</button>
          <div className="topbar-heading">
            <strong>{activeLabel}</strong>
            <span>Selamat datang kembali, {firstName}</span>
          </div>
          <form className="topbar-search" onSubmit={searchCatalog} role="search">
            <label htmlFor="global-search" className="sr-only">Cari katalog</label>
            <input id="global-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari..." />
            {search && <button type="button" className="search-clear" aria-label="Bersihkan pencarian" onClick={() => setSearch('')}>×</button>}
          </form>
          <button type="button" className="topbar-refresh" title="Muat ulang halaman" aria-label="Muat ulang halaman" onClick={() => window.location.reload()}>⟳</button>
          <div className="topbar-clock">
            <strong>{timeLabel}</strong>
            <small>{dateLabel}</small>
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  );
}
