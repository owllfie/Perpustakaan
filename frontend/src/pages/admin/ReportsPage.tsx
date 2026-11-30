import { useState } from 'react';
import { useApiData } from '../../hooks/useApi';
import { clientMeta, qs, slicePage } from '../../lib/api';
import { daysLate, formatDate, label, money } from '../../lib/format';
import type { Book, Fine, Loan, LoanItem, Member, Reservation } from '../../lib/types';
import { Alert, Badge, EmptyState, Loading, Modal, PageHeader, Pagination, RowActions, StatCard } from '../../components/ui';

type DetailPayload = { title: string; rows: [string, string][] };
type OnDetail = (payload: DetailPayload) => void;

export type ReportType = 'collection' | 'loans' | 'returns' | 'overdue' | 'members' | 'reservations' | 'fines';

export const reportLabels: Record<ReportType, string> = {
  collection: 'Koleksi buku',
  loans: 'Peminjaman periode',
  returns: 'Pengembalian periode',
  overdue: 'Peminjaman terlambat',
  members: 'Anggota',
  reservations: 'Reservasi',
  fines: 'Denda',
};

export type ReturnedItem = LoanItem & {
  transaction: { transactionCode: string; member: { memberNumber: string; user: { name: string } } };
  copy: { barcode: string; book: { title: string } };
};

