import React, { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './style.css';
import { AuthProvider } from './context/AuthContext';
import { AppLayout, PublicLayout, RedirectToDashboard, RequireAuth } from './components/Layout';
import { HomePage } from './pages/public/HomePage';
import { CatalogPage } from './pages/public/CatalogPage';
import { BookDetailPage } from './pages/public/BookDetailPage';
import { LoginPage } from './pages/public/LoginPage';
import {
  MemberDashboardPage,
  MemberFinesPage,
  MemberLoansPage,
  MemberProfilePage,
  MemberReservationsPage,
} from './pages/member/MemberPages';
import { AdminDashboardPage } from './pages/admin/DashboardPage';
import { BookCreatePage, BookDetailAdminPage, BooksPage, CopiesPage } from './pages/admin/BooksPages';
import { AuthorsPage, CategoriesPage } from './pages/admin/CatalogPages';
import { MemberDetailPage, MembersPage } from './pages/admin/MembersPages';
import { LoanCreatePage, LoansPage, ReturnsPage } from './pages/admin/LoansPages';
import { ReservationsPage } from './pages/admin/ReservationsPage';
import { FinesPage } from './pages/admin/FinesPage';
import { ReportsPage } from './pages/admin/ReportsPage';
import { ReportPrintPage } from './pages/admin/ReportPrintPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { StaffPage } from './pages/admin/StaffPage';
import { AuditLogPage } from './pages/admin/AuditLogPage';
import { TrashPage } from './pages/admin/TrashPage';
import { ManageAccessPage } from './pages/admin/ManageAccessPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { AccountPage } from './pages/admin/AccountPage';
import { LoanPrintPage } from './pages/admin/LoanPrintPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function NotFoundPage() {
  return (
    <main className="public-main narrow">
      <div className="auth-card">
        <span className="eyebrow">404</span>
        <h1>Halaman tidak ditemukan</h1>
        <p className="muted">Alamat yang Anda buka tidak tersedia atau telah dipindahkan.</p>
        <Link to="/">Kembali ke beranda</Link>
      </div>
    </main>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/katalog" element={<CatalogPage />} />
            <Route path="/buku/:id" element={<BookDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route path="/dashboard" element={<RedirectToDashboard />} />

          <Route path="/anggota" element={<RequireAuth roles={['ANGGOTA']}><AppLayout scope="member" /></RequireAuth>}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<RequireAuth permission="dashboard.view"><MemberDashboardPage /></RequireAuth>} />
            <Route path="profil" element={<RequireAuth permission="profile.manage"><MemberProfilePage /></RequireAuth>} />
            <Route path="peminjaman" element={<RequireAuth permission="member.loans"><MemberLoansPage /></RequireAuth>} />
            <Route path="riwayat" element={<RequireAuth permission="member.loans"><MemberLoansPage history /></RequireAuth>} />
            <Route path="reservasi" element={<RequireAuth permission="member.reservations"><MemberReservationsPage /></RequireAuth>} />
            <Route path="denda" element={<RequireAuth permission="member.fines"><MemberFinesPage /></RequireAuth>} />
            <Route path="notifikasi" element={<NotificationsPage />} />
          </Route>

          <Route path="/admin/laporan/cetak" element={<RequireAuth roles={['ADMIN', 'PETUGAS']} permission="reports.view"><ReportPrintPage /></RequireAuth>} />
          <Route path="/admin/peminjaman/:id/cetak" element={<RequireAuth roles={['ADMIN', 'PETUGAS']} permission="loans.manage"><LoanPrintPage /></RequireAuth>} />

          <Route path="/admin" element={<RequireAuth roles={['ADMIN', 'PETUGAS']}><AppLayout scope="staff" /></RequireAuth>}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<RequireAuth permission="dashboard.view"><AdminDashboardPage /></RequireAuth>} />
            <Route path="buku" element={<RequireAuth permission="books.manage"><BooksPage /></RequireAuth>} />
            <Route path="buku/tambah" element={<RequireAuth permission="books.manage"><BookCreatePage /></RequireAuth>} />
            <Route path="buku/:id" element={<RequireAuth permission="books.manage"><BookDetailAdminPage /></RequireAuth>} />
            <Route path="eksemplar" element={<RequireAuth permission="books.manage"><CopiesPage /></RequireAuth>} />
            <Route path="penulis" element={<RequireAuth permission="books.manage"><AuthorsPage /></RequireAuth>} />
            <Route path="kategori" element={<RequireAuth permission="books.manage"><CategoriesPage /></RequireAuth>} />
            <Route path="anggota" element={<RequireAuth permission="members.manage"><MembersPage /></RequireAuth>} />
            <Route path="anggota/:id" element={<RequireAuth permission="members.manage"><MemberDetailPage /></RequireAuth>} />
            <Route path="peminjaman" element={<RequireAuth permission="loans.manage"><LoansPage /></RequireAuth>} />
            <Route path="peminjaman/buat" element={<RequireAuth permission="loans.manage"><LoanCreatePage /></RequireAuth>} />
            <Route path="pengembalian" element={<RequireAuth permission="returns.manage"><ReturnsPage /></RequireAuth>} />
            <Route path="reservasi" element={<RequireAuth permission="reservations.manage"><ReservationsPage /></RequireAuth>} />
            <Route path="denda" element={<RequireAuth permission="fines.manage"><FinesPage /></RequireAuth>} />
            <Route path="laporan" element={<RequireAuth permission="reports.view"><ReportsPage /></RequireAuth>} />
            <Route path="pengaturan" element={<RequireAuth permission="settings.view"><SettingsPage /></RequireAuth>} />
            <Route path="pengguna" element={<RequireAuth roles={['ADMIN']} permission="staff.manage"><StaffPage /></RequireAuth>} />
            <Route path="audit-log" element={<RequireAuth roles={['ADMIN']} permission="audit.view"><AuditLogPage /></RequireAuth>} />
            <Route path="manage-access" element={<RequireAuth permission="access.manage"><ManageAccessPage /></RequireAuth>} />
            <Route path="tempat-sampah" element={<RequireAuth permission="trash.manage"><TrashPage /></RequireAuth>} />
            <Route path="notifikasi" element={<NotificationsPage />} />
            <Route path="akun" element={<AccountPage />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
