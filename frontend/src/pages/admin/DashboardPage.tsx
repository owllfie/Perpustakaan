import { Link } from 'react-router-dom';
import { useApiData } from '../../hooks/useApi';
import { formatDate, money } from '../../lib/format';
import type { DashboardSummary, Fine, Loan, Reservation } from '../../lib/types';
import { Alert, Badge, EmptyState, Loading, StatCard } from '../../components/ui';

type OverdueItem = {
  id: number;
  dueAt: string;
  transaction: { transactionCode: string; member: { memberNumber: string; user: { name: string } } };
  copy: { barcode: string; book: { title: string } };
};

export function AdminDashboardPage() {
  const summary = useApiData<DashboardSummary>('/dashboard/summary');
  const loans = useApiData<Loan[]>('/loans?status=ACTIVE&pageSize=5');
  const overdue = useApiData<OverdueItem[]>('/reports/overdue');
  const reservations = useApiData<Reservation[]>('/reservations');
  const fines = useApiData<Fine[]>('/fines');

  const error = summary.error || loans.error || overdue.error || reservations.error || fines.error;
  const loading = summary.loading || loans.loading || overdue.loading || reservations.loading || fines.loading;
  const waitingReservations = (reservations.data ?? []).filter((item) => ['WAITING', 'READY'].includes(item.status));
  const unpaidFines = (fines.data ?? []).filter((fine) => fine.status === 'UNPAID');

  return (
    <>
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {summary.data && (
        <section className="stats-grid">
          <StatCard value={summary.data.books} label="Judul buku" hint="Keseluruhan" icon="📚" tone="indigo" />
          <StatCard value={summary.data.availableCopies} label="Eksemplar tersedia" hint="Operasional normal" icon="✅" tone="green" />
          <StatCard value={summary.data.activeLoanItems} label="Item dipinjam" hint="Sedang berjalan" icon="📖" tone="violet" />
          <StatCard value={overdue.data?.length ?? 0} label="Item terlambat" hint="Perlu perhatian" icon="⚠️" tone="amber" />
          <StatCard value={summary.data.activeMembers} label="Anggota aktif" hint="Terdaftar" icon="👥" tone="green" />
          <StatCard value={waitingReservations.length} label="Reservasi aktif" hint={`${waitingReservations.filter((item) => item.status === 'READY').length} siap diambil`} icon="🕓" tone="violet" />
          <StatCard value={money(summary.data.unpaidFineAmount)} label={`Denda belum dibayar (${summary.data.unpaidFineCount})`} hint="Belum diselesaikan" icon="💰" tone="amber" />
        </section>
      )}

      <section className="split">
        <div className="panel">
          <div className="section-heading"><div><h2>Peminjaman aktif terbaru</h2><p>Lima transaksi terakhir yang masih berjalan.</p></div><Link to="/admin/peminjaman">Semua</Link></div>
          {loans.data && loans.data.length === 0 ? <EmptyState title="Tidak ada peminjaman aktif" /> : (
            <div className="table-wrap compact-table">
              <table className="table">
                <thead><tr><th>Kode</th><th>Anggota</th><th>Item</th><th>Jatuh tempo</th></tr></thead>
                <tbody>
                  {loans.data?.map((loan) => {
                    const due = loan.items.map((item) => item.dueAt).sort()[0];
                    return (
                      <tr key={loan.id}>
                        <td><Link to={`/admin/peminjaman?q=${loan.transactionCode}`}>{loan.transactionCode}</Link></td>
                        <td>{loan.member.user.name}</td>
                        <td>{loan.items.length}</td>
                        <td>{formatDate(due)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="section-heading"><div><h2>Perlu perhatian</h2><p>Keterlambatan dan denda yang belum diselesaikan.</p></div><Link to="/admin/laporan">Laporan</Link></div>
          <h3>Terlambat ({overdue.data?.length ?? 0})</h3>
          {overdue.data && overdue.data.length === 0 ? <p className="muted">Tidak ada keterlambatan.</p> : (
            <ul className="mini-list">
              {overdue.data?.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <span>{item.copy.book.title}</span>
                  <small>{item.transaction.member.user.name} · jatuh tempo {formatDate(item.dueAt)}</small>
                </li>
              ))}
            </ul>
          )}
          <h3>Denda belum dibayar ({unpaidFines.length})</h3>
          {unpaidFines.length === 0 ? <p className="muted">Semua denda telah diproses.</p> : (
            <ul className="mini-list">
              {unpaidFines.slice(0, 5).map((fine) => (
                <li key={fine.id}><span>{money(fine.amount)}</span><small>{fine.member?.user.name ?? 'Anggota'} · {fine.reason}</small></li>
              ))}
            </ul>
          )}
          <Link to="/admin/denda">Kelola denda</Link>
        </div>
      </section>

      <section className="panel">
        <div className="section-heading"><div><h2>Reservasi menunggu</h2><p>Antrean yang perlu dialokasikan atau dihubungi.</p></div><Link to="/admin/reservasi">Kelola</Link></div>
        {waitingReservations.length === 0 ? <p className="muted">Tidak ada reservasi aktif.</p> : (
          <div className="table-wrap compact-table">
            <table className="table">
              <thead><tr><th>Kode</th><th>Buku</th><th>Anggota</th><th>Antrean</th><th>Status</th></tr></thead>
              <tbody>
                {waitingReservations.slice(0, 8).map((item) => (
                  <tr key={item.id}>
                    <td>{item.reservationCode}</td>
                    <td>{item.book?.title}</td>
                    <td>{item.member?.user.name}</td>
                    <td>#{item.queueNumber}</td>
                    <td><Badge value={item.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
