import { useEffect, type ReactNode } from 'react';
import { label, tone } from '../lib/format';
import type { PageMeta } from '../lib/api';

export function Alert({ kind = 'info', children }: { kind?: 'info' | 'success' | 'danger' | 'warning'; children: ReactNode }) {
  return <div className={`alert alert-${kind}`} role={kind === 'danger' ? 'alert' : 'status'}>{children}</div>;
}

export function Loading({ text = 'Memuat data...' }: { text?: string }) {
  return <div className="state"><span className="spinner" aria-hidden="true" />{text}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return <div className="empty"><strong>{title}</strong>{description && <p>{description}</p>}{action}</div>;
}

export function Badge({ value }: { value?: string | null }) {
  return <span className={`badge badge-${tone(value)}`}>{label(value)}</span>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function StatCard({
  value,
  label: text,
  hint,
  icon,
  tone = 'indigo',
}: {
  value: ReactNode;
  label: string;
  hint?: string;
  icon?: ReactNode;
  tone?: 'indigo' | 'green' | 'amber' | 'red' | 'violet';
}) {
  return (
    <article className="stat-card">
      {(icon || hint) && (
        <div className="stat-card-top">
          {hint && <small>{hint}</small>}
          {icon && <span className={`stat-icon stat-${tone}`}>{icon}</span>}
        </div>
      )}
      <strong>{value}</strong>
      <span>{text}</span>
    </article>
  );
}

export function Pagination({ meta, onPage }: { meta: PageMeta | Record<string, unknown> | null; onPage: (page: number) => void }) {
  const pageMeta = meta as PageMeta | null;
  if (!pageMeta || typeof pageMeta.totalPages !== 'number' || pageMeta.totalPages <= 1) return null;
  const page = pageMeta.page;
  const totalPages = pageMeta.totalPages;
  return (
    <nav className="pagination" aria-label="Navigasi halaman">
      <button type="button" className="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>Sebelumnya</button>
      <span>Halaman {page} dari {totalPages} ({pageMeta.totalItems} data)</span>
      <button type="button" className="secondary" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>Berikutnya</button>
    </nav>
  );
}

export function BookCover({ title, url, size = 'normal' }: { title: string; url?: string | null; size?: 'small' | 'normal' | 'large' }) {
  if (url) return <img className={`cover cover-${size}`} src={url} alt={`Sampul ${title}`} />;
  return <div className={`cover cover-${size} cover-placeholder`} aria-hidden="true">{title.slice(0, 1).toUpperCase()}</div>;
}

export function Field({ label: text, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>{text}</label>
      {children}
      {hint && <small className="hint">{hint}</small>}
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={className}>{children}</th>;
}

export function Td({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return <td className={className} colSpan={colSpan}>{children}</td>;
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={`modal-card${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="modal-close" aria-label="Tutup" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title = 'Konfirmasi',
  message,
  confirmLabel = 'Hapus',
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title?: string;
  message: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="modal-message">{message}</p>
      <div className="form-actions">
        <button type="button" className="secondary" onClick={onClose} disabled={busy}>Batal</button>
        <button type="button" className="danger" onClick={onConfirm} disabled={busy}>{busy ? 'Memproses...' : confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function RowActions({
  onDetail,
  onEdit,
  onDelete,
  detailLabel = 'Detail',
  editLabel = 'Edit',
  deleteLabel = 'Hapus',
  busy = false,
}: {
  onDetail: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  detailLabel?: string;
  editLabel?: string;
  deleteLabel?: string;
  busy?: boolean;
}) {
  return (
    <div className="row-actions">
      <button type="button" className="secondary small" onClick={onDetail} disabled={busy}>{detailLabel}</button>
      {onEdit && <button type="button" className="secondary small" onClick={onEdit} disabled={busy}>{editLabel}</button>}
      {onDelete && <button type="button" className="danger small" onClick={onDelete} disabled={busy}>{deleteLabel}</button>}
    </div>
  );
}
