import { useState } from 'react';
import { useApiData } from '../../hooks/useApi';
import { api, clientMeta, errorMessage, slicePage } from '../../lib/api';
import type { Author, Category } from '../../lib/types';
import { Alert, ConfirmDialog, EmptyState, Field, Loading, Modal, PageHeader, Pagination, RowActions } from '../../components/ui';

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function AuthorsPage() {
  const { data, loading, error, reload } = useApiData<Author[]>('/authors');
  const [name, setName] = useState('');
  const [biography, setBiography] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [editing, setEditing] = useState<Author | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<Author | null>(null);
  const [deleting, setDeleting] = useState<Author | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [page, setPage] = useState(1);

  function resetForm() {
    setEditing(null); setName(''); setBiography('');
  }

  function openAdd() {
    setMessage(''); setFailure(''); resetForm(); setFormOpen(true);
  }

  function startEdit(author: Author) {
    setMessage(''); setFailure('');
    setEditing(author); setName(author.name); setBiography(author.biography ?? ''); setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false); resetForm();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(''); setFailure(''); setSaving(true);
    try {
      if (editing) await api(`/authors/${editing.id}`, { method: 'PATCH', body: { name, biography: biography || null } });
      else await api('/authors', { method: 'POST', body: { name, biography: biography || null } });
      setMessage(editing ? 'Penulis diperbarui.' : 'Penulis ditambahkan.');
      setFormOpen(false);
      resetForm();
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletingBusy(true); setMessage(''); setFailure('');
    try {
      await api(`/authors/${deleting.id}`, { method: 'DELETE' });
      setMessage('Penulis dihapus.');
      setDeleting(null);
      setPage(1);
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
      setDeleting(null);
    } finally {
      setDeletingBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Penulis"
        description="Kelola daftar penulis dan hubungkan dengan judul buku."
        actions={<button type="button" onClick={openAdd}>Tambah penulis</button>}
      />
      {message && <Alert kind="success">{message}</Alert>}
      {!formOpen && failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}

      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Belum ada penulis" />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nama</th><th>Biografi</th><th>Aksi</th></tr></thead>
            <tbody>
              {slicePage(data, page).map((author) => (
                <tr key={author.id}>
                  <td>{author.name}</td>
                  <td>{author.biography || 'Biografi belum dicatat.'}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => setDetail(author)}
                      onEdit={() => startEdit(author)}
                      onDelete={() => { setMessage(''); setFailure(''); setDeleting(author); }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={clientMeta(data?.length ?? 0, page)} onPage={setPage} />

      <Modal open={formOpen} title={editing ? `Ubah ${editing.name}` : 'Tambah penulis'} onClose={closeForm}>
        <form onSubmit={submit}>
          {failure && <Alert kind="danger">{failure}</Alert>}
          <Field label="Nama *" htmlFor="author-name">
            <input id="author-name" required minLength={2} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Biografi" htmlFor="author-bio">
            <textarea id="author-bio" rows={4} value={biography} onChange={(event) => setBiography(event.target.value)} />
          </Field>
          <div className="form-actions">
            <button type="submit" disabled={saving}>{editing ? 'Simpan perubahan' : 'Tambah penulis'}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={saving}>Batal</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detail)} title={detail ? `Detail penulis: ${detail.name}` : 'Detail penulis'} onClose={() => setDetail(null)}>
        <dl className="detail-list">
          <div><dt>Nama</dt><dd>{detail?.name}</dd></div>
          <div><dt>Biografi</dt><dd>{detail?.biography || 'Biografi belum dicatat.'}</dd></div>
        </dl>
        <div className="form-actions">
          <button type="button" className="secondary" onClick={() => setDetail(null)}>Tutup</button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus penulis"
        message={`Hapus penulis “${deleting?.name ?? ''}”? Data yang dihapus tidak dapat dikembalikan.`}
        busy={deletingBusy}
        onConfirm={confirmDelete}
        onClose={() => { if (!deletingBusy) setDeleting(null); }}
      />
    </>
  );
}

export function CategoriesPage() {
  const { data, loading, error, reload } = useApiData<Category[]>('/categories');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [editing, setEditing] = useState<Category | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [page, setPage] = useState(1);

  function resetForm() {
    setEditing(null); setName(''); setSlug(''); setDescription('');
  }

  function openAdd() {
    setMessage(''); setFailure(''); resetForm(); setFormOpen(true);
  }

  function startEdit(category: Category) {
    setMessage(''); setFailure('');
    setEditing(category); setName(category.name); setSlug(category.slug); setDescription(category.description ?? ''); setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false); resetForm();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setMessage(''); setFailure(''); setSaving(true);
    try {
      const body = { name, slug: slug || slugify(name), description: description || null };
      if (editing) await api(`/categories/${editing.id}`, { method: 'PATCH', body });
      else await api('/categories', { method: 'POST', body });
      setMessage(editing ? 'Kategori diperbarui.' : 'Kategori ditambahkan.');
      setFormOpen(false);
      resetForm();
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setDeletingBusy(true); setMessage(''); setFailure('');
    try {
      await api(`/categories/${deleting.id}`, { method: 'DELETE' });
      setMessage('Kategori dihapus.');
      setDeleting(null);
      setPage(1);
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
      setDeleting(null);
    } finally {
      setDeletingBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Kategori"
        description="Kelola kategori katalog untuk memudahkan penelusuran koleksi."
        actions={<button type="button" onClick={openAdd}>Tambah kategori</button>}
      />
      {message && <Alert kind="success">{message}</Alert>}
      {!formOpen && failure && <Alert kind="danger">{failure}</Alert>}
      {error && <Alert kind="danger">{error}</Alert>}

      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Belum ada kategori" />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nama</th><th>Slug</th><th>Deskripsi</th><th>Aksi</th></tr></thead>
            <tbody>
              {slicePage(data, page).map((category) => (
                <tr key={category.id}>
                  <td>{category.name}</td>
                  <td><span className="muted">/{category.slug}</span></td>
                  <td>{category.description || 'Deskripsi belum dicatat.'}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => setDetail(category)}
                      onEdit={() => startEdit(category)}
                      onDelete={() => { setMessage(''); setFailure(''); setDeleting(category); }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={clientMeta(data?.length ?? 0, page)} onPage={setPage} />

      <Modal open={formOpen} title={editing ? `Ubah ${editing.name}` : 'Tambah kategori'} onClose={closeForm}>
        <form onSubmit={submit}>
          {failure && <Alert kind="danger">{failure}</Alert>}
          <Field label="Nama *" htmlFor="category-name">
            <input id="category-name" required minLength={1} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Slug" htmlFor="category-slug">
            <input id="category-slug" placeholder={slugify(name) || 'otomatis-dari-nama'} value={slug} onChange={(event) => setSlug(event.target.value)} />
          </Field>
          <Field label="Deskripsi" htmlFor="category-description">
            <textarea id="category-description" rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
          </Field>
          <div className="form-actions">
            <button type="submit" disabled={saving}>{editing ? 'Simpan perubahan' : 'Tambah kategori'}</button>
            <button type="button" className="secondary" onClick={closeForm} disabled={saving}>Batal</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detail)} title={detail ? `Detail kategori: ${detail.name}` : 'Detail kategori'} onClose={() => setDetail(null)}>
        <dl className="detail-list">
          <div><dt>Nama</dt><dd>{detail?.name}</dd></div>
          <div><dt>Slug</dt><dd>/{detail?.slug}</dd></div>
          <div><dt>Deskripsi</dt><dd>{detail?.description || 'Deskripsi belum dicatat.'}</dd></div>
        </dl>
        <div className="form-actions">
          <button type="button" className="secondary" onClick={() => setDetail(null)}>Tutup</button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Hapus kategori"
        message={`Hapus kategori “${deleting?.name ?? ''}”? Data yang dihapus tidak dapat dikembalikan.`}
        busy={deletingBusy}
        onConfirm={confirmDelete}
        onClose={() => { if (!deletingBusy) setDeleting(null); }}
      />
    </>
  );
}
