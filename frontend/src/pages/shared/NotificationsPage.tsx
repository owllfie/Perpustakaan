import { useState } from 'react';
import { useApiData } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { Notification } from '../../lib/types';
import { Alert, Badge, EmptyState, Loading, PageHeader } from '../../components/ui';

export function NotificationsPage() {
  const { data, loading, error, reload } = useApiData<Notification[]>('/notifications');
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  const items = (data ?? []).filter((item) => (filter === 'unread' ? !item.readAt : true));
  const unreadCount = (data ?? []).filter((item) => !item.readAt).length;

  async function markRead(id: number) {
    setBusy(true);
    setMessage('');
    setFailure('');
    try {
      await api(`/notifications/${id}/read`, { method: 'PATCH' });
      reload();
    } catch (err) {
      setFailure(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function markAllRead() {
    setBusy(true);
    setMessage('');
    setFailure('');
    try {
      await api('/notifications/read-all', { method: 'PATCH' });
      setMessage('Semua notifikasi telah ditandai dibaca.');
      reload();
    } catch (err) {
      setFailure(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Notifikasi"
        description="Pemberitahuan otomatis seputar peminjaman, pengembalian, reservasi, dan denda."
        actions={
          unreadCount > 0 ? (
            <button type="button" onClick={markAllRead} disabled={busy}>
              Tandai semua dibaca ({unreadCount})
            </button>
          ) : undefined
        }
      />

      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}

      <div className="filter-bar">
        <div className="actions">
          <button
            type="button"
            className={filter === 'all' ? '' : 'secondary'}
            onClick={() => setFilter('all')}
          >
            Semua ({data?.length ?? 0})
          </button>
          <button
            type="button"
            className={filter === 'unread' ? '' : 'secondary'}
            onClick={() => setFilter('unread')}
          >
            Belum dibaca ({unreadCount})
          </button>
        </div>
      </div>

      {loading && <Loading text="Memuat notifikasi..." />}

      {!loading && items.length === 0 && (
        <EmptyState
          title={filter === 'unread' ? 'Tidak ada notifikasi baru' : 'Belum ada notifikasi'}
          description="Notifikasi akan muncul otomatis saat terjadi aktivitas peminjaman, reservasi, atau denda."
        />
      )}

      {items.length > 0 && (
        <ul className="notification-list">
          {items.map((item) => (
            <li key={item.id} className={item.readAt ? 'read' : 'unread'}>
              <div>
                <div className="actions">
                  <Badge value={item.type} />
                  <strong>{item.title}</strong>
                </div>
                <p>{item.message}</p>
                <small>{formatDateTime(item.createdAt)}</small>
              </div>
              {!item.readAt && (
                <button
                  type="button"
                  className="small-button"
                  disabled={busy}
                  onClick={() => markRead(item.id)}
                >
                  Tandai dibaca
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
