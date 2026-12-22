import { useEffect } from 'react';

export function StatusBadge({ label, tone = 'outline' }) {
  return <span className={`badge badge--${tone}`}>{label}</span>;
}

export function toneForReservation(status) {
  switch (status) {
    case 'COMPLETED':
      return 'success';
    case 'CONFIRMED':
      return 'info';
    case 'PENDING_PAYMENT':
      return 'warn';
    default:
      return 'dashed';
  }
}

export function toneForPayment(status) {
  return status === 'SUCCESS' ? 'success' : status === 'PENDING' ? 'warn' : 'dashed';
}

export function toneForRefund(status) {
  return status === 'PROCESSED' ? 'success' : status === 'PENDING' ? 'info' : 'dashed';
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </div>
  );
}

export function ErrorBanner({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="banner banner--error" role="alert">
      <span>{message}</span>
      {onClose ? (
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
      ) : null}
    </div>
  );
}

export function Notice({ message, onClose }) {
  if (!message) return null;
  return (
    <div className="banner banner--notice" role="status">
      <span>{message}</span>
      {onClose ? (
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
      ) : null}
    </div>
  );
}

export function Loading({ label = 'Chargement…' }) {
  return (
    <div className="state-box" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

import { EmptyArt } from './illustrations.jsx';

export function EmptyState({ title, hint, art = 'generic' }) {
  return (
    <div className="state-box state-box--empty">
      <EmptyArt variant={art} />
      <strong>{title}</strong>
      {hint ? <span>{hint}</span> : null}
    </div>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, size = 'normal' }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <div className={`modal modal--${size}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle ? <p className="modal-subtitle">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirmer', cancelLabel = 'Annuler', busy = false, onConfirm, onCancel }) {
  return (
    <Modal
      title={title}
      onClose={busy ? undefined : onCancel}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button type="button" className="btn btn--primary" onClick={onConfirm} disabled={busy}>
            {busy ? 'Traitement…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-text">{message}</p>
    </Modal>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta) return null;
  const totalPages = Math.max(1, meta.totalPages || 1);
  const from = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const to = Math.min(meta.total, meta.page * meta.limit);
  return (
    <div className="pagination">
      <span className="pagination-info">
        {meta.total === 0 ? 'Aucun résultat' : `${from}–${to} sur ${meta.total}`}
      </span>
      <div className="pagination-controls">
        <button type="button" className="btn btn--ghost btn--small" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          Précédent
        </button>
        <span className="pagination-page">
          Page {meta.page} / {totalPages}
        </span>
        <button type="button" className="btn btn--ghost btn--small" disabled={meta.page >= totalPages} onClick={() => onPage(meta.page + 1)}>
          Suivant
        </button>
      </div>
    </div>
  );
}

export function Field({ label, hint, children, wide = false }) {
  return (
    <label className={`field${wide ? ' field--wide' : ''}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Detail({ label, children, strong = false }) {
  return (
    <div className="detail">
      <span className="detail-label">{label}</span>
      <span className={`detail-value${strong ? ' detail-value--strong' : ''}`}>{children ?? '—'}</span>
    </div>
  );
}
