import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApiData, useDebouncedValue } from '../../hooks/useApi';
import { api, errorMessage, qs } from '../../lib/api';
import { formatDate, label, money } from '../../lib/format';
import type { Author, Book, BookCopy, Category } from '../../lib/types';
import {
  Alert,
  Badge,
  BookCover,
  ConfirmDialog,
  EmptyState,
  Field,
  Loading,
  Modal,
  PageHeader,
  Pagination,
  RowActions,
} from '../../components/ui';

type CopyWithBook = BookCopy & { book: { id: number; title: string; isbn?: string | null } };

const COPY_STATUSES = ['AVAILABLE', 'BORROWED', 'LOST', 'DAMAGED', 'MAINTENANCE', 'RETIRED'];
const COPY_CONDITIONS = ['GOOD', 'MINOR_DAMAGE', 'MAJOR_DAMAGE'];

type BookEditorState = { mode: 'add' } | { mode: 'edit'; book: Book } | null;
type CopyEditorState = { mode: 'add' } | { mode: 'edit'; copy: CopyWithBook } | null;

type BookEditorProps = {
  initial?: Book;
  bookId?: number;
  onSaved: (message: string) => void;
  onCancel: () => void;
};

function BookEditor({ initial, bookId, onSaved, onCancel }: BookEditorProps) {
  const authors = useApiData<Author[]>('/authors');
  const categories = useApiData<Category[]>('/categories');
  const [title, setTitle] = useState(initial?.title ?? '');
  const [isbn, setIsbn] = useState(initial?.isbn ?? '');
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '');
  const [publisher, setPublisher] = useState(initial?.publisher ?? '');
  const [publicationYear, setPublicationYear] = useState(initial?.publicationYear?.toString() ?? '');
  const [edition, setEdition] = useState(initial?.edition ?? '');
  const [language, setLanguage] = useState(initial?.language ?? '');
  const [pageCount, setPageCount] = useState(initial?.pageCount?.toString() ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(initial?.coverImageUrl ?? '');
  const [authorIds, setAuthorIds] = useState<number[]>(initial?.authors?.map((item) => item.author.id) ?? []);
  const [categoryIds, setCategoryIds] = useState<number[]>(initial?.categories?.map((item) => item.category.id) ?? []);
  const [authorQuery, setAuthorQuery] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function toggle(list: number[], setList: (value: number[]) => void, id: number) {
    setList(list.includes(id) ? list.filter((value) => value !== id) : [...list, id]);
  }
  const normalizedAuthorQuery = authorQuery.trim().toLowerCase();
  const normalizedCategoryQuery = categoryQuery.trim().toLowerCase();
  const filteredAuthors = (authors.data ?? []).filter((author) => author.name.toLowerCase().includes(normalizedAuthorQuery));
  const filteredCategories = (categories.data ?? []).filter((category) => `${category.name} ${category.slug}`.toLowerCase().includes(normalizedCategoryQuery));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      title,
      isbn: isbn || null,
      subtitle: subtitle || null,
      publisher: publisher || null,
      publicationYear: publicationYear ? Number(publicationYear) : null,
      edition: edition || null,
      language: language || null,
      pageCount: pageCount ? Number(pageCount) : null,
      description: description || null,
      coverImageUrl: coverImageUrl || null,
      authorIds,
      categoryIds,
    };
    try {
      const response = await api<Book>(bookId ? `/books/${bookId}` : '/books', { method: bookId ? 'PATCH' : 'POST', body: payload });
      onSaved(response.message);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {error && <Alert kind="danger">{error}</Alert>}
      {authors.error && <Alert kind="danger">Gagal memuat penulis: {authors.error}</Alert>}
      {categories.error && <Alert kind="danger">Gagal memuat kategori: {categories.error}</Alert>}
      <div className="form-grid">
        <Field label="Judul *" htmlFor="book-title"><input id="book-title" required maxLength={255} value={title} onChange={(event) => setTitle(event.target.value)} /></Field>
        <Field label="ISBN" htmlFor="book-isbn"><input id="book-isbn" maxLength={32} value={isbn} onChange={(event) => setIsbn(event.target.value)} /></Field>
        <Field label="Subjudul" htmlFor="book-subtitle"><input id="book-subtitle" value={subtitle} onChange={(event) => setSubtitle(event.target.value)} /></Field>
        <Field label="Penerbit" htmlFor="book-publisher"><input id="book-publisher" value={publisher} onChange={(event) => setPublisher(event.target.value)} /></Field>
        <Field label="Tahun terbit" htmlFor="book-year"><input id="book-year" type="number" min="0" max="3000" value={publicationYear} onChange={(event) => setPublicationYear(event.target.value)} /></Field>
        <Field label="Edisi" htmlFor="book-edition"><input id="book-edition" value={edition} onChange={(event) => setEdition(event.target.value)} /></Field>
        <Field label="Bahasa" htmlFor="book-language"><input id="book-language" value={language} onChange={(event) => setLanguage(event.target.value)} /></Field>
        <Field label="Jumlah halaman" htmlFor="book-pages"><input id="book-pages" type="number" min="0" value={pageCount} onChange={(event) => setPageCount(event.target.value)} /></Field>
        <Field label="URL sampul" htmlFor="book-cover" hint="Opsional. Gunakan URL gambar yang dapat diakses publik."><input id="book-cover" type="url" value={coverImageUrl} onChange={(event) => setCoverImageUrl(event.target.value)} /></Field>
      </div>
      <Field label="Deskripsi" htmlFor="book-description"><textarea id="book-description" rows={4} value={description} onChange={(event) => setDescription(event.target.value)} /></Field>
      <div className="form-grid">
        <fieldset className="checkbox-group">
          <legend>Penulis</legend>
          <input type="search" aria-label="Cari penulis" placeholder="Cari penulis..." value={authorQuery} onChange={(event) => setAuthorQuery(event.target.value)} />
          {authors.loading && <Loading text="Memuat penulis..." />}
          {!authors.loading && filteredAuthors.length === 0 && <p className="muted small">Tidak ada penulis yang cocok.</p>}
          {filteredAuthors.map((author) => (
            <label key={author.id} className="checkbox"><input type="checkbox" checked={authorIds.includes(author.id)} onChange={() => toggle(authorIds, setAuthorIds, author.id)} /> {author.name}</label>
          ))}
        </fieldset>
        <fieldset className="checkbox-group">
          <legend>Kategori</legend>
          <input type="search" aria-label="Cari kategori" placeholder="Cari kategori..." value={categoryQuery} onChange={(event) => setCategoryQuery(event.target.value)} />
          {categories.loading && <Loading text="Memuat kategori..." />}
          {!categories.loading && filteredCategories.length === 0 && <p className="muted small">Tidak ada kategori yang cocok.</p>}
          {filteredCategories.map((category) => (
            <label key={category.id} className="checkbox"><input type="checkbox" checked={categoryIds.includes(category.id)} onChange={() => toggle(categoryIds, setCategoryIds, category.id)} /> {category.name}</label>
          ))}
        </fieldset>
      </div>
      <div className="form-actions">
        <button type="submit" disabled={saving}>{saving ? 'Menyimpan...' : bookId ? 'Simpan perubahan' : 'Buat buku'}</button>
        <button type="button" className="secondary" onClick={onCancel} disabled={saving}>Batal</button>
      </div>
    </form>
  );
}

