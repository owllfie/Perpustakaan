import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api, errorMessage } from '../../lib/api';
import { Alert, Badge, PageHeader } from '../../components/ui';

export function AccountPage() {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage('');
    setFailure('');
    if (newPassword !== confirmPassword) {
      setFailure('Konfirmasi password baru tidak cocok.');
      return;
    }
    setSaving(true);
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setMessage('Password berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setFailure(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Akun saya"
        description="Informasi akun staf yang sedang aktif dan pengaturan keamanan password."
      />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}

      <div className="split">
        <article className="panel">
          <h2>Informasi akun</h2>
          <dl className="detail-list compact">
            <div><dt>Nama</dt><dd>{user?.name ?? '—'}</dd></div>
            <div><dt>Email</dt><dd>{user?.email ?? '—'}</dd></div>
            <div><dt>Peran</dt><dd><Badge value={user?.role} /></dd></div>
          </dl>
        </article>

        <form className="panel" onSubmit={submit}>
          <h2>Ubah password</h2>
          <div className="field">
            <label htmlFor="staff-current-password">Password saat ini</label>
            <input
              id="staff-current-password"
              type="password"
              minLength={8}
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="staff-new-password">Password baru</label>
            <input
              id="staff-new-password"
              type="password"
              minLength={8}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="staff-confirm-password">Konfirmasi password baru</label>
            <input
              id="staff-confirm-password"
              type="password"
              minLength={8}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
            />
          </div>
          <button type="submit" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Ubah password'}
          </button>
        </form>
      </div>
    </>
  );
}
