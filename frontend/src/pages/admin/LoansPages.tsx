import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApiData, useDebouncedValue } from '../../hooks/useApi';
import { api, errorMessage, qs } from '../../lib/api';
import { daysLate, formatDate, label } from '../../lib/format';
import type { BookCopy, Loan, Member } from '../../lib/types';
import { Alert, Badge, EmptyState, Loading, PageHeader } from '../../components/ui';

function LoanSelect({ id, caption, loans, value, onChange }: { id: string; caption: string; loans: Loan[]; value: number | null; onChange: (id: number | null) => void }) {
  return (
    <div className="field grow">
      <label htmlFor={id}>{caption}</label>
      <select id={id} value={value ?? ''} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}>
        <option value="" disabled>-- Pilih transaksi --</option>
        {loans.map((loan) => (
          <option key={loan.id} value={loan.id}>
            {loan.transactionCode} · {loan.member.user.name} ({loan.member.memberNumber}) · {label(loan.status)}
          </option>
        ))}
      </select>
    </div>
  );
}

function LoanItems({ loan, onChanged }: { loan: Loan; onChanged: () => void }) {
  const [message, setMessage] = useState('');
  const [createdLoanId, setCreatedLoanId] = useState<number | null>(null);
  const [failure, setFailure] = useState('');

  async function renew(itemId: number) {
    setMessage(''); setFailure('');
    try { await api(`/loans/items/${itemId}/renew`, { method: 'POST' }); setMessage('Perpanjangan berhasil.'); onChanged(); }
    catch (error) { setFailure(errorMessage(error)); }
  }

  return (
    <>
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Buku</th><th>Barcode</th><th>Jatuh tempo</th><th>Status</th><th>Perpanjangan</th><th>Aksi</th></tr></thead>
          <tbody>
            {loan.items.map((item) => (
              <tr key={item.id}>
                <td>{item.copy.book.title}</td>
                <td>{item.copy.barcode}</td>
                <td>{formatDate(item.dueAt)}{item.status === 'BORROWED' && daysLate(item.dueAt) > 0 && <small className="block danger-text">Terlambat {daysLate(item.dueAt)} hari</small>}</td>
                <td><Badge value={item.status} /></td>
                <td>{item.renewalCount}x</td>
                <td>{item.status === 'BORROWED' && <button type="button" className="small-button" onClick={() => renew(item.id)}>Perpanjang</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function LoansPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);
  const debouncedSearch = useDebouncedValue(search, 200);
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (debouncedSearch !== q) update({ q: debouncedSearch });
  }, [debouncedSearch]);
  const status = params.get('status') ?? '';
  const pageSize = Number(params.get('pageSize') ?? 10);
  const listPath = `/loans${qs({ q, status, pageSize })}`;
  const { data, loading, error, reload } = useApiData<Loan[]>(listPath);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    if (!data) return;
    if (!selectedId && q) {
      const match = data.find((loan) => loan.transactionCode === q);
      if (match) { setSelectedId(match.id); return; }
    }
    if (selectedId && !data.some((loan) => loan.id === selectedId)) setSelectedId(null);
  }, [data, q, selectedId]);

  function update(next: Record<string, string | number>) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === '' || (key === 'pageSize' && Number(value) === 10)) merged.delete(key);
      else merged.set(key, String(value));
    }
    if (!('page' in next)) merged.delete('page');
    setParams(merged);
  }

  const selectedLoan = data?.find((loan) => loan.id === selectedId) ?? null;

  return (
    <>
      <PageHeader title="Peminjaman" description="Pilih transaksi pada dropdown untuk melihat item, perpanjang masa pinjam, atau lanjut ke pengembalian." actions={<Link className="button-link" to="/admin/peminjaman/buat">Buat peminjaman</Link>} />
      {error && <Alert kind="danger">{error}</Alert>}
      <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); update({ q: search }); }}>
        <LoanSelect id="loan-select" caption="Transaksi peminjaman" loans={data ?? []} value={selectedId} onChange={setSelectedId} />
        <div className="field grow"><label htmlFor="loan-search">Cari</label><input id="loan-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kode transaksi, nomor anggota, nama..." /></div>
        <div className="field"><label htmlFor="loan-status">Status</label>
          <select id="loan-status" value={status} onChange={(event) => update({ status: event.target.value })}>
            <option value="">Semua</option>
            {['ACTIVE', 'PARTIALLY_RETURNED', 'COMPLETED', 'CANCELLED'].map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="loan-page-size">Tampilkan</label>
          <select id="loan-page-size" value={pageSize} onChange={(event) => update({ pageSize: Number(event.target.value) })}>
            <option value={5}>5</option><option value={10}>10</option><option value={20}>20</option>
          </select>
        </div>
        <button type="submit">Cari</button>
      </form>
      {loading && <Loading />}
      {!loading && (data ?? []).length === 0 && <EmptyState title="Tidak ada transaksi" description="Ubah kata kunci atau filter status, atau buat peminjaman baru." />}
      {selectedLoan ? (
        <article className="panel">
          <div className="section-heading">
            <div>
              <h2>{selectedLoan.transactionCode} <Badge value={selectedLoan.status} /></h2>
              <p>{selectedLoan.member.user.name} · {selectedLoan.member.memberNumber} · dipinjam {formatDate(selectedLoan.borrowedAt)}</p>
            </div>
            <div className="actions">
              <button type="button" className="secondary small-button" onClick={() => setSelectedId(null)}>Tutup detail</button>
              <Link className="small-button" to={`/admin/peminjaman/${selectedLoan.id}/cetak`}>Cetak bukti</Link>
              {['ACTIVE', 'PARTIALLY_RETURNED'].includes(selectedLoan.status) && <Link className="small-button" to={`/admin/pengembalian?q=${selectedLoan.transactionCode}`}>Kembalikan</Link>}
            </div>
          </div>
          <LoanItems loan={selectedLoan} onChanged={reload} />
        </article>
      ) : (
        !loading && (data ?? []).length > 0 && <EmptyState title="Pilih transaksi" description="Pilih salah satu transaksi pada dropdown untuk melihat detail item." />
      )}
    </>
  );
}

