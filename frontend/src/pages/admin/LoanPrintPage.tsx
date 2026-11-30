import { Link, useParams } from 'react-router-dom';
import { useApiData } from '../../hooks/useApi';
import { formatDate, formatDateTime, label } from '../../lib/format';
import type { LibrarySettings, Loan } from '../../lib/types';
import { Alert, Loading } from '../../components/ui';

export function LoanPrintPage() {
  const { id } = useParams();
  const { data: loan, loading, error } = useApiData<Loan>(id ? `/loans/${id}` : null);
  const { data: settings } = useApiData<LibrarySettings>('/settings');

  return (
    <div className="print-page">
      <div className="print-controls no-print">
        <Link className="button-link secondary" to="/admin/peminjaman">← Kembali</Link>
        <button type="button" onClick={() => window.print()} disabled={!loan}>Cetak bukti</button>
      </div>

      {loading && <Loading text="Memuat bukti transaksi..." />}
      {error && <Alert kind="danger">{error}</Alert>}

      {loan && (
        <article className="print-document">
          <header className="print-head">
            <span className="eyebrow">{settings?.libraryName ?? 'Perpustakaan'}</span>
            <h1>Bukti Transaksi Peminjaman</h1>
            <p>
              {settings?.libraryAddress ? `${settings.libraryAddress} · ` : ''}
              {settings?.libraryPhone ?? ''}
            </p>
          </header>

          <dl className="detail-list">
            <div><dt>Kode transaksi</dt><dd>{loan.transactionCode}</dd></div>
            <div><dt>Tanggal pinjam</dt><dd>{formatDateTime(loan.borrowedAt)}</dd></div>
            <div><dt>Nama anggota</dt><dd>{loan.member.user.name} ({loan.member.memberNumber})</dd></div>
            <div><dt>Status</dt><dd>{label(loan.status)}</dd></div>
            {loan.notes && <div><dt>Catatan</dt><dd>{loan.notes}</dd></div>}
          </dl>

          <h2>Daftar Buku Dipinjam ({loan.items.length} unit)</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Judul Buku</th>
                  <th>Barcode</th>
                  <th>Jatuh Tempo</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loan.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td>{idx + 1}</td>
                    <td>{item.copy.book.title}</td>
                    <td><code>{item.copy.barcode}</code></td>
                    <td>{formatDate(item.dueAt)}</td>
                    <td>{label(item.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="print-foot">
            Dicetak pada {formatDateTime(new Date().toISOString())} · Harap kembalikan buku tepat waktu sebelum tanggal jatuh tempo.
          </footer>
        </article>
      )}
    </div>
  );
}
