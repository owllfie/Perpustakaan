import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useApiData } from '../hooks/useApi';
import type { Role } from '../lib/api';
import type { Notification } from '../lib/types';
import { Loading } from './ui';

type NavItem = { to: string; label: string; end?: boolean; permission?: string; group?: string };

const staffNav: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', end: true, permission: 'dashboard.view', group: 'Utama' },
  { to: '/admin/buku', label: 'Buku & Koleksi', permission: 'books.manage', group: 'Koleksi' },
  { to: '/admin/eksemplar', label: 'Eksemplar', permission: 'books.manage', group: 'Koleksi' },
  { to: '/admin/penulis', label: 'Penulis', permission: 'books.manage', group: 'Koleksi' },
  { to: '/admin/kategori', label: 'Kategori', permission: 'books.manage', group: 'Koleksi' },
  { to: '/admin/anggota', label: 'Anggota', permission: 'members.manage', group: 'Sirkulasi' },
  { to: '/admin/peminjaman', label: 'Peminjaman', permission: 'loans.manage', group: 'Sirkulasi' },
  { to: '/admin/pengembalian', label: 'Pengembalian', permission: 'returns.manage', group: 'Sirkulasi' },
  { to: '/admin/reservasi', label: 'Reservasi', permission: 'reservations.manage', group: 'Sirkulasi' },
  { to: '/admin/denda', label: 'Denda', permission: 'fines.manage', group: 'Sirkulasi' },
  { to: '/admin/laporan', label: 'Laporan', permission: 'reports.view', group: 'Administrasi' },
  { to: '/admin/pengaturan', label: 'Pengaturan', permission: 'settings.view', group: 'Administrasi' },
  { to: '/admin/pengguna', label: 'Pengguna Staf', permission: 'staff.manage', group: 'Administrasi' },
  { to: '/admin/audit-log', label: 'Audit Log', permission: 'audit.view', group: 'Administrasi' },
  { to: '/admin/manage-access', label: 'Kelola Akses', permission: 'access.manage', group: 'Administrasi' },
  { to: '/admin/tempat-sampah', label: 'Tempat Sampah', permission: 'trash.manage', group: 'Administrasi' },
  { to: '/admin/notifikasi', label: 'Notifikasi', group: 'Administrasi' },
];

const memberNav: NavItem[] = [
  { to: '/anggota/dashboard', label: 'Dashboard', end: true, permission: 'dashboard.view', group: 'Menu Anggota' },
  { to: '/anggota/profil', label: 'Profil Saya', permission: 'profile.manage', group: 'Menu Anggota' },
  { to: '/anggota/peminjaman', label: 'Peminjaman Aktif', permission: 'member.loans', group: 'Menu Anggota' },
  { to: '/anggota/riwayat', label: 'Riwayat', permission: 'member.loans', group: 'Menu Anggota' },
  { to: '/anggota/reservasi', label: 'Reservasi', permission: 'member.reservations', group: 'Menu Anggota' },
  { to: '/anggota/denda', label: 'Denda', permission: 'member.fines', group: 'Menu Anggota' },
  { to: '/anggota/notifikasi', label: 'Notifikasi', group: 'Menu Anggota' },
];

function BrandLogo() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        <path d="M8 7h8" />
        <path d="M8 11h5" />
      </svg>
    </span>
  );
}

