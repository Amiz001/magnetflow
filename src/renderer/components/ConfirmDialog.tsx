import React, { useEffect, useState } from 'react';
import { useAppStore } from '@renderer/store/useAppStore';

export const ConfirmDialog: React.FC = () => {
  const dialog = useAppStore((s) => s.confirmDialog);
  const openConfirmDialog = useAppStore((s) => s.openConfirmDialog);
  const [deleteFiles, setDeleteFiles] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (dialog) {
      setDeleteFiles(Boolean(dialog.defaultDeleteFiles));
      setBusy(false);
    }
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        openConfirmDialog(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, busy, openConfirmDialog]);

  if (!dialog) return null;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await dialog.onConfirm(deleteFiles);
    } finally {
      setBusy(false);
      openConfirmDialog(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--overlay-backdrop)] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="floating-surface w-full max-w-[440px] rounded-[8px] bg-bg-elevated p-5">
        <h2 id="confirm-dialog-title" className="text-[18px] font-semibold text-ink-primary">
          {dialog.title}
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">
          {dialog.description}
        </p>

        {dialog.showDeleteFilesCheckbox && (
          <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-[6px] border border-line-subtle bg-bg-secondary px-3 py-2.5 text-[13.5px] text-ink-primary">
            <input
              type="checkbox"
              checked={deleteFiles}
              onChange={(e) => setDeleteFiles(e.target.checked)}
              className="h-4 w-4 rounded-[3px] accent-semantic-error"
            />
            <span>Also permanently delete downloaded files from disk</span>
          </label>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => openConfirmDialog(null)}
            className="h-9 rounded-[6px] border border-line-default bg-bg-secondary px-4 text-[14px] font-medium text-ink-secondary hover:bg-bg-hover hover:text-ink-primary disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleConfirm}
            className={`h-9 rounded-[6px] px-4 text-[14px] font-medium text-ink-onBrand transition-colors disabled:opacity-50 ${
              dialog.destructive || deleteFiles
                ? 'bg-semantic-error/90 hover:bg-semantic-error'
                : 'bg-brand-primary hover:bg-brand-hover'
            }`}
          >
            {busy ? 'Working...' : dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
