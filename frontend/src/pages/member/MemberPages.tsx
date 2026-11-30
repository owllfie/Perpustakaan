import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApi';
import { api, clientMeta, errorMessage, slicePage } from '../../lib/api';
import { daysLate, formatDate, label, money } from '../../lib/format';
import type { Fine, Loan, Member, MemberSummary, Reservation } from '../../lib/types';
import { Alert, Badge, EmptyState, Loading, PageHeader, Pagination, StatCard } from '../../components/ui';

function LoanList({ loans, onChanged, allowRenew = true }: { loans: Loan[]; onChanged: () => void; allowRenew?: boolean }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [page, setPage] = useState(1);

  async function renew(itemId: number) {
    setBusy(itemId);
    setMessage('');
    setError('');
    try {
      await api(`/loans/items/${itemId}/renew`, { method: 'POST' });
      setMessage('Perpanjangan berhasil. Tanggal jatuh tempo telah diperbarui.');
      onChanged();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {message && <Alert kind="success">{message}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr><th>Kode</th><th>Buku</th><th>Dipinjam</th><th>Jatuh tempo</th><th>Status item</th><th>Terlambat</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            {slicePage(loans.flatMap((loan) => loan.items.map((item) => ({ loan, item }))), page).map(({ loan, item }) => (
              <tr key={item.id}>
                <td><Link to={`/anggota/riwayat?loan=${loan.id}`}>{loan.transactionCode}</Link></td>
                <td>{item.copy.book.title}<small className="block">{item.copy.barcode}</small></td>
                <td>{formatDate(loan.borrowedAt)}</td>
                <td>{formatDate(item.dueAt)}</td>
                <td><Badge value={item.status} /></td>
                <td>{item.status === 'BORROWED' && daysLate(item.dueAt) > 0 ? `${daysLate(item.dueAt)} hari` : '—'}</td>
                <td>
                  {allowRenew && item.status === 'BORROWED' && (
                    <button type="button" className="small-button" disabled={busy === item.id} onClick={() => renew(item.id)}>
                      {busy === item.id ? 'Memproses...' : `Perpanjang (${item.renewalCount}x)`}
                    </button>
                  )}
                  {item.returnedAt && <small className="block">Kembali {formatDate(item.returnedAt)}</small>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination meta={clientMeta(loans.reduce((total, loan) => total + loan.items.length, 0), page)} onPage={setPage} />
    </>
  );
}

export function MemberDashboardPage() {
  const { data, loading, error, reload } = useApiData<MemberSummary>('/members/me/summary');

  return (
    <>
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {data && (
        <>
          <section className="stats-grid">
            <StatCard value={data.activeLoans.length} label="Transaksi aktif" hint="Sedang berjalan" icon="📖" tone="indigo" />
            <StatCard value={data.nearestDueAt ? formatDate(data.nearestDueAt) : '—'} label="Jatuh tempo terdekat" hint="Segera periksa" icon="📅" tone="violet" />
            <StatCard value={data.overdueItems} label="Item terlambat" hint="Perlu perhatian" icon="⚠️" tone="amber" />
            <StatCard value={data.activeReservations.length} label="Reservasi aktif" hint="Antrean buku" icon="🕓" tone="green" />
            <StatCard value={money(data.unpaidFineAmount)} label={`Denda belum dibayar (${data.unpaidFineCount})`} hint="Belum dibayar" icon="💰" tone="amber" />
          </section>

          <section className="panel">
            <div className="section-heading">
              <div><h2>Peminjaman aktif</h2><p>Periksa tanggal jatuh tempo dan perpanjang bila masih memenuhi syarat.</p></div>
              <Link to="/anggota/peminjaman">Kelola</Link>
            </div>
            {data.activeLoans.length === 0 ? <EmptyState title="Tidak ada peminjaman aktif" description="Silakan kunjungi katalog untuk menemukan buku." /> : <LoanList loans={data.activeLoans} onChanged={reload} />}
          </section>

          <section className="split">
            <div className="panel">
              <h2>Reservasi aktif</h2>
              {data.activeReservations.length === 0 ? <p className="muted">Tidak ada reservasi aktif.</p> : (
                <ul className="stack-list">
                  {data.activeReservations.map((reservation) => (
                    <li key={reservation.id}>
                      <strong>{reservation.book?.title}</strong>
                      <span><Badge value={reservation.status} /> Antrean #{reservation.queueNumber}</span>
                      {reservation.expiresAt && <small>Ambil sebelum {formatDate(reservation.expiresAt)}</small>}
                    </li>
                  ))}
                </ul>
              )}
              <Link to="/anggota/reservasi">Lihat semua reservasi</Link>
            </div>
          </section>
        </>
      )}
    </>
  );
}

export function MemberLoansPage({ history = false }: { history?: boolean }) {
  const [page, setPage] = useState(1);
  const path = history
    ? `/loans${`?page=${page}&pageSize=10`}`
    : `/loans${`?page=${page}&pageSize=10`}`;
  const { data, meta, loading, error, reload } = useApiData<Loan[]>(path);
  const visible = (data ?? []).filter((loan) => history ? loan.status === 'COMPLETED' : loan.status !== 'COMPLETED');

  return (
    <>
      <PageHeader
        title={history ? 'Riwayat peminjaman' : 'Peminjaman aktif'}
        description={history ? 'Transaksi yang telah selesai beserta tanggal pengembaliannya.' : 'Item yang sedang Anda pinjam dan tanggal jatuh temponya.'}
      />
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {!loading && visible.length === 0 && <EmptyState title={history ? 'Belum ada riwayat' : 'Tidak ada peminjaman aktif'} description={history ? 'Riwayat muncul setelah transaksi selesai.' : 'Kunjungi katalog dan ajukan peminjaman melalui petugas.'} />}
      {visible.length > 0 && <LoanList loans={visible} onChanged={reload} allowRenew={!history} />}
      <Pagination meta={meta} onPage={setPage} />
    </>
  );
}

export function MemberProfilePage() {
  const { user } = useAuth();
  const memberId = user?.member?.id;
  const { data, loading, error, reload } = useApiData<Member>(memberId ? `/members/${memberId}` : null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const [initialised, setInitialised] = useState(false);

  if (data && !initialised) {
    setName(data.user.name);
    setPhone(data.phone ?? '');
    setAddress(data.address ?? '');
    setInitialised(true);
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!memberId) return;
    setSaving(true); setMessage(''); setFailure('');
    try {
      await api(`/members/${memberId}`, { method: 'PATCH', body: { name, phone, address } });
      setMessage('Profil berhasil diperbarui.');
      reload();
    } catch (error) { setFailure(errorMessage(error)); } finally { setSaving(false); }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true); setMessage(''); setFailure('');
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
      setMessage('Password berhasil diubah.');
      setCurrentPassword(''); setNewPassword('');
    } catch (error) { setFailure(errorMessage(error)); } finally { setSaving(false); }
  }

  return (
    <>
      <PageHeader title="Profil saya" description="Perbarui data kontak dan keamanan akun Anda." />
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {data && (
        <div className="split">
          <form className="panel" onSubmit={saveProfile}>
            <h2>Data anggota</h2>
            <dl className="detail-list compact">
              <div><dt>Nomor anggota</dt><dd>{data.memberNumber}</dd></div>
              <div><dt>Email</dt><dd>{data.user.email}</dd></div>
              <div><dt>Status</dt><dd><Badge value={data.status} /></dd></div>
              <div><dt>Bergabung</dt><dd>{formatDate(data.joinedAt)}</dd></div>
              <div><dt>Masa berlaku</dt><dd>{data.membershipExpiresAt ? formatDate(data.membershipExpiresAt) : 'Tidak dibatasi'}</dd></div>
            </dl>
            <div className="field"><label htmlFor="profile-name">Nama lengkap</label><input id="profile-name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} /></div>
            <div className="field"><label htmlFor="profile-phone">Telepon</label><input id="profile-phone" value={phone} onChange={(event) => setPhone(event.target.value)} /></div>
            <div className="field"><label htmlFor="profile-address">Alamat</label><textarea id="profile-address" rows={3} value={address} onChange={(event) => setAddress(event.target.value)} /></div>
            <button type="submit" disabled={saving}>Simpan profil</button>
          </form>
          <form className="panel" onSubmit={changePassword}>
            <h2>Ubah password</h2>
            <div className="field"><label htmlFor="current-password">Password saat ini</label><input id="current-password" type="password" minLength={8} required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></div>
            <div className="field"><label htmlFor="new-password">Password baru</label><input id="new-password" type="password" minLength={8} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></div>
            <button type="submit" disabled={saving}>Ubah password</button>
          </form>
        </div>
      )}
    </>
  );
}

export function MemberReservationsPage() {
  const { data, loading, error, reload } = useApiData<Reservation[]>('/reservations');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [page, setPage] = useState(1);

  async function cancel(id: number) {
    setMessage(''); setFailure('');
    try {
      await api(`/reservations/${id}/cancel`, { method: 'PATCH' });
      setMessage('Reservasi dibatalkan.');
      reload();
    } catch (error) { setFailure(errorMessage(error)); }
  }

  return (
    <>
      <PageHeader title="Reservasi saya" description="Pantau antrean dan masa pengambilan buku yang Anda reservasi." actions={<Link className="button-link" to="/katalog">Cari buku</Link>} />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Belum ada reservasi" description="Buka detail buku yang tidak tersedia lalu buat reservasi." />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Kode</th><th>Buku</th><th>Antrean</th><th>Status</th><th>Direservasi</th><th>Siap diambil</th><th>Aksi</th></tr></thead>
            <tbody>
              {slicePage(data, page).map((reservation) => (
                <tr key={reservation.id}>
                  <td>{reservation.reservationCode}</td>
                  <td>{reservation.book?.title}</td>
                  <td>#{reservation.queueNumber}</td>
                  <td><Badge value={reservation.status} /></td>
                  <td>{formatDate(reservation.reservedAt)}</td>
                  <td>{reservation.expiresAt ? formatDate(reservation.expiresAt) : '—'}</td>
                  <td>{['WAITING', 'READY'].includes(reservation.status) && <button type="button" className="small-button danger" onClick={() => cancel(reservation.id)}>Batalkan</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={clientMeta(data?.length ?? 0, page)} onPage={setPage} />
    </>
  );
}

export function MemberFinesPage() {
  const { data, loading, error } = useApiData<Fine[]>('/fines');
  const [page, setPage] = useState(1);
  const unpaid = (data ?? []).filter((fine) => fine.status === 'UNPAID').reduce((sum, fine) => sum + fine.amount, 0);

  return (
    <>
      <PageHeader title="Denda saya" description="Rincian denda keterlambatan atau kerusakan beserta status pembayarannya." />
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {data && data.length > 0 && <Alert kind={unpaid > 0 ? 'warning' : 'info'}>Total denda belum dibayar: <strong>{money(unpaid)}</strong>. Pembayaran dilakukan melalui petugas.</Alert>}
      {!loading && data?.length === 0 && <EmptyState title="Tidak ada denda" description="Anda tidak memiliki catatan denda." />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Alasan</th><th>Buku</th><th>Nominal</th><th>Status</th><th>Dibuat</th><th>Dibayar</th></tr></thead>
            <tbody>
              {slicePage(data, page).map((fine) => (
                <tr key={fine.id}>
                  <td>{label(fine.reason)}</td>
                  <td>{fine.loanItem?.copy?.book.title ?? '—'}<small className="block">{fine.loanItem?.copy?.barcode}</small></td>
                  <td>{money(fine.amount)}</td>
                  <td><Badge value={fine.status} /></td>
                  <td>{formatDate(fine.createdAt)}</td>
                  <td>{formatDate(fine.paidAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={clientMeta(data?.length ?? 0, page)} onPage={setPage} />
    </>
  );
}

