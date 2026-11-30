import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApiData } from '../../hooks/useApi';
import { qs } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import type { Book, Fine, Loan, Member, Reservation } from '../../lib/types';
import { Alert, EmptyState, Loading } from '../../components/ui';
import {
  CollectionTable,
  FinesTable,
  LoansTable,
  MembersTable,
  ReservationsTable,
  ReturnedTable,
  reportLabels,
  type ReportType,
  type ReturnedItem,
} from './ReportsPage';

const validTypes = Object.keys(reportLabels) as ReportType[];

export function ReportPrintPage() {
  const [searchParams] = useSearchParams();
  const rawType = searchParams.get('type') ?? '';
  const type: ReportType = validTypes.includes(rawType as ReportType) ? rawType as ReportType : 'collection';
  const from = searchParams.get('from') ?? '';
  const to = searchParams.get('to') ?? '';
  const dateFiltered = type === 'loans' || type === 'returns';
  const query = dateFiltered ? qs({ from: from || undefined, to: to || undefined }) : '';
  const { data, loading, error } = useApiData<unknown[]>(`/reports/${type}${query}`);
  const period = from || to
    ? `Periode: ${from ? formatDate(from) : '—'} sampai ${to ? formatDate(to) : '—'}`
    : 'Seluruh data yang tersedia';
  const autoPrint = searchParams.get('autoprint') === '1';

  useEffect(() => {
    if (!autoPrint || loading || !data) return;
    const timer = window.setTimeout(() => window.print(), 300);
    return () => window.clearTimeout(timer);
  }, [autoPrint, loading, data]);

  return (
    <div className="print-page">
      <div className="print-controls no-print">
        <button type="button" onClick={() => window.print()}>Cetak / Simpan PDF</button>
        <button type="button" className="secondary" onClick={() => window.close()}>Tutup</button>
      </div>
      <article className="print-document">
        <header className="print-head">
          <span className="eyebrow">Perpustakaan Daerah</span>
          <h1>{reportLabels[type]}</h1>
          <p>{period}</p>
        </header>
        {error && <Alert kind="danger">{error}</Alert>}
        {loading && <Loading text="Memuat data laporan..." />}
        {!loading && data && data.length === 0 && (
          <EmptyState title="Tidak ada data" description="Tidak ada data yang sesuai filter laporan ini." />
        )}
        {!loading && data && data.length > 0 && (
          <div className="table-wrap">
            {type === 'collection' && <CollectionTable data={data as (Book & { totalCopies: number; availableCopies: number; borrowedCopies: number; damagedCopies: number; lostCopies: number; retiredCopies: number })[]} onDetail={() => undefined} />}
            {type === 'loans' && <LoansTable data={data as Loan[]} onDetail={() => undefined} />}
            {(type === 'returns' || type === 'overdue') && <ReturnedTable data={data as ReturnedItem[]} overdue={type === 'overdue'} onDetail={() => undefined} />}
            {type === 'members' && <MembersTable data={data as Member[]} onDetail={() => undefined} />}
            {type === 'reservations' && <ReservationsTable data={data as Reservation[]} onDetail={() => undefined} />}
            {type === 'fines' && <FinesTable data={data as Fine[]} onDetail={() => undefined} />}
          </div>
        )}
        <footer className="print-foot">Dicetak pada {formatDateTime(new Date())}</footer>
      </article>
    </div>
  );
}
