import { useCallback, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApi';
import { api, clientMeta, errorMessage, slicePage } from '../../lib/api';
import { formatDate, formatDateTime } from '../../lib/format';
import type { StaffUser } from '../../lib/types';
import {
  Alert,
  Badge,
  ConfirmDialog,
  EmptyState,
  Field,
  Loading,
  Modal,
  PageHeader,
  Pagination,
  RowActions,
} from '../../components/ui';

export function StaffPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApiData<StaffUser[]>('/users');

  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(null);
  const [editing, setEditing] = useState<StaffUser | null>(null);
  const [detail, setDetail] = useState<StaffUser | null>(null);
  const [deleting, setDeleting] = useState<StaffUser | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('PETUGAS');
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [page, setPage] = useState(1);

  const closeForm = useCallback(() => {
    if (busy) return;
    setFormMode(null);
    setEditing(null);
  }, [busy]);

  function resetForm() {
    setFormMode(null);
    setEditing(null);
    setName(''); setEmail(''); setPassword(''); setRole('PETUGAS');
  }

  function openAdd() {
    setMessage(''); setFailure('');
    resetForm();
    setFormMode('add');
  }

  function startEdit(staff: StaffUser) {
    setMessage(''); setFailure('');
    setDetail(null);
    setFormMode('edit');
    setEditing(staff);
    setName(staff.name);
    setEmail(staff.email);
    setRole(staff.role);
    setPassword('');
  }

  function requestDelete(staff: StaffUser) {
    setMessage(''); setFailure('');
    if (staff.id === user?.id) {
      setFailure('Akun Anda sendiri tidak dapat dihapus. Nonaktifkan atau hapus akun staf lain bila diperlukan.');
      return;
    }
    setDetail(null);
    setDeleting(staff);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(''); setFailure(''); setBusy(true);
    try {
      const body = editing
        ? { name, email, role, ...(password ? { password } : {}) }
        : { name, email, role, password };
      const response = await api(editing ? `/users/${editing.id}` : '/users/staff', { method: editing ? 'PATCH' : 'POST', body });
      setMessage(response.message);
      resetForm();
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function removeStaff() {
    if (!deleting) return;
    setMessage(''); setFailure(''); setBusy(true);
    try {
      const response = await api(`/users/${deleting.id}`, { method: 'DELETE' });
      setMessage(response.message || 'Akun staf dihapus.');
      setDeleting(null);
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(staff: StaffUser) {
    setMessage(''); setFailure(''); setBusyId(staff.id);
    try {
      await api(`/users/${staff.id}/status`, { method: 'PATCH', body: { isActive: !staff.isActive } });
      setMessage(`Status akun ${staff.email} diperbarui.`);
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  const isSelf = editing?.id === user?.id;
  const roleLocked = isSelf || busy;

  return (
    <>
      <PageHeader
        title="Pengguna staf"
        description="Kelola akun admin dan petugas. Hanya admin yang dapat mengakses halaman ini."
        actions={<button type="button" onClick={openAdd}>Tambah staf</button>}
      />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}

      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Belum ada akun staf" />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nama</th><th>Email</th><th>Role</th><th>Status</th><th>Login terakhir</th><th>Aksi</th></tr></thead>
            <tbody>
              {slicePage(data, page).map((staff) => (
                <tr key={staff.id}>
                  <td>{staff.name}{staff.id === user?.id && <small className="block">Akun Anda</small>}</td>
                  <td>{staff.email}</td>
                  <td><Badge value={staff.role} /></td>
                  <td><span className={`badge badge-${staff.isActive ? 'success' : 'danger'}`}>{staff.isActive ? 'Aktif' : 'Nonaktif'}</span></td>
                  <td>{formatDateTime(staff.lastLoginAt)}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => { setMessage(''); setFailure(''); setDetail(staff); }}
                      onEdit={() => startEdit(staff)}
                      onDelete={() => requestDelete(staff)}
                      busy={busy || busyId === staff.id}
                    />
                    {staff.id !== user?.id && (
                      <button
                        type="button"
                        className="small-button secondary"
                        disabled={busy || busyId === staff.id}
                        onClick={() => toggleActive(staff)}
                      >
                        {staff.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={clientMeta(data?.length ?? 0, page)} onPage={setPage} />

      <Modal open={formMode !== null} title={editing ? `Ubah ${editing.name}` : 'Tambah staf'} onClose={closeForm}>
        <form onSubmit={submit}>
          <div className="form-grid">
            <Field label="Nama *" htmlFor="staff-form-name">
              <input id="staff-form-name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Field label="Email *" htmlFor="staff-form-email" hint={isSelf ? 'Email akun sendiri tidak dapat diubah dari sesi ini.' : undefined}>
              <input id="staff-form-email" type="email" required disabled={isSelf} value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
            <Field label="Role" htmlFor="staff-form-role" hint={isSelf ? 'Role akun sendiri tidak dapat diturunkan dari sesi ini.' : undefined}>
              <select id="staff-form-role" value={role} disabled={roleLocked} onChange={(event) => setRole(event.target.value)}>
                <option value="PETUGAS">Petugas</option>
                <option value="ADMIN">Admin</option>
              </select>
            </Field>
            <Field label={editing ? 'Password baru (opsional)' : 'Password *'} htmlFor="staff-form-password" hint="Minimal 8 karakter.">
              <input id="staff-form-password" type="password" minLength={8} required={!editing} value={password} onChange={(event) => setPassword(event.target.value)} />
            </Field>
          </div>
          <div className="form-actions">
            <button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Buat akun staf'}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={busy}>Batal</button>
          </div>
        </form>
      </Modal>

      <Modal open={detail !== null} title="Detail staf" onClose={() => setDetail(null)}>
        {detail && (
          <>
            <dl className="detail-list compact">
              <div><dt>Nama</dt><dd>{detail.name}{detail.id === user?.id && <small className="block">Akun Anda</small>}</dd></div>
              <div><dt>Email</dt><dd>{detail.email}</dd></div>
              <div><dt>Role</dt><dd><Badge value={detail.role} /></dd></div>
              <div><dt>Status</dt><dd>{detail.isActive ? 'Aktif' : 'Nonaktif'}</dd></div>
              <div><dt>Login terakhir</dt><dd>{formatDateTime(detail.lastLoginAt)}</dd></div>
              <div><dt>Dibuat</dt><dd>{formatDate(detail.createdAt)}</dd></div>
            </dl>
            {detail.id === user?.id && <p className="muted small">Akun Anda sendiri tidak dapat dihapus dari sesi ini.</p>}
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Hapus akun staf"
        message={deleting ? <>Akun <strong>{deleting.name}</strong> ({deleting.email}) akan dihapus dari daftar pengguna staf. Tindakan ini tidak dapat dibatalkan.</> : ''}
        confirmLabel="Hapus akun"
        busy={busy}
        onConfirm={removeStaff}
        onClose={() => { if (!busy) setDeleting(null); }}
      />
    </>
  );
}