function NavIcon({ label }: { label: string }) {
  const props = { width: 17, height: 17, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (label) {
    case 'Dashboard':
      return <svg {...props}><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>;
    case 'Buku & Koleksi':
      return <svg {...props}><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>;
    case 'Eksemplar':
      return <svg {...props}><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" /><path d="m3.3 7 8.7 5 8.7-5" /><path d="M12 22V12" /></svg>;
    case 'Penulis':
      return <svg {...props}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>;
    case 'Kategori':
      return <svg {...props}><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z" /><path d="M7 7h.01" /></svg>;
    case 'Anggota':
    case 'Pengguna Staf':
      return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'Profil Saya':
      return <svg {...props}><circle cx="12" cy="8" r="4" /><path d="M20 21a8 8 0 0 0-16 0" /></svg>;
    case 'Peminjaman':
    case 'Peminjaman Aktif':
      return <svg {...props}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></svg>;
    case 'Pengembalian':
      return <svg {...props}><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" /></svg>;
    case 'Reservasi':
    case 'Riwayat':
    case 'Audit Log':
      return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case 'Denda':
      return <svg {...props}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></svg>;
    case 'Laporan':
      return <svg {...props}><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" /></svg>;
    case 'Pengaturan':
      return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
    case 'Kelola Akses':
      return <svg {...props}><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>;
    case 'Tempat Sampah':
      return <svg {...props}><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>;
    case 'Notifikasi':
      return <svg {...props}><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>;
    default:
      return <svg {...props}><circle cx="12" cy="12" r="3" /></svg>;
  }
}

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
  const isLogin = pathname === '/login';

  return (
    <div className="public-shell">
      <header className="public-nav">
        <Link to="/" className="brand">
          <BrandLogo />
          <span>
            <strong>Perpustakaan</strong>
            <small>Sistem Informasi Perpustakaan</small>
          </span>
        </Link>
        <nav>
          <NavLink to="/" end>Beranda</NavLink>
          <NavLink to="/katalog">Katalog</NavLink>
          {user ? (
            <Link to={user.role === 'ANGGOTA' ? '/anggota/dashboard' : '/admin/dashboard'} className="button-link">Dashboard</Link>
          ) : (
            <Link to="/login" className="button-link">Masuk</Link>
          )}
        </nav>
      </header>
      <Outlet />
      {!isLogin && (
        <footer className="public-footer">
          <div className="footer-inner">
            <div className="footer-brand">
              <strong>Perpustakaan Daerah</strong>
              <span>Melayani literasi dengan data koleksi yang akurat dan transparan.</span>
            </div>
            <div className="footer-links">
              <Link to="/">Beranda</Link>
              <Link to="/katalog">Katalog Buku</Link>
              <Link to="/login">Portal Masuk</Link>
            </div>
          </div>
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
  const { data: notifications } = useApiData<Notification[]>(user ? '/notifications' : null);
  const unreadCount = (notifications ?? []).filter((item) => !item.readAt).length;
  const notificationsPath = scope === 'staff' ? '/admin/notifikasi' : '/anggota/notifikasi';
  const accountPath = scope === 'staff' ? '/admin/akun' : '/anggota/profil';
  const nav = (scope === 'staff' ? staffNav : memberNav).filter((item) => !item.permission || can(item.permission));

  const activeLabel = pathname === '/admin/peminjaman/buat'
    ? 'Buat Peminjaman'
    : pathname === '/admin/akun'
      ? 'Akun Saya'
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

  const groupedNav = nav.reduce<{ group: string; items: NavItem[] }[]>((acc, item) => {
    const groupName = item.group ?? 'Menu';
    const existing = acc.find((entry) => entry.group === groupName);
    if (existing) existing.items.push(item);
    else acc.push({ group: groupName, items: [item] });
    return acc;
  }, []);

  return (
    <div className={`app-shell ${open ? 'sidebar-open' : ''}`}>
      {open && <div className="sidebar-overlay" onClick={closeSidebar} aria-hidden="true" />}
      <aside className="sidebar">
        <div className="sidebar-head">
          <Link to={dashboardPath} className="brand sidebar-brand" onClick={closeSidebar}>
            <BrandLogo />
            <span><strong>Perpustakaan</strong><small>{scope === 'staff' ? 'Ruang kerja staf' : 'Area anggota'}</small></span>
          </Link>
          <button type="button" className="sidebar-close" aria-label="Tutup menu" onClick={closeSidebar}>×</button>
        </div>
        <nav>
          {groupedNav.map((section) => (
            <div key={section.group}>
              <span className="nav-section">{section.group}</span>
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={'end' in item ? item.end : false} onClick={closeSidebar}>
                  <span className="nav-icon" aria-hidden="true"><NavIcon label={item.label} /></span>
                  <span>{item.label}</span>
                  {item.label === 'Notifikasi' && unreadCount > 0 && (
                    <span className="nav-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                  )}
                </NavLink>
              ))}
            </div>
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
                  <Link to={accountPath} onClick={closeSidebar}>Akun &amp; Password</Link>
                  <Link to="/katalog" onClick={closeSidebar}>Katalog Publik</Link>
                  <button type="button" onClick={handleLogout}>Keluar</button>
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
            <input id="global-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari katalog..." />
            {search && <button type="button" className="search-clear" aria-label="Bersihkan pencarian" onClick={() => setSearch('')}>×</button>}
          </form>
          <Link to={notificationsPath} className="topbar-bell" title="Notifikasi" aria-label="Notifikasi">
            <NavIcon label="Notifikasi" />
            {unreadCount > 0 && <span className="topbar-bell-dot" aria-hidden="true" />}
          </Link>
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
