import { useState } from 'react';
import { useApiData } from '../../hooks/useApi';
import { qs } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { AuditLog } from '../../lib/types';
import { Alert, EmptyState, Loading, Modal, PageHeader, Pagination, RowActions } from '../../components/ui';

export function AuditLogPage() {
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const { data, meta, loading, error } = useApiData<AuditLog[]>(`/audit-logs${qs({ action, entityType, page, pageSize: 10 })}`);

  return (
    <>
      <PageHeader title="Audit log" description="Catatan aktivitas penting yang bersifat append-only. Tidak tersedia fungsi penghapusan." />
      {error && <Alert kind="danger">{error}</Alert>}
      <form className="filter-bar" onSubmit={(event) => event.preventDefault()}>
        <div className="field"><label htmlFor="audit-action">Aksi</label><input id="audit-action" value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }} placeholder="Contoh: LOAN_CREATED" /></div>
        <div className="field"><label htmlFor="audit-entity">Tipe entitas</label><input id="audit-entity" value={entityType} onChange={(event) => { setEntityType(event.target.value); setPage(1); }} placeholder="Contoh: BOOK" /></div>
      </form>
      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Belum ada aktivitas" description="Audit log akan terisi setelah operasi penting dilakukan." />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Entitas</th><th>Deskripsi</th><th>Aksi</th></tr></thead>
            <tbody>
              {data.map((log) => (
                <tr key={log.id}>
                  <td>{formatDateTime(log.createdAt)}</td>
                  <td>{log.user?.name ?? 'Sistem'}<small className="block">{log.user?.email}</small></td>
                  <td><code>{log.action}</code></td>
                  <td>{log.entityType}{log.entityId ? ` #${log.entityId}` : ''}</td>
                  <td>{log.description}</td>
                  <td className="actions"><RowActions onDetail={() => setDetail(log)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={meta} onPage={setPage} />
      <Modal open={detail !== null} title={`Detail audit #${detail?.id ?? ''}`} onClose={() => setDetail(null)}>
        {detail && (
          <div className="detail-list">
            <div><dt>Waktu</dt><dd>{formatDateTime(detail.createdAt)}</dd></div>
            <div><dt>Pelaku</dt><dd>{detail.user?.name ?? 'Sistem'} <small className="block">{detail.user?.email}</small></dd></div>
            <div><dt>Aksi</dt><dd><code>{detail.action}</code></dd></div>
            <div><dt>Entitas</dt><dd>{detail.entityType}{detail.entityId ? ` #${detail.entityId}` : ''}</dd></div>
            <div><dt>Deskripsi</dt><dd>{detail.description}</dd></div>
          </div>
        )}
      </Modal>
    </>
  );
}
