import React from 'react';
import type { DownloadStatus } from '@shared/types';

interface StatusIndicatorProps {
  status: DownloadStatus;
}

const STATUS_META: Record<DownloadStatus, { label: string; dotClass: string; textClass: string }> = {
  metadata: {
    label: 'Metadata',
    dotClass: 'bg-brand-cyan',
    textClass: 'text-ink-secondary',
  },
  queued: {
    label: 'Queued',
    dotClass: 'bg-ink-muted',
    textClass: 'text-ink-secondary',
  },
  downloading: {
    label: 'Downloading',
    dotClass: 'bg-brand-bright',
    textClass: 'text-ink-primary',
  },
  paused: {
    label: 'Paused',
    dotClass: 'bg-semantic-warning',
    textClass: 'text-ink-secondary',
  },
  seeding: {
    label: 'Seeding',
    dotClass: 'bg-brand-cyan',
    textClass: 'text-ink-primary',
  },
  completed: {
    label: 'Completed',
    dotClass: 'bg-semantic-success',
    textClass: 'text-ink-secondary',
  },
  failed: {
    label: 'Failed',
    dotClass: 'bg-semantic-error',
    textClass: 'text-semantic-error',
  },
  cancelled: {
    label: 'Cancelled',
    dotClass: 'bg-ink-disabled',
    textClass: 'text-ink-muted',
  },
};

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
  const meta = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-2 text-[13px] font-medium ${meta.textClass}`}>
      <span className={`h-[7px] w-[7px] rounded-full shrink-0 ${meta.dotClass}`} />
      <span>{meta.label}</span>
    </span>
  );
};
