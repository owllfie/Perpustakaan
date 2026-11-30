import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApiData } from '../../hooks/useApi';
import { api, errorMessage } from '../../lib/api';
import type { LibrarySettings } from '../../lib/types';
import { Alert, Loading, PageHeader } from '../../components/ui';

export function SettingsPage() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApiData<LibrarySettings>('/settings');
  const [form, setForm] = useState<LibrarySettings | null>(null);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const current = form ?? data;

  function update<K extends keyof LibrarySettings>(key: K, value: LibrarySettings[K]) {
    if (!current) return;
    setForm({ ...current, [key]: value });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!current) return;
    setSaving(true); setMessage(''); setFailure('');
    try {
      const { id: _id, ...payload } = current;
      await api('/settings', { method: 'PATCH', body: payload });
      setMessage('Pengaturan berhasil disimpan.');
      setForm(null);
      reload();
    } catch (error) { setFailure(errorMessage(error)); } finally { setSaving(false); }
  }

  return (
    <>
      <PageHeader title="Pengaturan perpustakaan" description="Kebijakan peminjaman, denda, reservasi, dan identitas perpustakaan." />
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {user?.role !== 'ADMIN' && <Alert kind="info">Hanya admin yang dapat mengubah pengaturan. Anda dapat melihat nilai kebijakan yang berlaku.</Alert>}
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {current && (
        <form className="panel" onSubmit={submit}>
          <h2>Identitas perpustakaan</h2>
          <div className="form-grid">
            <div className="field"><label htmlFor="settings-name">Nama perpustakaan</label><input id="settings-name" required value={current.libraryName} onChange={(event) => update('libraryName', event.target.value)} /></div>
            <div className="field"><label htmlFor="settings-phone">Telepon</label><input id="settings-phone" value={current.libraryPhone ?? ''} onChange={(event) => update('libraryPhone', event.target.value)} /></div>
            <div className="field"><label htmlFor="settings-email">Email</label><input id="settings-email" type="email" value={current.libraryEmail ?? ''} onChange={(event) => update('libraryEmail', event.target.value)} /></div>
          </div>
          <div className="field"><label htmlFor="settings-address">Alamat</label><textarea id="settings-address" rows={2} value={current.libraryAddress ?? ''} onChange={(event) => update('libraryAddress', event.target.value)} /></div>

          <h2>Kebijakan layanan</h2>
          <div className="form-grid">
            <div className="field"><label htmlFor="settings-loan-days">Lama peminjaman (hari)</label><input id="settings-loan-days" type="number" min="1" max="365" value={current.loanDurationDays} onChange={(event) => update('loanDurationDays', Number(event.target.value))} /></div>
            <div className="field"><label htmlFor="settings-max-loans">Maksimum pinjaman aktif</label><input id="settings-max-loans" type="number" min="1" max="100" value={current.maxActiveLoans} onChange={(event) => update('maxActiveLoans', Number(event.target.value))} /></div>
            <div className="field"><label htmlFor="settings-fine">Denda per hari (Rp)</label><input id="settings-fine" type="number" min="0" value={current.finePerDay} onChange={(event) => update('finePerDay', Number(event.target.value))} /></div>
            <div className="field"><label htmlFor="settings-renewals">Maksimum perpanjangan</label><input id="settings-renewals" type="number" min="0" max="20" value={current.maxRenewals} onChange={(event) => update('maxRenewals', Number(event.target.value))} /></div>
            <div className="field"><label htmlFor="settings-hold">Masa ambil reservasi (hari)</label><input id="settings-hold" type="number" min="1" max="30" value={current.reservationHoldDays} onChange={(event) => update('reservationHoldDays', Number(event.target.value))} /></div>
            <div className="field"><label htmlFor="settings-max-reservations">Maksimum reservasi aktif</label><input id="settings-max-reservations" type="number" min="1" max="100" value={current.maxActiveReservations} onChange={(event) => update('maxActiveReservations', Number(event.target.value))} /></div>
          </div>
          <p className="muted small">Perubahan kebijakan tidak mengubah transaksi lama. Setiap perubahan dicatat pada audit log.</p>
          {user?.role === 'ADMIN' && <button type="submit" disabled={saving}>{saving ? 'Menyimpan...' : 'Simpan pengaturan'}</button>}
        </form>
      )}
    </>
  );
}