function BookDetailView({ book, onClose }: { book: Book; onClose: () => void }) {
  return (
    <>
      <BookCover title={book.title} url={book.coverImageUrl} size="normal" />
      <h3>{book.title}</h3>
      {book.subtitle && <p className="muted">{book.subtitle}</p>}
      <p className="muted">{book.authors?.map((item) => item.author.name).join(', ') || 'Penulis belum dicatat'}</p>
      <p><strong>{book.availableCopies ?? 0} dari {book.totalCopies ?? 0} unit tersedia</strong></p>
      <dl className="detail-list">
        <div><dt>ISBN</dt><dd>{book.isbn || '—'}</dd></div>
        <div><dt>Penerbit</dt><dd>{book.publisher || '—'}</dd></div>
        <div><dt>Tahun terbit</dt><dd>{book.publicationYear ?? '—'}</dd></div>
        <div><dt>Edisi</dt><dd>{book.edition || '—'}</dd></div>
        <div><dt>Bahasa</dt><dd>{book.language || '—'}</dd></div>
        <div><dt>Jumlah halaman</dt><dd>{book.pageCount ?? '—'}</dd></div>
        <div><dt>Kategori</dt><dd>{book.categories?.map((item) => item.category.name).join(', ') || '—'}</dd></div>
        <div><dt>Dibuat</dt><dd>{formatDate(book.createdAt)}</dd></div>
      </dl>
      <section className="prose">
        <h3>Deskripsi</h3>
        <p>{book.description || 'Deskripsi belum tersedia untuk buku ini.'}</p>
      </section>
      <div className="form-actions">
        <button type="button" className="secondary" onClick={onClose}>Tutup</button>
      </div>
    </>
  );
}