type CopyWithBook = BookCopy & { book: { id: number; title: string; isbn?: string | null } };

export function LoanCreatePage() {
  const [memberSearch, setMemberSearch] = useState('');
  const [copySearch, setCopySearch] = useState('');
  const debouncedMemberSearch = useDebouncedValue(memberSearch, 200);
  const debouncedCopySearch = useDebouncedValue(copySearch, 200);
  const [membersQuery, setMembersQuery] = useState('');
  const [copiesQuery, setCopiesQuery] = useState('');
  useEffect(() => { setMembersQuery(debouncedMemberSearch); }, [debouncedMemberSearch]);
  useEffect(() => { setCopiesQuery(debouncedCopySearch); }, [debouncedCopySearch]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [selectedUnits, setSelectedUnits] = useState<{ copy: CopyWithBook; units: number }[]>([]);
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [createdLoanId, setCreatedLoanId] = useState<number | null>(null);
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const members = useApiData<Member[]>(`/members${qs({ q: membersQuery, status: 'ACTIVE', pageSize: 10 })}`);
  const copies = useApiData<CopyWithBook[]>(`/books/copies${qs({ q: copiesQuery, status: 'AVAILABLE', pageSize: 10 })}`);
  const totalUnits = selectedUnits.reduce((total, item) => total + item.units, 0);

  function changeUnits(copy: CopyWithBook, delta: number) {
    const available = copy.availableQty ?? copy.quantity;
    setSelectedUnits((current) => {
      const existing = current.find((item) => item.copy.id === copy.id);
      const units = Math.min(available, Math.max(0, (existing?.units ?? 0) + delta));
      const remaining = current.filter((item) => item.copy.id !== copy.id);
      return units > 0 ? [...remaining, { copy, units }] : remaining;
    });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedMember || totalUnits === 0) { setFailure('Pilih anggota dan minimal satu unit eksemplar.'); return; }
    setSaving(true); setMessage(''); setCreatedLoanId(null); setFailure('');
    try {
      const copyIds = selectedUnits.flatMap(({ copy, units }) => Array.from({ length: units }, () => copy.id));
      const response = await api<Loan>('/loans', { method: 'POST', body: { memberId: selectedMember.id, copyIds, notes: notes || undefined } });
      setMessage(`Peminjaman ${response.data.transactionCode} berhasil dibuat.`);
      setCreatedLoanId(response.data.id);
      setSelectedUnits([]); setNotes('');
    } catch (error) { setFailure(errorMessage(error)); } finally { setSaving(false); }
  }

  return (
    <>
      <PageHeader title="Buat peminjaman" description="Pilih anggota aktif dan eksemplar yang tersedia. Sistem menghitung jatuh tempo dari pengaturan kebijakan." />
      {message && (
        <Alert kind="success">
          {message}{' '}
          {createdLoanId && <Link to={`/admin/peminjaman/${createdLoanId}/cetak`}>Cetak bukti</Link>}{' '}
          · <Link to="/admin/peminjaman">Buka daftar peminjaman</Link>
        </Alert>
      )}
      {failure && <Alert kind="danger">{failure}</Alert>}
      <form onSubmit={submit}>
        <div className="loan-create-grid">
          <section className="panel">
            <h2>1. Pilih anggota</h2>
            <div className="inline-form">
              <div className="field grow"><label htmlFor="loan-member-search">Cari anggota aktif</label><input id="loan-member-search" value={memberSearch} onChange={(event) => setMemberSearch(event.target.value)} placeholder="Nomor anggota, nama, email..." /></div>
              <button type="button" className="secondary" onClick={() => setMembersQuery(memberSearch)}>Cari</button>
            </div>
            {members.loading && <Loading text="Memuat anggota..." />}
            {!members.loading && members.data?.length === 0 && (
              <EmptyState title="Anggota aktif tidak ditemukan" description="Coba ubah kata kunci pencarian anggota." />
            )}
            {members.data && members.data.length > 0 && (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Nomor Anggota</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.data.map((member) => {
                      const isSelected = selectedMember?.id === member.id;
                      return (
                        <tr key={member.id} className={isSelected ? 'selected-row' : undefined}>
                          <td><strong>{member.user.name}</strong></td>
                          <td><code>{member.memberNumber}</code></td>
                          <td>{member.user.email}</td>
                          <td><Badge value={member.status} /></td>
                          <td className="actions">
                            <button
                              type="button"
                              className={`small ${isSelected ? '' : 'secondary'}`}
                              onClick={() => setSelectedMember(member)}
                            >
                              {isSelected ? 'Dipilih' : 'Pilih'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {selectedMember && <p className="muted">Dipilih: <strong>{selectedMember.user.name}</strong> ({selectedMember.memberNumber})</p>}
        </section>

        <section className="panel">
          <h2>2. Pilih eksemplar tersedia</h2>
          <div className="inline-form">
            <div className="field grow"><label htmlFor="loan-copy-search">Cari barcode atau judul</label><input id="loan-copy-search" value={copySearch} onChange={(event) => setCopySearch(event.target.value)} /></div>
            <button type="button" className="secondary" onClick={() => setCopiesQuery(copySearch)}>Cari</button>
          </div>
          {copies.loading && <Loading text="Memuat eksemplar..." />}
          {!copies.loading && copies.data?.length === 0 && (
            <EmptyState title="Eksemplar tersedia tidak ditemukan" description="Coba ubah kata kunci pencarian barcode atau judul buku." />
          )}
          {copies.data && copies.data.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Judul Buku</th>
                    <th>Barcode</th>
                    <th>Lokasi Rak</th>
                    <th>Kondisi</th>
                    <th>Tersedia</th>
                    <th>Jumlah Dipilih</th>
                  </tr>
                </thead>
                <tbody>
                  {copies.data.map((copy) => {
                    const available = copy.availableQty ?? copy.quantity;
                    const units = selectedUnits.find((item) => item.copy.id === copy.id)?.units ?? 0;
                    return (
                      <tr key={copy.id} className={units > 0 ? 'selected-row' : undefined}>
                        <td><strong>{copy.book.title}</strong></td>
                        <td><code>{copy.barcode}</code></td>
                        <td>{copy.shelfLocation || 'Rak belum dicatat'}</td>
                        <td><Badge value={copy.condition} /></td>
                        <td>{available} / {copy.quantity} unit</td>
                        <td>
                          <div className="qty-control">
                            <button type="button" className="secondary small" disabled={units === 0} onClick={() => changeUnits(copy, -1)} aria-label={`Kurangi unit ${copy.barcode}`}>−</button>
                            <span>{units} dipilih</span>
                            <button type="button" className="secondary small" disabled={units >= available} onClick={() => changeUnits(copy, 1)} aria-label={`Tambah unit ${copy.barcode}`}>+</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted">{totalUnits} unit dari {selectedUnits.length} barcode dipilih.</p>
        </section>
        </div>

        <section className="panel">
          <h2>3. Konfirmasi</h2>
          <div className="confirmation-summary">
            <div>
              <span>Anggota</span>
              <strong>{selectedMember ? `${selectedMember.user.name} (${selectedMember.memberNumber})` : 'Belum dipilih'}</strong>
            </div>
            <div>
              <span>Total unit</span>
              <strong>{totalUnits} unit</strong>
            </div>
          </div>
          {selectedUnits.length > 0 ? (
            <div className="table-wrap compact-table">
              <table className="table">
                <thead>
                  <tr>
                    <th>Judul Buku</th>
                    <th>Barcode</th>
                    <th>Jumlah</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedUnits.map(({ copy, units }) => (
                    <tr key={copy.id}>
                      <td><strong>{copy.book.title}</strong></td>
                      <td><code>{copy.barcode}</code></td>
                      <td>{units} unit</td>
                      <td className="actions">
                        <button type="button" className="secondary small" onClick={() => changeUnits(copy, -units)}>Hapus</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted">Belum ada eksemplar yang dipilih.</p>
          )}
          <div className="field"><label htmlFor="loan-notes">Catatan (opsional)</label><textarea id="loan-notes" rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
          <button type="submit" disabled={saving || !selectedMember || totalUnits === 0}>{saving ? 'Memproses...' : 'Buat peminjaman'}</button>
        </section>
      </form>
    </>
  );
}

export function ReturnsPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? 'RETURNABLE';
  const pageSize = Number(params.get('pageSize') ?? 10);
  const [search, setSearch] = useState(q);
  const debouncedSearch = useDebouncedValue(search, 200);
  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (debouncedSearch !== q) update({ q: debouncedSearch });
  }, [debouncedSearch]);
  const statuses = status === 'RETURNABLE' ? 'ACTIVE,PARTIALLY_RETURNED' : status;
  const listPath = `/loans${qs({ statuses, q, pageSize })}`;
  const { data: loans, loading, error, reload } = useApiData<Loan[]>(listPath);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selections, setSelections] = useState<Record<number, string>>({});
  const [message, setMessage] = useState('');
  const [createdLoanId, setCreatedLoanId] = useState<number | null>(null);
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => setSelections({}), [selectedId]);
  useEffect(() => {
    if (!loans) return;
    if (!selectedId && q) {
      const match = loans.find((loan) => loan.transactionCode === q);
      if (match) { setSelectedId(match.id); return; }
    }
    if (selectedId && !loans.some((loan) => loan.id === selectedId)) setSelectedId(null);
  }, [loans, q, selectedId]);

  function update(next: Record<string, string | number>) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === '' || (key === 'status' && value === 'RETURNABLE') || (key === 'pageSize' && Number(value) === 10)) merged.delete(key);
      else merged.set(key, String(value));
    }
    if (!('page' in next)) merged.delete('page');
    setParams(merged);
  }

  async function submit(loan: Loan) {
    const items = loan.items.filter((item) => item.status === 'BORROWED' && selections[item.id]);
    if (items.length === 0) { setFailure('Pilih minimal satu item dan kondisinya.'); return; }
    setBusy(loan.id); setMessage(''); setFailure('');
    try {
      await api(`/loans/${loan.id}/returns`, { method: 'POST', body: { items: items.map((item) => ({ loanItemId: item.id, condition: selections[item.id] })) } });
      setMessage(`Pengembalian untuk ${loan.transactionCode} berhasil dicatat.`);
      setSelections({});
      reload();
    } catch (err) { setFailure(errorMessage(err)); } finally { setBusy(null); }
  }

  const selectedLoan = loans?.find((loan) => loan.id === selectedId) ?? null;

  return (
    <>
      <PageHeader title="Pengembalian" description="Pilih transaksi pada dropdown untuk mencatat pengembalian dan kondisi buku." />
      {message && <Alert kind="success">{message}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}
      <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); update({ q: search }); }}>
        <LoanSelect id="return-select" caption="Transaksi pengembalian" loans={loans ?? []} value={selectedId} onChange={setSelectedId} />
        <div className="field grow"><label htmlFor="return-search">Cari transaksi atau anggota</label><input id="return-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kode transaksi, nomor anggota, barcode..." /></div>
        <div className="field"><label htmlFor="return-status">Status</label>
          <select id="return-status" value={status} onChange={(event) => update({ status: event.target.value })}>
            <option value="RETURNABLE">Aktif + sebagian kembali</option>
            <option value="ACTIVE">Aktif</option>
            <option value="PARTIALLY_RETURNED">Sebagian kembali</option>
          </select>
        </div>
        <div className="field"><label htmlFor="return-page-size">Tampilkan</label>
          <select id="return-page-size" value={pageSize} onChange={(event) => update({ pageSize: Number(event.target.value) })}>
            <option value={5}>5</option><option value={10}>10</option><option value={20}>20</option>
          </select>
        </div>
        <button type="submit">Cari</button>
      </form>
      {loading && <Loading />}
      {!loading && (loans ?? []).length === 0 && <EmptyState title="Tidak ada peminjaman" description="Coba kata kunci atau filter status lain." />}
      {selectedLoan ? (
        <div className="loan-card-list">
          <section className="panel">
            <div className="section-heading">
              <div><h2>{selectedLoan.transactionCode} <Badge value={selectedLoan.status} /></h2><p>{selectedLoan.member.user.name} · {selectedLoan.member.memberNumber} · {formatDate(selectedLoan.borrowedAt)}</p></div>
              <button type="button" onClick={() => submit(selectedLoan)} disabled={busy === selectedLoan.id}>{busy === selectedLoan.id ? 'Memproses...' : 'Catat pengembalian'}</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Pilih</th><th>Buku</th><th>Jatuh tempo</th><th>Denda estimasi</th><th>Kondisi kembali</th></tr></thead>
                <tbody>
                  {selectedLoan.items.filter((item) => item.status === 'BORROWED').map((item) => (
                    <tr key={item.id}>
                      <td><input type="checkbox" aria-label={`Pilih ${item.copy.barcode}`} checked={Boolean(selections[item.id])} onChange={(event) => setSelections((current) => {
                        const next = { ...current };
                        if (event.target.checked) next[item.id] = 'GOOD'; else delete next[item.id];
                        return next;
                      })} /></td>
                      <td>{item.copy.book.title}<small className="block">{item.copy.barcode}</small></td>
                      <td>{formatDate(item.dueAt)}{daysLate(item.dueAt) > 0 && <small className="block danger-text">{daysLate(item.dueAt)} hari terlambat</small>}</td>
                      <td>{daysLate(item.dueAt) > 0 ? `${daysLate(item.dueAt)} × tarif harian` : '—'}</td>
                      <td>
                        <select aria-label={`Kondisi ${item.copy.barcode}`} value={selections[item.id] ?? 'GOOD'} onChange={(event) => setSelections((current) => ({ ...current, [item.id]: event.target.value }))}>
                          <option value="GOOD">Baik</option><option value="MINOR_DAMAGE">Rusak ringan</option><option value="MAJOR_DAMAGE">Rusak berat</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        !loading && (loans ?? []).length > 0 && <EmptyState title="Pilih transaksi" description="Pilih salah satu transaksi pada dropdown untuk mencatat pengembalian." />
      )}
    </>
  );
}
