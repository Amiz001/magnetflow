import React from 'react';
import { X } from 'lucide-react';
import { useAppStore } from '@renderer/store/useAppStore';

export const ToastContainer: React.FC = () => {
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-10 right-4 z-50 flex flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const indicatorClass =
          toast.kind === 'error'
            ? 'bg-semantic-error'
            : toast.kind === 'success'
              ? 'bg-semantic-success'
              : 'bg-brand-bright';

        return (
          <div
            key={toast.id}
            className="floating-surface pointer-events-auto flex max-w-[380px] items-start gap-2.5 rounded-[6px] bg-bg-elevated px-3.5 py-2.5 text-[13px] text-ink-primary"
          >
            <span className={`mt-1.5 h-[7px] w-[7px] shrink-0 rounded-full ${indicatorClass}`} />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-ink-muted transition-colors hover:text-ink-primary"
              aria-label="Dismiss message"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