type BooksPageProps = { initialAdd?: boolean; initialDetailId?: number };

export function BooksPage({ initialAdd = false, initialDetailId }: BooksPageProps = {}) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [query, setQuery] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); setQuery(debouncedSearch); }, [debouncedSearch]);
  const path = `/books${qs({ q: query, availability, page, pageSize: 10 })}`;
  const { data, meta, loading, error, reload } = useApiData<Book[]>(path);

  const [editor, setEditor] = useState<BookEditorState>(initialAdd ? { mode: 'add' } : null);
  const [detailId, setDetailId] = useState<number | null>(initialDetailId ?? null);
  const detail = useApiData<Book>(detailId && detailId > 0 ? `/books/${detailId}` : null);
  const [trashTarget, setTrashTarget] = useState<Book | null>(null);
  const [trashing, setArchiving] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');

  function openAdd() {
    setNotice(''); setFailure('');
    setEditor({ mode: 'add' });
  }

  function handleSaved(message: string) {
    setEditor(null);
    setNotice(message);
    setFailure('');
    reload();
    detail.reload();
  }

  async function confirmTrash() {
    if (!trashTarget) return;
    setArchiving(true);
    setFailure('');
    try {
      const response = await api(`/books/${trashTarget.id}`, { method: 'DELETE' });
      setNotice(response.message);
      if (detailId === trashTarget.id) setDetailId(null);
      setTrashTarget(null);
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setArchiving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Buku & koleksi"
        description="Kelola identitas bibliografis buku dan hubungkan dengan penulis serta kategori."
        actions={<button type="button" onClick={openAdd}>Tambah buku</button>}
      />
      {notice && <Alert kind="success">{notice}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
        <div className="field grow"><label htmlFor="book-search">Cari</label><input id="book-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Judul, ISBN, penulis, penerbit..." /></div>
        <div className="field"><label htmlFor="book-availability">Ketersediaan</label>
          <select id="book-availability" value={availability} onChange={(event) => { setAvailability(event.target.value); setPage(1); }}>
            <option value="">Semua</option><option value="available">Ada tersedia</option><option value="unavailable">Tidak tersedia</option>
          </select>
        </div>
        <button type="submit">Cari</button>
      </form>
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Belum ada buku" description="Tambahkan buku pertama untuk mulai membangun katalog." action={<button type="button" onClick={openAdd}>Tambah buku</button>} />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Judul</th><th>Penulis</th><th>Kategori</th><th>Eksemplar</th><th>Aksi</th></tr></thead>
            <tbody>
              {data.map((book) => (
                <tr key={book.id}>
                  <td><Link to={`/admin/buku/${book.id}`}><strong>{book.title}</strong></Link><small className="block">{book.isbn || 'Tanpa ISBN'} · {book.publicationYear ?? 'Tahun tidak dicatat'}</small></td>
                  <td>{book.authors?.map((item) => item.author.name).join(', ') || '—'}</td>
                  <td>{book.categories?.map((item) => item.category.name).join(', ') || '—'}</td>
                  <td>{book.availableCopies} / {book.totalCopies}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => { setFailure(''); setDetailId(book.id); }}
                      onEdit={() => { setNotice(''); setFailure(''); setEditor({ mode: 'edit', book }); }}
                      onDelete={() => { setNotice(''); setFailure(''); setTrashTarget(book); }}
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
        open={editor !== null}
        title={editor?.mode === 'edit' ? 'Ubah buku' : 'Tambah buku'}
        onClose={() => setEditor(null)}
        wide
      >
        {editor && (
          <BookEditor
            key={editor.mode === 'edit' ? `edit-${editor.book.id}` : 'add'}
            initial={editor.mode === 'edit' ? editor.book : undefined}
            bookId={editor.mode === 'edit' ? editor.book.id : undefined}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        )}
      </Modal>

      <Modal open={detailId !== null} title="Detail buku" onClose={() => setDetailId(null)} wide>
        {detail.loading && <Loading text="Memuat detail buku..." />}
        {detail.error && <Alert kind="danger">{detail.error}</Alert>}
        {!detail.loading && !detail.data && <EmptyState title="Buku tidak ditemukan" />}
        {detail.data && <BookDetailView book={detail.data} onClose={() => setDetailId(null)} />}
      </Modal>

      <ConfirmDialog
        open={trashTarget !== null}
        title="Hapus buku"
        message={trashTarget ? `Hapus buku “${trashTarget.title}”? Buku akan dipindahkan ke tempat sampah dan dapat dipulihkan.` : ''}
        confirmLabel="Hapus"
        busy={trashing}
        onConfirm={confirmTrash}
        onClose={() => setTrashTarget(null)}
      />
    </>
  );
}

export function BookCreatePage() {
  return <BooksPage initialAdd />;
}

export function BookDetailAdminPage() {
  const { id } = useParams();
  const parsedId = Number(id);
  return <BooksPage initialDetailId={Number.isInteger(parsedId) && parsedId > 0 ? parsedId : undefined} />;
}

type CopyEditorProps = {
  mode: 'add' | 'edit';
  copy?: CopyWithBook;
  onSaved: (message: string) => void;
  onCancel: () => void;
};

function CopyEditor({ mode, copy, onSaved, onCancel }: CopyEditorProps) {
  const isEdit = mode === 'edit';
  const books = useApiData<Book[]>(isEdit ? null : '/books?pageSize=100');
  const [bookId, setBookId] = useState(copy?.bookId ? String(copy.bookId) : '');
  const [barcode, setBarcode] = useState(copy?.barcode ?? '');
  const [quantity, setQuantity] = useState(String(copy?.quantity ?? 1));
  const [shelfLocation, setShelfLocation] = useState(copy?.shelfLocation ?? '');
  const [condition, setCondition] = useState(copy?.condition ?? 'GOOD');
  const [status, setStatus] = useState(copy?.status ?? 'AVAILABLE');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = isEdit
        ? await api(`/books/copies/${copy!.id}`, { method: 'PATCH', body: { status, condition, quantity: Number(quantity), shelfLocation: shelfLocation || null } })
        : await api(`/books/${bookId}/copies`, { method: 'POST', body: { barcode, quantity: Number(quantity), shelfLocation: shelfLocation || null, condition } });
      onSaved(response.message);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit}>
      {error && <Alert kind="danger">{error}</Alert>}
      <div className="form-grid">
        {!isEdit && (
          <>
            <Field label="Buku *" htmlFor="copy-book">
              <select id="copy-book" required value={bookId} onChange={(event) => setBookId(event.target.value)}>
                <option value="">Pilih buku...</option>
                {books.data?.map((book) => <option key={book.id} value={book.id}>{book.title}</option>)}
              </select>
            </Field>
            <Field label="Barcode *" htmlFor="copy-barcode"><input id="copy-barcode" required maxLength={80} value={barcode} onChange={(event) => setBarcode(event.target.value)} /></Field>
          </>
        )}
        {isEdit && (
          <Field label="Status *" htmlFor="copy-status-edit">
            <select id="copy-status-edit" required value={status} onChange={(event) => setStatus(event.target.value)}>
              {COPY_STATUSES.map((value) => <option key={value} value={value}>{label(value)}</option>)}
            </select>
          </Field>
        )}
        <Field label="Kondisi *" htmlFor="copy-condition-edit">
          <select id="copy-condition-edit" required value={condition} onChange={(event) => setCondition(event.target.value)}>
            {COPY_CONDITIONS.map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </Field>
        <Field label="Kuantitas unit *" htmlFor="copy-quantity" hint="Jumlah fisik yang diwakili barcode ini.">
          <input id="copy-quantity" type="number" min={1} max={1000} required value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </Field>
        <Field label="Lokasi rak" htmlFor="copy-shelf-edit"><input id="copy-shelf-edit" value={shelfLocation} onChange={(event) => setShelfLocation(event.target.value)} /></Field>
      </div>
      {!isEdit && books.loading && <Loading text="Memuat daftar buku..." />}
      {!isEdit && books.error && <Alert kind="danger">Gagal memuat daftar buku: {books.error}</Alert>}
      {!isEdit && books.data?.length === 0 && <p className="muted">Belum ada buku. Tambahkan buku terlebih dahulu.</p>}
      {isEdit && <p className="muted small">Eksemplar yang sedang dipinjam tidak boleh diubah menjadi tersedia secara manual. Selesaikan melalui pengembalian.</p>}
      <div className="form-actions">
        <button type="submit" disabled={saving || (!isEdit && (books.loading || !books.data?.length))}>{saving ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Tambah eksemplar'}</button>
        <button type="button" className="secondary" onClick={onCancel} disabled={saving}>Batal</button>
      </div>
    </form>
  );
}

function CopyDetailView({ copy, onClose }: { copy: CopyWithBook; onClose: () => void }) {
  return (
    <>
      <dl className="detail-list">
        <div><dt>Barcode</dt><dd>{copy.barcode}</dd></div>
        <div><dt>Kuantitas unit</dt><dd>{copy.quantity}</dd></div>
        <div><dt>Sedang tersedia</dt><dd>{copy.availableQty ?? copy.quantity} unit</dd></div>
        <div><dt>Buku</dt><dd><Link to={`/admin/buku/${copy.book.id}`}>{copy.book.title}</Link></dd></div>
        <div><dt>Status</dt><dd><Badge value={copy.status} /></dd></div>
        <div><dt>Kondisi</dt><dd><Badge value={copy.condition} /></dd></div>
        <div><dt>Lokasi rak</dt><dd>{copy.shelfLocation || '—'}</dd></div>
        <div><dt>Tanggal akuisisi</dt><dd>{formatDate(copy.acquisitionDate)}</dd></div>
        <div><dt>Harga akuisisi</dt><dd>{copy.acquisitionPrice ? money(copy.acquisitionPrice) : '—'}</dd></div>
        <div><dt>Catatan</dt><dd>{copy.notes || '—'}</dd></div>
      </dl>
      <div className="form-actions">
        <button type="button" className="secondary" onClick={onClose}>Tutup</button>
      </div>
    </>
  );
}

export function CopiesPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); setQuery(debouncedSearch); }, [debouncedSearch]);
  const { data, meta, loading, error, reload } = useApiData<CopyWithBook[]>(`/books/copies${qs({ q: query, status, page, pageSize: 10 })}`);

  const [editor, setEditor] = useState<CopyEditorState>(null);
  const [detailCopy, setDetailCopy] = useState<CopyWithBook | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CopyWithBook | null>(null);
  const [removing, setRemoving] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');

  function openAdd() {
    setNotice(''); setFailure('');
    setEditor({ mode: 'add' });
  }

  function handleSaved(message: string) {
    setEditor(null);
    setNotice(message);
    setFailure('');
    reload();
  }

  async function confirmRemove() {
    if (!deleteTarget) return;
    setRemoving(true);
    setFailure('');
    try {
      const response = await api(`/books/copies/${deleteTarget.id}`, { method: 'DELETE' });
      setNotice(response.message);
      if (detailCopy?.id === deleteTarget.id) setDetailCopy(null);
      setDeleteTarget(null);
      reload();
    } catch (error) {
      setFailure(errorMessage(error));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Eksemplar"
        description="Pantau dan kelola status fisik setiap eksemplar buku."
        actions={<button type="button" onClick={openAdd}>Tambah eksemplar</button>}
      />
      {notice && <Alert kind="success">{notice}</Alert>}
      {failure && <Alert kind="danger">{failure}</Alert>}
      <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search); }}>
        <div className="field grow"><label htmlFor="copy-search">Cari barcode atau judul</label><input id="copy-search" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        <div className="field"><label htmlFor="copy-status">Status</label>
          <select id="copy-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">Semua</option>
            {COPY_STATUSES.map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </div>
        <button type="submit">Cari</button>
      </form>
      {error && <Alert kind="danger">{error}</Alert>}
      {loading && <Loading />}
      {!loading && data?.length === 0 && <EmptyState title="Tidak ada eksemplar" description="Tambahkan eksemplar baru untuk judul buku yang sudah terdaftar." action={<button type="button" onClick={openAdd}>Tambah eksemplar</button>} />}
      {data && data.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Barcode</th><th>Buku</th><th>Kuantitas</th><th>Tersedia</th><th>Status</th><th>Kondisi</th><th>Rak</th><th>Aksi</th></tr></thead>
            <tbody>
              {data.map((copy) => (
                <tr key={copy.id}>
                  <td>{copy.barcode}</td>
                  <td><Link to={`/admin/buku/${copy.book.id}`}>{copy.book.title}</Link></td>
                  <td>{copy.quantity} unit</td>
                  <td>{copy.availableQty ?? copy.quantity} unit</td>
                  <td><Badge value={copy.status} /></td>
                  <td><Badge value={copy.condition} /></td>
                  <td>{copy.shelfLocation || '—'}</td>
                  <td className="actions">
                    <RowActions
                      onDetail={() => { setFailure(''); setDetailCopy(copy); }}
                      onEdit={() => { setNotice(''); setFailure(''); setEditor({ mode: 'edit', copy }); }}
                      onDelete={() => { setNotice(''); setFailure(''); setDeleteTarget(copy); }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={meta} onPage={setPage} />
      <p className="muted small">Catatan: eksemplar berstatus dipinjam tidak boleh diubah menjadi tersedia secara manual. Selesaikan melalui pengembalian.</p>

      <Modal
        open={editor !== null}
        title={editor?.mode === 'edit' ? 'Ubah eksemplar' : 'Tambah eksemplar'}
        onClose={() => setEditor(null)}
      >
        {editor && (
          <CopyEditor
            key={editor.mode === 'edit' ? `edit-${editor.copy.id}` : 'add'}
            mode={editor.mode}
            copy={editor.mode === 'edit' ? editor.copy : undefined}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        )}
      </Modal>

      <Modal open={detailCopy !== null} title="Detail eksemplar" onClose={() => setDetailCopy(null)}>
        {detailCopy && <CopyDetailView copy={detailCopy} onClose={() => setDetailCopy(null)} />}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus eksemplar"
        message={deleteTarget ? `Hapus eksemplar “${deleteTarget.barcode}”? Eksemplar yang memiliki riwayat peminjaman tidak dapat dihapus.` : ''}
        confirmLabel="Hapus"
        busy={removing}
        onConfirm={confirmRemove}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  );
}
