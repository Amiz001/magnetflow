import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { DownloadItem } from '@shared/types';
import { isSafeSubPath } from './paths';

const MIME_TYPES: Record<string, string> = {
  '.iso': 'application/octet-stream',
  '.zip': 'application/zip',
  '.tar': 'application/x-tar',
  '.gz': 'application/gzip',
  '.7z': 'application/x-7z-compressed',
  '.rar': 'application/vnd.rar',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.flac': 'audio/flac',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export type DownloadLookupFn = (downloadId: string) => DownloadItem | undefined;

class LocalHttpServer {
  private server: http.Server | null = null;
  private port = 0;
  private running = false;
  private lookupDownload: DownloadLookupFn | null = null;

  setDownloadLookup(fn: DownloadLookupFn): void {
    this.lookupDownload = fn;
  }

  isRunning(): boolean {
    return this.running;
  }

  getPort(): number {
    return this.port;
  }

  buildFileUrl(downloadId: string, fileIndex: number, fileName: string): string | undefined {
    if (!this.running || !this.port) return undefined;
    const encodedName = encodeURIComponent(fileName);
    return `http://127.0.0.1:${this.port}/files/${encodeURIComponent(downloadId)}/${fileIndex}/${encodedName}`;
  }

  async start(port: number): Promise<void> {
    if (this.running && this.port === port) return;
    await this.stop();

    await new Promise<void>((resolve, reject) => {
      const server = http.createServer((req, res) => {
        this.handleRequest(req, res).catch(() => {
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          }
          res.end('Internal server error');
        });
      });

      server.on('error', (err) => {
        this.running = false;
        reject(err);
      });

      server.listen(port, '127.0.0.1', () => {
        const address = server.address();
        this.server = server;
        this.port = typeof address === 'object' && address ? address.port : port;
        this.running = true;
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    if (!this.server) {
      this.running = false;
      return;
    }
    const srv = this.server;
    this.server = null;
    this.running = false;
    await new Promise<void>((resolve) => {
      srv.close(() => resolve());
    });
  }

  private async handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }

    const url = new URL(req.url ?? '/', `http://127.0.0.1:${this.port}`);
    // Strict route: /files/:downloadId/:fileIndex/:filename
    const match = url.pathname.match(/^\/files\/([^/]+)\/(\d+)(?:\/[^/]*)?$/);
    if (!match || !this.lookupDownload) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const downloadId = decodeURIComponent(match[1] ?? '');
    const fileIndex = Number.parseInt(match[2] ?? '', 10);

    const download = this.lookupDownload(downloadId);
    if (!download) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Download Not Found');
      return;
    }

    const file = download.files.find((f) => f.index === fileIndex);
    if (!file || !file.selected || file.progress < 1) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('File Not Available');
      return;
    }

    const resolvedPath = path.resolve(download.destination, file.path);
    if (!isSafeSubPath(download.destination, resolvedPath)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(resolvedPath);
      if (!stat.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('File Not Found');
        return;
      }
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('File Not Found on Disk');
      return;
    }

    const ext = path.extname(file.name).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    const fileSize = stat.size;
    const encodedDispositionName = encodeURIComponent(file.name);

    const baseHeaders: http.OutgoingHttpHeaders = {
      'Content-Type': contentType,
      'Accept-Ranges': 'bytes',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodedDispositionName}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    };

    const rangeHeader = req.headers.range;
    if (rangeHeader) {
      const rangeMatch = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
      if (!rangeMatch) {
        res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        res.end();
        return;
      }

      const startStr = rangeMatch[1];
      const endStr = rangeMatch[2];
      let start = startStr ? Number.parseInt(startStr, 10) : 0;
      let end = endStr ? Number.parseInt(endStr, 10) : fileSize - 1;

      if (!startStr && endStr) {
        // Suffix byte range: bytes=-500
        const suffixLength = Number.parseInt(endStr, 10);
        start = Math.max(0, fileSize - suffixLength);
        end = fileSize - 1;
      }

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        end >= fileSize ||
        start > end
      ) {
        res.writeHead(416, { 'Content-Range': `bytes */${fileSize}` });
        res.end();
        return;
      }

      const chunkSize = end - start + 1;
      res.writeHead(206, {
        ...baseHeaders,
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Content-Length': chunkSize,
      });

      if (req.method === 'HEAD') {
        res.end();
        return;
      }

      const stream = fs.createReadStream(resolvedPath, { start, end });
      stream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      res.on('close', () => stream.destroy());
      stream.pipe(res);
      return;
    }

    res.writeHead(200, {
      ...baseHeaders,
      'Content-Length': fileSize,
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(resolvedPath);
    stream.on('error', () => {
      if (!res.writableEnded) res.end();
    });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  }
}

export const httpServer = new LocalHttpServer();