export function ReportsPage() {
  const [type, setType] = useState<ReportType>('collection');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [applied, setApplied] = useState({ from: '', to: '' });
  const dateFiltered = type === 'loans' || type === 'returns';
  const query = dateFiltered ? qs({ from: applied.from || undefined, to: applied.to || undefined }) : '';
  const { data, loading, error } = useApiData<unknown[]>(`/reports/${type}${query}`);
  const [detail, setDetail] = useState<DetailPayload | null>(null);
  const [page, setPage] = useState(1);
  const pagedData = data ? slicePage(data, page) : [];

  function apply(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    setApplied({ from, to });
  }

  function reportParams() {
    const params = new URLSearchParams();
    if (dateFiltered) {
      if (applied.from) params.set('from', applied.from);
      if (applied.to) params.set('to', applied.to);
    }
    return params.toString();
  }

  function openExport(format: 'csv' | 'xls' | 'pdf') {
    const query = reportParams();
    window.open(`/api/v1/reports/${type}/export.${format}${query ? `?${query}` : ''}`, '_blank');
  }

  function printReport() {
    const params = new URLSearchParams(reportParams());
    params.set('type', type);
    params.set('autoprint', '1');
    window.open(`/admin/laporan/cetak?${params.toString()}`, '_blank');
  }

  return (
    <>
      <PageHeader
        title="Laporan"
        description="Filter data operasional, unduh CSV/Excel/PDF, atau cetak hasil laporan."
        actions={
          <>
            <button type="button" className="secondary" onClick={() => openExport('csv')}>Ekspor CSV</button>
            <button type="button" className="secondary" onClick={() => openExport('xls')}>Ekspor Excel</button>
            <button type="button" className="secondary" onClick={() => openExport('pdf')}>Ekspor PDF</button>
            <button type="button" onClick={printReport}>Cetak</button>
          </>
        }
      />
      {error && <Alert kind="danger">{error}</Alert>}
      <form className="filter-bar" onSubmit={apply}>
        <div className="field"><label htmlFor="report-type">Jenis laporan</label>
          <select id="report-type" value={type} onChange={(event) => { setType(event.target.value as ReportType); setPage(1); }}>
            {Object.entries(reportLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </div>
        {dateFiltered && <div className="field"><label htmlFor="report-from">Dari tanggal</label><input id="report-from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></div>}
        {dateFiltered && <div className="field"><label htmlFor="report-to">Sampai tanggal</label><input id="report-to" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></div>}
        <button type="submit">Terapkan</button>
      </form>
      {loading && <Loading text="Memuat laporan..." />}
      {!loading && data && data.length === 0 && <EmptyState title="Tidak ada data" description="Tidak ada data yang sesuai filter laporan ini." />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          {type === 'collection' && <CollectionTable data={pagedData as (Book & { totalCopies: number; availableCopies: number; borrowedCopies: number; damagedCopies: number; lostCopies: number; retiredCopies: number })[]} onDetail={setDetail} />}
          {type === 'loans' && <LoansTable data={pagedData as Loan[]} onDetail={setDetail} />}
          {(type === 'returns' || type === 'overdue') && <ReturnedTable data={pagedData as ReturnedItem[]} overdue={type === 'overdue'} onDetail={setDetail} />}
          {type === 'members' && <MembersTable data={pagedData as Member[]} onDetail={setDetail} />}
          {type === 'reservations' && <ReservationsTable data={pagedData as Reservation[]} onDetail={setDetail} />}
          {type === 'fines' && <FinesTable data={pagedData as Fine[]} onDetail={setDetail} />}
        </div>
      )}
      <Pagination meta={clientMeta(data?.length ?? 0, page)} onPage={setPage} />
      <p className="muted small">Ekspor CSV, Excel, PDF, dan cetak mengikuti filter yang sedang diterapkan. Untuk laporan tanpa filter tanggal, seluruh data yang diizinkan akan disertakan.</p>
      <Modal open={detail !== null} title={detail?.title ?? 'Detail'} onClose={() => setDetail(null)}>
        {detail && <div className="detail-list">{detail.rows.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</div>}
      </Modal>
    </>
  );
}

export function CollectionTable({ data, onDetail }: { data: (Book & { totalCopies: number; availableCopies: number; borrowedCopies: number; damagedCopies: number; lostCopies: number; retiredCopies: number })[]; onDetail: OnDetail }) {
  const totals = data.reduce((acc, book) => ({
    total: acc.total + book.totalCopies,
    available: acc.available + book.availableCopies,
    borrowed: acc.borrowed + book.borrowedCopies,
    damaged: acc.damaged + book.damagedCopies,
    lost: acc.lost + book.lostCopies,
  }), { total: 0, available: 0, borrowed: 0, damaged: 0, lost: 0 });
  return (
    <>
      <section className="stats-grid">
        <StatCard value={data.length} label="Judul" />
        <StatCard value={totals.total} label="Eksemplar" />
        <StatCard value={totals.available} label="Tersedia" />
        <StatCard value={totals.borrowed} label="Dipinjam" />
        <StatCard value={totals.damaged + totals.lost} label="Rusak / hilang" />
      </section>
      <table className="table">
        <thead><tr><th>Judul</th><th>Penulis</th><th>Total</th><th>Tersedia</th><th>Dipinjam</th><th>Rusak</th><th>Hilang</th><th>Aksi</th></tr></thead>
        <tbody>
          {data.map((book) => (
            <tr key={book.id}>
              <td>{book.title}<small className="block">{book.isbn || 'Tanpa ISBN'}</small></td>
              <td>{book.authors?.map((item) => item.author.name).join(', ') || '—'}</td>
              <td>{book.totalCopies}</td><td>{book.availableCopies}</td><td>{book.borrowedCopies}</td><td>{book.damagedCopies}</td><td>{book.lostCopies}</td>
              <td className="actions"><RowActions onDetail={() => onDetail({ title: book.title, rows: [['ISBN', book.isbn || 'Tanpa ISBN'], ['Penulis', book.authors?.map((item) => item.author.name).join(', ') || '—'], ['Total eksemplar', String(book.totalCopies)], ['Tersedia', String(book.availableCopies)], ['Dipinjam', String(book.borrowedCopies)], ['Rusak', String(book.damagedCopies)], ['Hilang', String(book.lostCopies)]] })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function LoansTable({ data, onDetail }: { data: Loan[]; onDetail: OnDetail }) {
  return (
    <table className="table">
      <thead><tr><th>Kode</th><th>Anggota</th><th>Dipinjam</th><th>Item</th><th>Status</th><th>Aksi</th></tr></thead>
      <tbody>
        {data.map((loan) => (
          <tr key={loan.id}>
            <td>{loan.transactionCode}</td>
            <td>{loan.member.user.name}<small className="block">{loan.member.memberNumber}</small></td>
            <td>{formatDate(loan.borrowedAt)}</td>
            <td>{loan.items.map((item) => item.copy.book.title).join(', ')}</td>
            <td><Badge value={loan.status} /></td>
            <td className="actions"><RowActions onDetail={() => onDetail({ title: loan.transactionCode, rows: [['Anggota', loan.member.user.name], ['Nomor anggota', loan.member.memberNumber], ['Dipinjam', formatDate(loan.borrowedAt)], ['Buku', loan.items.map((item) => item.copy.book.title).join(', ')], ['Status', label(loan.status)]] })} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ReturnedTable({ data, overdue, onDetail }: { data: ReturnedItem[]; overdue: boolean; onDetail: OnDetail }) {
  return (
    <table className="table">
      <thead><tr><th>Transaksi</th><th>Anggota</th><th>Buku</th><th>Jatuh tempo</th>{overdue ? <th>Terlambat</th> : <th>Dikembalikan</th>}<th>Aksi</th></tr></thead>
      <tbody>
        {data.map((item) => (
          <tr key={item.id}>
            <td>{item.transaction.transactionCode}</td>
            <td>{item.transaction.member.user.name}<small className="block">{item.transaction.member.memberNumber}</small></td>
            <td>{item.copy.book.title}<small className="block">{item.copy.barcode}</small></td>
            <td>{formatDate(item.dueAt)}</td>
            {overdue ? <td>{daysLate(item.dueAt)} hari</td> : <td>{formatDate(item.returnedAt)}</td>}
            <td className="actions"><RowActions onDetail={() => onDetail({ title: item.transaction.transactionCode, rows: [['Anggota', item.transaction.member.user.name], ['Buku', item.copy.book.title], ['Barcode', item.copy.barcode], ['Jatuh tempo', formatDate(item.dueAt)], [overdue ? 'Terlambat' : 'Dikembalikan', overdue ? `${daysLate(item.dueAt)} hari` : formatDate(item.returnedAt)]] })} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function MembersTable({ data, onDetail }: { data: Member[]; onDetail: OnDetail }) {
  return (
    <table className="table">
      <thead><tr><th>Nomor</th><th>Nama</th><th>Email</th><th>Status</th><th>Bergabung</th><th>Transaksi</th><th>Aksi</th></tr></thead>
      <tbody>
        {data.map((member) => (
          <tr key={member.id}>
            <td>{member.memberNumber}</td>
            <td>{member.user.name}</td>
            <td>{member.user.email}</td>
            <td><Badge value={member.status} /></td>
            <td>{formatDate(member.joinedAt)}</td>
            <td>{member._count?.loans ?? 0}</td>
            <td className="actions"><RowActions onDetail={() => onDetail({ title: member.user.name, rows: [['Nomor anggota', member.memberNumber], ['Email', member.user.email], ['Status', label(member.status)], ['Bergabung', formatDate(member.joinedAt)], ['Transaksi', String(member._count?.loans ?? 0)]] })} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function ReservationsTable({ data, onDetail }: { data: Reservation[]; onDetail: OnDetail }) {
  return (
    <table className="table">
      <thead><tr><th>Kode</th><th>Buku</th><th>Anggota</th><th>Antrean</th><th>Status</th><th>Direservasi</th><th>Aksi</th></tr></thead>
      <tbody>
        {data.map((item) => (
          <tr key={item.id}>
            <td>{item.reservationCode}</td>
            <td>{item.book?.title}</td>
            <td>{item.member?.user.name}<small className="block">{item.member?.memberNumber}</small></td>
            <td>#{item.queueNumber}</td>
            <td><Badge value={item.status} /></td>
            <td>{formatDate(item.reservedAt)}</td>
            <td className="actions"><RowActions onDetail={() => onDetail({ title: item.reservationCode, rows: [['Buku', item.book?.title ?? '—'], ['Anggota', item.member?.user.name ?? '—'], ['Antrean', `#${item.queueNumber}`], ['Status', label(item.status)], ['Direservasi', formatDate(item.reservedAt)]] })} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FinesTable({ data, onDetail }: { data: Fine[]; onDetail: OnDetail }) {
  const total = data.reduce((sum, fine) => sum + fine.amount, 0);
  return (
    <>
      <p className="muted">Total nominal denda pada laporan: <strong>{money(total)}</strong> ({data.length} catatan).</p>
      <table className="table">
        <thead><tr><th>Anggota</th><th>Alasan</th><th>Nominal</th><th>Status</th><th>Dibuat</th><th>Dibayar</th><th>Aksi</th></tr></thead>
        <tbody>
          {data.map((fine) => (
            <tr key={fine.id}>
              <td>{fine.member?.user.name ?? '—'}<small className="block">{fine.member?.memberNumber}</small></td>
              <td>{label(fine.reason)}</td>
              <td>{money(fine.amount)}</td>
              <td><Badge value={fine.status} /></td>
              <td>{formatDate(fine.createdAt)}</td>
              <td>{formatDate(fine.paidAt)}</td>
              <td className="actions"><RowActions onDetail={() => onDetail({ title: `Denda #${fine.id}`, rows: [['Anggota', fine.member?.user.name ?? '—'], ['Alasan', label(fine.reason)], ['Nominal', money(fine.amount)], ['Status', label(fine.status)], ['Dibuat', formatDate(fine.createdAt)], ['Dibayar', formatDate(fine.paidAt)]] })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
