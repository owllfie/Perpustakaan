import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApi';
import { api, clientMeta, errorMessage, slicePage } from '../../lib/api';
import { formatDate, label, money } from '../../lib/format';
import type { Fine } from '../../lib/types';
import { Alert, Badge, EmptyState, Loading, Modal, PageHeader, Pagination, RowActions, StatCard } from '../../components/ui';

export function FinesPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApiData<Fine[]>('/fines');
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [detail, setDetail] = useState<Fine | null>(null);
  const [editing, setEditing] = useState<Fine | null>(null);
  const [page, setPage] = useState(1);
  const visible = (data ?? []).filter((fine) => !status || fine.status === status);
  const unpaid = (data ?? []).filter((fine) => fine.status === 'UNPAID').reduce((sum, fine) => sum + fine.amount, 0);
  const paid = (data ?? []).filter((fine) => fine.status === 'PAID').reduce((sum, fine) => sum + fine.amount, 0);
  const waived = (data ?? []).filter((fine) => fine.status === 'WAIVED').reduce((sum, fine) => sum + fine.amount, 0);

  async function processFine(id: number, action: 'pay' | 'waive') {
    setBusy(id); setMessage(''); setFailure('');
    try {
      const response = await api(`/fines/${id}/${action}`, { method: 'POST', body: action === 'pay' ? { paymentMethod: 'CASH' } : { notes: 'Dibebaskan oleh admin.' } });
      setMessage(response.message);
      setDetail(null); setEditing(null);
      reload();
    } catch (error) { setFailure(errorMessage(error)); } finally { setBusy(null); }
  }

  function fineInfo(fine: Fine) {
    return (
      <div className="detail-list">
        <div><dt>Anggota</dt><dd>{fine.member?.user.name ?? '—'} ({fine.member?.memberNumber ?? '—'})</dd></div>
        <div><dt>Buku</dt><dd>{fine.loanItem?.copy?.book.title ?? '—'} <small className="block">{fine.loanItem?.copy?.barcode}</small></dd></div>
        <div><dt>Alasan</dt><dd>{label(fine.reason)}</dd></div>
        <div><dt>Nominal</dt><dd>{money(fine.amount)}</dd></div>
        <div><dt>Status</dt><dd><Badge value={fine.status} /></dd></div>
        <div><dt>Dibuat</dt><dd>{formatDate(fine.createdAt)}</dd></div>
        <div><dt>Dibayar</dt><dd>{fine.paidAt ? formatDate(fine.paidAt) : '—'}</dd></div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Denda" description="Periksa rincian denda, catat pembayaran, atau bebaskan denda sesuai kewenangan." />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}
      <section className="stats-grid">
        <StatCard value={money(unpaid)} label="Belum dibayar" hint="Perlu ditindaklanjuti" icon="💰" tone="amber" />
        <StatCard value={money(paid)} label="Sudah dibayar" hint="Lunas" icon="✅" tone="green" />
        <StatCard value={money(waived)} label="Dibebaskan" hint="Dispensasi admin" icon="🕊️" tone="violet" />
      </section>
      <form className="filter-bar">
        <div className="field"><label htmlFor="fine-status">Status</label>
          <select id="fine-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">Semua</option><option value="UNPAID">Belum dibayar</option><option value="PAID">Lunas</option><option value="WAIVED">Dibebaskan</option>
          </select>
        </div>
      </form>
      {loading && <Loading />}
      {!loading && visible.length === 0 && <EmptyState title="Tidak ada denda" description="Denda akan muncul dari pengembalian yang terlambat atau rusak." />}
      {visible.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Anggota</th><th>Buku</th><th>Alasan</th><th>Nominal</th><th>Status</th><th>Dibuat</th><th>Aksi</th></tr></thead>
            <tbody>
              {slicePage(visible, page).map((fine) => (
                <tr key={fine.id}>
                  <td>{fine.member?.user.name ?? '—'}<small className="block">{fine.member?.memberNumber}</small></td>
                  <td>{fine.loanItem?.copy?.book.title ?? '—'}<small className="block">{fine.loanItem?.copy?.barcode}</small></td>
                  <td>{label(fine.reason)}</td>
                  <td>{money(fine.amount)}</td>
                  <td><Badge value={fine.status} /></td>
                  <td>{formatDate(fine.createdAt)}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => setDetail(fine)}
                      onEdit={fine.status === 'UNPAID' ? () => setEditing(fine) : undefined}
                      editLabel="Kelola"
                      busy={busy === fine.id}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={clientMeta(visible.length, page)} onPage={setPage} />

      <Modal open={detail !== null} title={`Detail denda #${detail?.id ?? ''}`} onClose={() => setDetail(null)}>
        {detail && fineInfo(detail)}
      </Modal>
      <Modal open={editing !== null} title={`Kelola denda #${editing?.id ?? ''}`} onClose={() => setEditing(null)}>
        {editing && <>
          {fineInfo(editing)}
          <div className="form-actions">
            {editing.status === 'UNPAID' && <button type="button" disabled={busy === editing.id} onClick={() => processFine(editing.id, 'pay')}>Catat bayar</button>}
            {editing.status === 'UNPAID' && user?.role === 'ADMIN' && <button type="button" className="secondary" disabled={busy === editing.id} onClick={() => processFine(editing.id, 'waive')}>Bebaskan</button>}
          </div>
        </>}
      </Modal>
    </>
  );
}
