import { useState } from 'react';
import { useApiData } from '../../hooks/useApi';
import { api, clientMeta, errorMessage, slicePage } from '../../lib/api';
import { formatDate, label } from '../../lib/format';
import type { Reservation } from '../../lib/types';
import { Alert, Badge, ConfirmDialog, EmptyState, Loading, Modal, PageHeader, Pagination, RowActions } from '../../components/ui';

type ReservationAction = 'ready' | 'complete' | 'cancel';

export function ReservationsPage() {
  const { data, loading, error, reload } = useApiData<Reservation[]>('/reservations');
  const [status, setStatus] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [detail, setDetail] = useState<Reservation | null>(null);
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [cancelling, setCancelling] = useState<Reservation | null>(null);
  const [page, setPage] = useState(1);
  const visible = (data ?? []).filter((item) => !status || item.status === status);
  const cancellable = (item: Reservation) => ['WAITING', 'READY'].includes(item.status);

  async function action(id: number, actionName: ReservationAction) {
    setBusy(id); setMessage(''); setFailure('');
    try {
      const response = await api(`/reservations/${id}/${actionName}`, { method: actionName === 'cancel' ? 'PATCH' : 'POST' });
      setMessage(response.message);
      setDetail(null); setEditing(null); setCancelling(null);
      reload();
    } catch (error) { setFailure(errorMessage(error)); } finally { setBusy(null); }
  }

  function reservationInfo(item: Reservation) {
    return (
      <div className="detail-list">
        <div><dt>Kode</dt><dd>{item.reservationCode}</dd></div>
        <div><dt>Buku</dt><dd>{item.book?.title ?? '—'}</dd></div>
        <div><dt>Anggota</dt><dd>{item.member?.user.name ?? '—'} ({item.member?.memberNumber ?? '—'})</dd></div>
        <div><dt>Antrean</dt><dd>#{item.queueNumber}</dd></div>
        <div><dt>Status</dt><dd><Badge value={item.status} /></dd></div>
        <div><dt>Direservasi</dt><dd>{formatDate(item.reservedAt)}</dd></div>
        <div><dt>Batas ambil</dt><dd>{item.expiresAt ? formatDate(item.expiresAt) : '—'}</dd></div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Reservasi" description="Kelola antrean reservasi, tandai kesiapan, dan selesaikan pengambilan buku." />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}
      <form className="filter-bar">
        <div className="field"><label htmlFor="reservation-status">Status</label>
          <select id="reservation-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">Semua</option>
            {['WAITING', 'READY', 'COMPLETED', 'CANCELLED', 'EXPIRED'].map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </div>
      </form>
      {loading && <Loading />}
      {!loading && visible.length === 0 && <EmptyState title="Tidak ada reservasi" description="Reservasi dibuat oleh anggota dari halaman detail buku." />}
      {visible.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Kode</th><th>Buku</th><th>Anggota</th><th>Antrean</th><th>Status</th><th>Direservasi</th><th>Batas ambil</th><th>Aksi</th></tr></thead>
            <tbody>
              {slicePage(visible, page).map((reservation) => (
                <tr key={reservation.id}>
                  <td>{reservation.reservationCode}</td>
                  <td>{reservation.book?.title}</td>
                  <td>{reservation.member?.user.name}<small className="block">{reservation.member?.memberNumber}</small></td>
                  <td>#{reservation.queueNumber}</td>
                  <td><Badge value={reservation.status} /></td>
                  <td>{formatDate(reservation.reservedAt)}</td>
                  <td>{reservation.expiresAt ? formatDate(reservation.expiresAt) : '—'}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => setDetail(reservation)}
                      onEdit={() => setEditing(reservation)}
                      onDelete={cancellable(reservation) ? () => setCancelling(reservation) : undefined}
                      deleteLabel="Batalkan"
                      editLabel="Kelola"
                      busy={busy === reservation.id}
                    />
                    {reservation.status === 'WAITING' && <button type="button" className="secondary small" disabled={busy === reservation.id} onClick={() => action(reservation.id, 'ready')}>Siap</button>}
                    {reservation.status === 'READY' && <button type="button" className="secondary small" disabled={busy === reservation.id} onClick={() => action(reservation.id, 'complete')}>Selesai</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={clientMeta(visible.length, page)} onPage={setPage} />

      <Modal open={detail !== null} title={`Detail ${detail?.reservationCode ?? ''}`} onClose={() => setDetail(null)}>
        {detail && reservationInfo(detail)}
      </Modal>
      <Modal open={editing !== null} title={`Kelola ${editing?.reservationCode ?? ''}`} onClose={() => setEditing(null)}>
        {editing && <>
          {reservationInfo(editing)}
          <div className="form-actions">
            {editing.status === 'WAITING' && <button type="button" disabled={busy === editing.id} onClick={() => action(editing.id, 'ready')}>Tandai siap</button>}
            {editing.status === 'READY' && <button type="button" disabled={busy === editing.id} onClick={() => action(editing.id, 'complete')}>Selesaikan</button>}
            {cancellable(editing) && <button type="button" className="danger" disabled={busy === editing.id} onClick={() => { setCancelling(editing); setEditing(null); }}>Batalkan reservasi</button>}
            {!cancellable(editing) && <p className="muted">Status akhir tidak dapat diubah.</p>}
          </div>
        </>}
      </Modal>
      <ConfirmDialog
        open={cancelling !== null}
        title="Batalkan reservasi"
        message={`Batalkan reservasi ${cancelling?.reservationCode ?? ''}? Antrean ini tidak dapat dikembalikan.`}
        confirmLabel="Batalkan"
        busy={busy !== null}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancelling && action(cancelling.id, 'cancel')}
      />
    </>
  );
}
