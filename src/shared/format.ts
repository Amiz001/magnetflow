export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  const digits = i === 0 ? 0 : decimals;
  return `${value.toFixed(digits)} ${units[i]}`;
}

export function formatSpeed(bytesPerSecond: number): string {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return '0 B/s';
  return `${formatBytes(bytesPerSecond, bytesPerSecond >= 1024 * 1024 ? 2 : 1)}/s`;
}

export function formatEta(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds === 0) return '0s';
  if (seconds > 86400 * 30) return '> 30d';

  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatPercent(progress: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const pct = clamped * 100;
  if (pct === 100) return '100%';
  if (pct === 0) return '0%';
  return `${pct.toFixed(1)}%`;
}

export function formatRelativeDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isValidMagnetUri(uri: string): boolean {
  const trimmed = uri.trim();
  if (!trimmed.toLowerCase().startsWith('magnet:?')) return false;
  return /[?&]xt=urn:btih:[a-zA-Z0-9]{32,40}/i.test(trimmed) ||
    /[?&]xt=urn:btmh:[a-zA-Z0-9]{64,}/i.test(trimmed);
}

export function extractInfoHashFromMagnet(uri: string): string | null {
  const match = uri.match(/[?&]xt=urn:btih:([a-fA-F0-9]{40}|[A-Z2-7]{32})/i);
  return match?.[1]?.toLowerCase() ?? null;
}

export function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === filename.length - 1) return '';
  return filename.slice(lastDot + 1).toLowerCase();
}
