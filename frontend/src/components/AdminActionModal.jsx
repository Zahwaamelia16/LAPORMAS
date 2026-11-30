
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  X,
} from 'lucide-react';

import '../styles/AdminActionModal.css';

export default function AdminActionModal({
  open,
  title,
  description,
  tone = 'success',
  showNote = false,
  noteLabel = 'Catatan',
  notePlaceholder = 'Tuliskan catatan...',
  initialNote = '',
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  noteRequired = false,
  loading = false,
  onConfirm,
  onClose,
}) {
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    if (open) setNote(initialNote);
  }, [open, initialNote]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, loading, onClose]);

  if (!open) return null;

  const Icon =
    tone === 'danger'
      ? AlertTriangle
      : tone === 'warning'
        ? ShieldCheck
        : CheckCircle2;

  return createPortal(
    <div
      className="admin-action-backdrop"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !loading
        ) {
          onClose?.();
        }
      }}
    >
      <div
        className={`admin-action-modal tone-${tone}`}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="admin-action-title"
        aria-describedby="admin-action-description"
      >
        <div className="admin-action-icon">
          <Icon size={25} />
        </div>

        <div className="admin-action-content">
          <h2 id="admin-action-title">{title}</h2>

          <p id="admin-action-description">
            {description}
          </p>
        </div>

        {showNote && (
          <div className="admin-action-note">
            <label htmlFor="admin-action-note-input">
              {noteLabel}
            </label>

            <textarea
              id="admin-action-note-input"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={notePlaceholder}
              rows={4}
              maxLength={1000}
              disabled={loading}
              required={noteRequired}
            />

            <small>
              {note.length}/1000 karakter
            </small>
          </div>
        )}

        <div className="admin-action-footer">
          <button
            type="button"
            className="admin-action-cancel"
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            className="admin-action-confirm"
            onClick={() => onConfirm?.(note.trim())}
            disabled={
              loading ||
              (showNote && noteRequired && !note.trim())
            }
          >
            {loading ? (
              <>
                <span className="admin-action-spinner" />
                Memproses...
              </>
            ) : (
              confirmLabel
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
