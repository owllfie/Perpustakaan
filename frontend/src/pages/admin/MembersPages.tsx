import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApiData, useDebouncedValue } from '../../hooks/useApi';
import { api, clientMeta, errorMessage, qs, slicePage } from '../../lib/api';
import { daysLate, formatDate, inputDate, label, money } from '../../lib/format';
import type { Fine, Loan, Member, Reservation } from '../../lib/types';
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

const emptyForm = {
  name: '',
  email: '',
  password: '',
  memberNumber: '',
  phone: '',
  address: '',
  membershipExpiresAt: '',
};

function expiryPayload(value: string): string | null {
  return value ? new Date(`${value}T23:59:59`).toISOString() : null;
}

export function MembersPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); setQuery(debouncedSearch); }, [debouncedSearch]);
  const { data, meta, loading, error, reload } = useApiData<Member[]>(`/members${qs({ q: query, status, page, pageSize: 10 })}`);

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [detailId, setDetailId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');

  const detail = useApiData<Member>(detailId === null ? null : `/members/${detailId}`);

  const closeForm = useCallback(() => {
    if (busy) return;
    setShowAdd(false);
    setEditing(null);
  }, [busy]);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function openAdd() {
    setMessage(''); setFailure('');
    setForm(emptyForm);
    setEditing(null);
    setShowAdd(true);
  }

  function openEdit(member: Member) {
    setMessage(''); setFailure('');
    setEditing(member);
    setShowAdd(false);
    setForm({
      name: member.user.name,
      email: member.user.email,
      password: '',
      memberNumber: member.memberNumber,
      phone: member.phone ?? '',
      address: member.address ?? '',
      membershipExpiresAt: inputDate(member.membershipExpiresAt),
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(''); setFailure(''); setBusy(true);
    try {
      if (editing) {
        const response = await api(`/members/${editing.id}`, {
          method: 'PATCH',
          body: {
            name: form.name,
            phone: form.phone || null,
            address: form.address || null,
            membershipExpiresAt: expiryPayload(form.membershipExpiresAt),
          },
        });
        setMessage(response.message || 'Profil anggota diperbarui.');
        if (detailId === editing.id) detail.reload();
      } else {
        const response = await api('/members', {
          method: 'POST',
          body: {
            ...form,
            phone: form.phone || null,
            address: form.address || null,
            membershipExpiresAt: expiryPayload(form.membershipExpiresAt),
          },
        });
        setMessage(response.message || 'Anggota berhasil didaftarkan.');
      }
      closeFormAfterSubmit();
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function closeFormAfterSubmit() {
    setShowAdd(false);
    setEditing(null);
  }

  async function removeMember() {
    if (!deleting) return;
    setMessage(''); setFailure(''); setBusy(true);
    try {
      const response = await api(`/members/${deleting.id}`, { method: 'DELETE' });
      setMessage(response.message || 'Anggota berhasil dinonaktifkan.');
      if (detailId === deleting.id) setDetailId(null);
      setDeleting(null);
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Anggota"
        description="Kelola data anggota, status keanggotaan, dan akses akun peminjam."
        actions={<button type="button" onClick={openAdd}>Tambah anggota</button>}
      />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}

      <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
        <div className="field grow"><label htmlFor="member-search">Cari</label><input id="member-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nomor anggota, nama, email, telepon..." /></div>
        <div className="field"><label htmlFor="member-status">Status</label>
          <select id="member-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">Semua</option><option value="ACTIVE">Aktif</option><option value="INACTIVE">Tidak aktif</option><option value="SUSPENDED">Ditangguhkan</option>
          </select>
        </div>
        <button type="submit">Cari</button>
      </form>
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Anggota tidak ditemukan" description="Ubah filter atau daftarkan anggota baru." />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nomor</th><th>Nama</th><th>Kontak</th><th>Status</th><th>Pinjaman</th><th>Denda</th><th>Bergabung</th><th>Aksi</th></tr></thead>
            <tbody>
              {data.map((member) => (
                <tr key={member.id}>
                  <td><Link to={`/admin/anggota/${member.id}`}>{member.memberNumber}</Link></td>
                  <td>{member.user.name}<small className="block">{member.user.isActive ? 'Akun aktif' : 'Akun nonaktif'}</small></td>
                  <td>{member.user.email}<small className="block">{member.phone || 'Tanpa telepon'}</small></td>
                  <td><Badge value={member.status} /></td>
                  <td>{member._count?.loans ?? 0}</td>
                  <td>{member._count?.fines ?? 0}</td>
                  <td>{formatDate(member.joinedAt)}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => { setMessage(''); setFailure(''); setDetailId(member.id); }}
                      onEdit={() => openEdit(member)}
                      onDelete={() => { setMessage(''); setFailure(''); setDeleting(member); }}
                      busy={busy}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={meta} onPage={setPage} />

      <Modal
        open={showAdd || editing !== null}
        title={editing ? `Ubah ${editing.user.name}` : 'Daftarkan anggota baru'}
        onClose={closeForm}
        wide
      >
        <form onSubmit={submit}>
          <div className="form-grid">
            <Field label="Nama lengkap *" htmlFor="member-form-name">
              <input id="member-form-name" required minLength={2} value={form.name} onChange={(event) => update('name', event.target.value)} />
            </Field>
            <Field label="Email *" htmlFor="member-form-email" hint={editing ? 'Email tidak dapat diubah dari halaman ini.' : undefined}>
              <input id="member-form-email" type="email" required={!editing} disabled={editing !== null} value={form.email} onChange={(event) => update('email', event.target.value)} />
            </Field>
            <Field label="Password awal *" htmlFor="member-form-password" hint={editing ? 'Password diatur saat pendaftaran.' : 'Minimal 8 karakter.'}>
              <input id="member-form-password" type="password" minLength={8} required={!editing} disabled={editing !== null} value={form.password} onChange={(event) => update('password', event.target.value)} />
            </Field>
            <Field label="Nomor anggota *" htmlFor="member-form-number" hint={editing ? 'Nomor anggota tidak dapat diubah.' : undefined}>
              <input id="member-form-number" required disabled={editing !== null} value={form.memberNumber} onChange={(event) => update('memberNumber', event.target.value)} />
            </Field>
            <Field label="Telepon" htmlFor="member-form-phone">
              <input id="member-form-phone" value={form.phone} onChange={(event) => update('phone', event.target.value)} />
            </Field>
            <Field label="Masa berlaku" htmlFor="member-form-expires" hint="Kosongkan bila tidak dibatasi.">
              <input id="member-form-expires" type="date" value={form.membershipExpiresAt} onChange={(event) => update('membershipExpiresAt', event.target.value)} />
            </Field>
          </div>
          <Field label="Alamat" htmlFor="member-form-address">
            <textarea id="member-form-address" rows={2} value={form.address} onChange={(event) => update('address', event.target.value)} />
          </Field>
          <div className="form-actions">
            <button type="submit" disabled={busy}>{busy ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Simpan anggota'}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={busy}>Batal</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={detailId !== null}
        title={detail.data ? detail.data.user.name : 'Detail anggota'}
        onClose={() => setDetailId(null)}
      >
        {detail.loading && <Loading text="Memuat detail anggota..." />}
        {!detail.loading && detail.error && <Alert kind="danger">{detail.error}</Alert>}
        {!detail.loading && detail.data && (
          <>
            <dl className="detail-list compact">
              <div><dt>Nomor anggota</dt><dd>{detail.data.memberNumber}</dd></div>
              <div><dt>Email</dt><dd>{detail.data.user.email}</dd></div>
              <div><dt>Telepon</dt><dd>{detail.data.phone || '—'}</dd></div>
              <div><dt>Alamat</dt><dd>{detail.data.address || '—'}</dd></div>
              <div><dt>Status keanggotaan</dt><dd><Badge value={detail.data.status} /></dd></div>
              <div><dt>Status akun</dt><dd>{detail.data.user.isActive ? 'Aktif' : 'Nonaktif'}</dd></div>
              <div><dt>Bergabung</dt><dd>{formatDate(detail.data.joinedAt)}</dd></div>
              <div><dt>Berlaku sampai</dt><dd>{detail.data.membershipExpiresAt ? formatDate(detail.data.membershipExpiresAt) : 'Tidak dibatasi'}</dd></div>
              <div><dt>Jumlah pinjaman</dt><dd>{detail.data._count?.loans ?? 0}</dd></div>
              <div><dt>Jumlah reservasi</dt><dd>{detail.data._count?.reservations ?? 0}</dd></div>
              <div><dt>Jumlah denda</dt><dd>{detail.data._count?.fines ?? 0}</dd></div>
            </dl>
            <p className="muted small">
              Riwayat peminjaman, reservasi, dan denda tersedia pada{' '}
              <Link to={`/admin/anggota/${detail.data.id}`} onClick={() => setDetailId(null)}>halaman detail lengkap</Link>.
            </p>
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Nonaktifkan anggota"
        message={deleting ? (
          <>
            Anggota <strong>{deleting.user.name}</strong> ({deleting.memberNumber}) akan dinonaktifkan. Data dan riwayat transaksinya tetap tersimpan.
          </>
        ) : ''}
        confirmLabel="Hapus anggota"
        busy={busy}
        onConfirm={removeMember}
        onClose={() => { if (!busy) setDeleting(null); }}
      />
    </>
  );
}

export function MemberDetailPage() {
  const { id } = useParams();
  const memberId = Number(id);
  const member = useApiData<Member>(`/members/${memberId}`);
  const loans = useApiData<Loan[]>(`/members/${memberId}/loans`);
  const fines = useApiData<Fine[]>(`/members/${memberId}/fines`);
  const reservations = useApiData<Reservation[]>(`/members/${memberId}/reservations`);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [ready, setReady] = useState(false);
  const [loanPage, setLoanPage] = useState(1);

  if (member.data && !ready) {
    setName(member.data.user.name);
    setPhone(member.data.phone ?? '');
    setAddress(member.data.address ?? '');
    setReady(true);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setMessage(''); setFailure('');
    try {
      await api(`/members/${memberId}`, { method: 'PATCH', body: { name, phone: phone || null, address: address || null } });
      setMessage('Profil anggota diperbarui.');
      member.reload();
    } catch (error) { setFailure(errorMessage(error)); }
  }

  async function changeStatus(next: string) {
    setMessage(''); setFailure('');
    try {
      await api(`/members/${memberId}/status`, { method: 'PATCH', body: { status: next } });
      setMessage('Status keanggotaan diperbarui.');
      member.reload();
    } catch (error) { setFailure(errorMessage(error)); }
  }

  if (member.loading) return <Loading text="Memuat anggota..." />;
  if (member.error) return <Alert kind="danger">{member.error}</Alert>;
  if (!member.data) return <EmptyState title="Anggota tidak ditemukan" action={<Link to="/admin/anggota">Kembali</Link>} />;
  const unpaid = (fines.data ?? []).filter((fine) => fine.status === 'UNPAID').reduce((sum, fine) => sum + fine.amount, 0);

  return (
    <>
      <PageHeader
        title={member.data.user.name}
        description={`${member.data.memberNumber} · ${member.data.user.email}`}
        actions={<Link className="secondary button-link" to="/admin/anggota">Kembali</Link>}
      />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}

      <section className="stats-grid">
        <article className="stat-card"><strong>{loans.data?.length ?? 0}</strong><span>Total transaksi</span></article>
        <article className="stat-card"><strong>{reservations.data?.filter((item) => ['WAITING', 'READY'].includes(item.status)).length ?? 0}</strong><span>Reservasi aktif</span></article>
        <article className="stat-card"><strong>{money(unpaid)}</strong><span>Denda belum dibayar</span></article>
        <article className="stat-card"><strong><Badge value={member.data.status} /></strong><span>Status keanggotaan</span></article>
      </section>

      <div className="split">
        <form className="panel" onSubmit={save}>
          <h2>Data kontak</h2>
          <div className="field"><label htmlFor="edit-member-name">Nama</label><input id="edit-member-name" required value={name} onChange={(event) => setName(event.target.value)} /></div>
          <div className="field"><label htmlFor="edit-member-phone">Telepon</label><input id="edit-member-phone" value={phone} onChange={(event) => setPhone(event.target.value)} /></div>
          <div className="field"><label htmlFor="edit-member-address">Alamat</label><textarea id="edit-member-address" rows={3} value={address} onChange={(event) => setAddress(event.target.value)} /></div>
          <button type="submit">Simpan</button>
        </form>
        <div className="panel">
          <h2>Keanggotaan</h2>
          <dl className="detail-list compact">
            <div><dt>Bergabung</dt><dd>{formatDate(member.data.joinedAt)}</dd></div>
            <div><dt>Berlaku sampai</dt><dd>{member.data.membershipExpiresAt ? formatDate(member.data.membershipExpiresAt) : 'Tidak dibatasi'}</dd></div>
            <div><dt>Status akun</dt><dd>{member.data.user.isActive ? 'Aktif' : 'Nonaktif'}</dd></div>
          </dl>
          <div className="form-actions">
            {['ACTIVE', 'INACTIVE', 'SUSPENDED'].filter((value) => value !== member.data?.status).map((value) => (
              <button key={value} type="button" className="secondary" onClick={() => changeStatus(value)}>Jadikan {label(value)}</button>
            ))}
          </div>
          <p className="muted small">Akun dengan histori transaksi tidak dihapus. Nonaktifkan keanggotaan untuk menghentikan peminjaman baru.</p>
        </div>
      </div>

      <section className="panel">
        <h2>Riwayat peminjaman</h2>
        {loans.loading && <Loading />}
        {loans.data && loans.data.length === 0 && <p className="muted">Belum ada transaksi.</p>}
        {loans.data && loans.data.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Kode</th><th>Dipinjam</th><th>Status</th><th>Buku</th><th>Jatuh tempo</th></tr></thead>
              <tbody>
                {slicePage(loans.data.flatMap((loan) => loan.items.map((item) => ({ loan, item }))), loanPage).map(({ loan, item }) => (
                  <tr key={item.id}>
                    <td>{loan.transactionCode}</td>
                    <td>{formatDate(loan.borrowedAt)}</td>
                    <td><Badge value={item.status} /></td>
                    <td>{item.copy.book.title}<small className="block">{item.copy.barcode}</small></td>
                    <td>{formatDate(item.dueAt)}{item.status === 'BORROWED' && daysLate(item.dueAt) > 0 && <small className="block danger-text">Terlambat {daysLate(item.dueAt)} hari</small>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={clientMeta(loans.data?.reduce((total, loan) => total + loan.items.length, 0) ?? 0, loanPage)} onPage={setLoanPage} />
      </section>

      <div className="split">
        <section className="panel">
          <h2>Reservasi</h2>
          {reservations.data && reservations.data.length === 0 && <p className="muted">Tidak ada reservasi.</p>}
          <ul className="stack-list">
            {reservations.data?.map((item) => (
              <li key={item.id}><strong>{item.book?.title}</strong><span><Badge value={item.status} /> Antrean #{item.queueNumber}</span><small>{formatDate(item.reservedAt)}</small></li>
            ))}
          </ul>
        </section>
        <section className="panel">
          <h2>Denda</h2>
          {fines.data && fines.data.length === 0 && <p className="muted">Tidak ada denda.</p>}
          <ul className="stack-list">
            {fines.data?.map((fine) => (
              <li key={fine.id}><strong>{money(fine.amount)} · {label(fine.reason)}</strong><span><Badge value={fine.status} /></span><small>{formatDate(fine.createdAt)}</small></li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
