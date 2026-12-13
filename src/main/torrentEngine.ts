import WebTorrent from 'webtorrent';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AppSettings,
  DownloadFile,
  DownloadItem,
  DownloadsSnapshot,
  GlobalStats,
  StartDownloadPayload,
  TorrentPreview,
} from '@shared/types';
import { METADATA_TIMEOUT_MS } from '@shared/constants';
import { extractInfoHashFromMagnet, formatBytes, isValidMagnetUri } from '@shared/format';
import { storeService } from './storeService';
import { getDiskSpace } from './diskService';
import { httpServer } from './httpServer';
import { notificationService } from './notificationService';
import { isSafeSubPath } from './paths';

interface CachedPreview {
  preview: TorrentPreview;
  torrentBuffer: Buffer | null;
  discoveredPeerAddrs: string[];
  createdAt: number;
}

interface MetadataDiagnostics {
  startedAt: number;
  infoHashHint: string | null;
  magnetTrackers: string[];
  dhtNodesAtStart: number;
  dhtAnnounces: number;
  trackerAnnounces: number;
  discoveredPeers: number;
  discoveredBySource: Record<string, number>;
  connectedWires: number;
  utMetadataPeers: number;
  metadataSize: number | null;
  trackerWarnings: string[];
  socketErrors: string[];
}

type SnapshotListener = (snapshot: DownloadsSnapshot) => void;

const LOG_PREFIX = '[MagnetFlow:Torrent]';

function logInfo(message: string, details?: Record<string, unknown>): void {
  if (details) {
    console.info(LOG_PREFIX, message, JSON.stringify(details));
  } else {
    console.info(LOG_PREFIX, message);
  }
}

function logWarn(message: string, details?: Record<string, unknown>): void {
  if (details) {
    console.warn(LOG_PREFIX, message, JSON.stringify(details));
  } else {
    console.warn(LOG_PREFIX, message);
  }
}

function logError(message: string, details?: Record<string, unknown>): void {
  if (details) {
    console.error(LOG_PREFIX, message, JSON.stringify(details));
  } else {
    console.error(LOG_PREFIX, message);
  }
}

/**
 * WebTorrent interprets -1 as unlimited, while 0 enables ThrottleGroup at 0 B/s
 * (which blocks all wire protocol handshakes and ut_metadata requests).
 */
function toThrottleRate(limitKbps: number): number {
  if (!Number.isFinite(limitKbps) || limitKbps <= 0) return -1;
  return Math.max(1024, Math.floor(limitKbps * 1024));
}

function parseMagnetTrackers(magnetUri: string): string[] {
  try {
    const parsed = new URL(magnetUri);
    const trackers = parsed.searchParams
      .getAll('tr')
      .map((tr) => tr.trim())
      .filter((tr) => tr.length > 0);
    return Array.from(new Set(trackers));
  } catch {
    return [];
  }
}

function getDhtNodeCount(client: WebTorrent.Instance | null): number {
  try {
    return client?.dht?.nodes?.toArray?.().length ?? 0;
  } catch {
    return 0;
  }
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || String(err);
  return String(err);
}

class TorrentEngine {
  private client: WebTorrent.Instance | null = null;
  private previewClient: WebTorrent.Instance | null = null;
  private downloads = new Map<string, DownloadItem>();
  private activeTorrents = new Map<string, WebTorrent.Torrent>();
  private previews = new Map<string, CachedPreview>();
  private seedPeerCache = new Map<string, string[]>();
  private listeners = new Set<SnapshotListener>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private networkOnline = true;
  private shuttingDown = false;

  async init(): Promise<void> {
    const settings = storeService.getSettings();
    this.createClient(settings);
    // Warm up preview client at startup so its DHT routing table is bootstrapped before first magnet paste
    this.getPreviewClient();

    // Register lookup for local HTTP server
    httpServer.setDownloadLookup((id) => this.downloads.get(id));

    // Restore persisted downloads
    const saved = storeService.getDownloads();
    for (const item of saved) {
      const restored: DownloadItem = {
        ...item,
        downloadSpeed: 0,
        uploadSpeed: 0,
        peers: 0,
        eta: null,
      };

      if (restored.status === 'downloading' || restored.status === 'metadata') {
        restored.status = settings.resumeOnStartup ? 'queued' : 'paused';
      } else if (restored.status === 'seeding') {
        if (settings.seedingBehavior === 'stop') {
          restored.status = 'completed';
        } else {
          restored.status = settings.resumeOnStartup ? 'seeding' : 'completed';
        }
      }

      this.hydrateHttpUrls(restored);
      this.downloads.set(restored.id, restored);
    }

    // Resume seeding items if configured
    for (const item of this.downloads.values()) {
      if (item.status === 'seeding') {
        this.activateTorrent(item, true).catch((err) => {
          item.status = 'completed';
          item.error = undefined;
          console.error('Failed to resume seeding:', err);
        });
      }
    }

    this.processQueue();
    this.broadcast();
  }

  private attachClientDiagnostics(label: string, instance: WebTorrent.Instance): void {
    const hasDht = Boolean(instance.dht);
    const hasConnPool = Boolean(instance._connPool);
    logInfo(`${label} client initialized`, {
      mode: hasConnPool ? 'node-native' : 'browser-fallback',
      torrentPort: instance.torrentPort,
      dhtEnabled: hasDht,
      utpSupport: WebTorrent.UTP_SUPPORT,
      utpEnabled: instance.utp,
    });

    if (!hasConnPool) {
      logError(`${label} client is missing Node TCP/uTP ConnPool — check Electron bundling`);
    }

    instance.on('error', (err) => {
      logError(`${label} client network/socket error`, { error: formatErrorMessage(err) });
    });

    if (instance._connPool?.tcpServer) {
      instance._connPool.tcpServer.on('error', (err: unknown) => {
        logError(`${label} TCP socket server error`, { error: formatErrorMessage(err) });
      });
    }

    if (instance._connPool?.utpServer) {
      instance._connPool.utpServer.on('error', (err: unknown) => {
        logError(`${label} uTP/UDP socket server error`, { error: formatErrorMessage(err) });
      });
    }

    if (instance.dht) {
      instance.dht.on('listening', () => {
        const addr = instance.dht?.address?.();
        logInfo(`${label} DHT socket listening`, {
          address: addr?.address ?? 'unknown',
          port: addr?.port ?? 0,
        });
      });

      instance.dht.on('ready', () => {
        logInfo(`${label} DHT routing table ready`, {
          nodes: getDhtNodeCount(instance),
        });
      });

      instance.dht.on('error', (err) => {
        logError(`${label} DHT socket error`, { error: formatErrorMessage(err) });
      });
    } else {
      logWarn(`${label} DHT is not initialized`);
    }
  }

  private createClient(settings: AppSettings, overridePort?: number): void {
    const downloadLimit = toThrottleRate(settings.downloadSpeedLimitKbps);
    const uploadLimit = toThrottleRate(settings.uploadSpeedLimitKbps);
    const requestedPort = overridePort !== undefined ? overridePort : (settings.listeningPort || 0);

    const client = new WebTorrent({
      torrentPort: requestedPort,
      dht: true,
      lsd: true,
      utPex: true,
      maxConns: 200,
      // Prefer direct TCP connections over uTP to avoid 5s uTP connect fallback delays
      // and LEDBAT congestion backoff over VPN/WARP tunnels.
      utp: false,
      downloadLimit,
      uploadLimit,
    } as WebTorrent.Options);

    this.client = client;
    this.attachClientDiagnostics('download', client);

    // If the configured listening port (e.g. 6881) is already in use by another app,
    // WebTorrent destroys the client; recover automatically on an OS-assigned free port.
    if (requestedPort > 0) {
      client.on('error', (err) => {
        const msg = formatErrorMessage(err);
        if (msg.includes('EADDRINUSE') && this.client === client && !this.shuttingDown) {
          logWarn('Configured listening port is already in use; falling back to automatic port 0', {
            requestedPort,
          });
          this.createClient(settings, 0);
          this.processQueue();
        }
      });
    }
  }

  private getPreviewClient(): WebTorrent.Instance {
    if (!this.previewClient) {
      // Must use -1 (unlimited) rather than 0, because 0 enables WebTorrent's ThrottleGroup at 0 B/s
      // and blocks outgoing BitTorrent handshakes and BEP-9 ut_metadata requests.
      this.previewClient = new WebTorrent({
        dht: true,
        lsd: true,
        utPex: true,
        maxConns: 100,
        utp: false,
        downloadLimit: -1,
        uploadLimit: -1,
      } as WebTorrent.Options);
      this.attachClientDiagnostics('metadata-preview', this.previewClient);
    }
    return this.previewClient;
  }

  setNetworkOnline(online: boolean): void {
    if (this.networkOnline !== online) {
      this.networkOnline = online;
      this.broadcast();
    }
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): DownloadsSnapshot {
    const downloads = Array.from(this.downloads.values()).sort((a, b) => b.addedAt - a.addedAt);
    let totalDownloadSpeed = 0;
    let totalUploadSpeed = 0;
    let downloadingCount = 0;
    let seedingCount = 0;

    for (const item of downloads) {
      totalDownloadSpeed += item.downloadSpeed;
      totalUploadSpeed += item.uploadSpeed;
      if (item.status === 'downloading' || item.status === 'metadata') {
        downloadingCount++;
      } else if (item.status === 'seeding') {
        seedingCount++;
      }
    }

    const stats: GlobalStats = {
      totalDownloadSpeed,
      totalUploadSpeed,
      activeCount: downloadingCount + seedingCount,
      downloadingCount,
      seedingCount,
      networkOnline: this.networkOnline,
      httpServerRunning: httpServer.isRunning(),
      httpServerPort: httpServer.getPort(),
    };

    return { downloads, stats };
  }

  getDownload(id: string): DownloadItem | undefined {
    return this.downloads.get(id);
  }

  async inspectMagnet(rawMagnetUri: string): Promise<TorrentPreview> {
    const magnetUri = rawMagnetUri.trim();
    if (!isValidMagnetUri(magnetUri)) {
      throw new Error('Invalid magnet link. Expected a valid BitTorrent magnet:?xt=urn:btih:... URI.');
    }

    return this.inspectSource(magnetUri, magnetUri);
  }

  async inspectTorrentFile(filePath: string): Promise<TorrentPreview> {
    if (!filePath || !fs.existsSync(filePath)) {
      throw new Error('Selected .torrent file does not exist.');
    }
    const stat = await fs.promises.stat(filePath);
    if (!stat.isFile() || stat.size === 0 || stat.size > 50 * 1024 * 1024) {
      throw new Error('Invalid .torrent file size.');
    }
    const buffer = await fs.promises.readFile(filePath);
    return this.inspectSource(buffer, '');
  }

  private buildTimeoutMessage(diag: MetadataDiagnostics, client: WebTorrent.Instance): string {
    const dhtNodes = getDhtNodeCount(client);
    const elapsedSec = Math.round((Date.now() - diag.startedAt) / 1000);
    const trackerErrorSummary =
      diag.trackerWarnings.length > 0
        ? ` Tracker warnings: ${diag.trackerWarnings.slice(0, 2).join('; ')}.`
        : '';
    const socketErrorSummary =
      diag.socketErrors.length > 0
        ? ` Socket errors: ${diag.socketErrors.slice(0, 2).join('; ')}.`
        : '';

    let cause: string;
    if (diag.discoveredPeers === 0) {
      if (dhtNodes === 0 && diag.magnetTrackers.length === 0) {
        cause =
          'No trackers were present in the magnet URI and DHT had 0 bootstrapped nodes (UDP DHT traffic may be blocked or still bootstrapping).';
      } else if (dhtNodes === 0) {
        cause =
          'No peers were returned by trackers and DHT had 0 nodes. UDP/tracker connectivity may be blocked by a firewall or network.';
      } else {
        cause =
          'DHT and trackers found 0 active peers for this info hash. The torrent may have no active seeds.';
      }
    } else if (diag.connectedWires === 0) {
      cause =
        `Discovered ${diag.discoveredPeers} peer(s) but could not establish any TCP/uTP peer wire connections. Peers may be unreachable or outbound peer ports may be blocked.`;
    } else if (diag.utMetadataPeers === 0) {
      cause =
        `Connected to ${diag.connectedWires} peer(s), but none advertised BEP-9 metadata exchange (ut_metadata).`;
    } else {
      cause =
        `Connected to ${diag.connectedWires} peer(s) (${diag.utMetadataPeers} supporting ut_metadata), but metadata transfer did not finish in time.`;
    }

    return (
      `Timed out after ${elapsedSec}s waiting for torrent metadata: ${cause} ` +
      `[DHT nodes: ${dhtNodes}, trackers: ${diag.magnetTrackers.length}, discovered: ${diag.discoveredPeers}, connected: ${diag.connectedWires}]` +
      `${trackerErrorSummary}${socketErrorSummary}`
    );
  }

  private async inspectSource(
    source: string | Buffer,
    originalMagnet: string
  ): Promise<TorrentPreview> {
    this.cleanupExpiredPreviews();

    const previewDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magnetflow-meta-'));
    const client = this.getPreviewClient();
    const isMagnet = typeof source === 'string';
    const magnetTrackers = isMagnet ? parseMagnetTrackers(originalMagnet) : [];
    const infoHashHint = isMagnet ? extractInfoHashFromMagnet(originalMagnet) : null;

    const diag: MetadataDiagnostics = {
      startedAt: Date.now(),
      infoHashHint,
      magnetTrackers,
      dhtNodesAtStart: getDhtNodeCount(client),
      dhtAnnounces: 0,
      trackerAnnounces: 0,
      discoveredPeers: 0,
      discoveredBySource: {},
      connectedWires: 0,
      utMetadataPeers: 0,
      metadataSize: null,
      trackerWarnings: [],
      socketErrors: [],
    };

    logInfo('Starting metadata inspection', {
      sourceType: isMagnet ? 'magnet' : 'torrent-file',
      infoHashHint,
      preservedTrackers: magnetTrackers,
      dhtNodesAtStart: diag.dhtNodesAtStart,
    });

    return new Promise<TorrentPreview>((resolve, reject) => {
      let settled = false;
      let torrentRef: WebTorrent.Torrent | null = null;
      let progressTimer: ReturnType<typeof setInterval> | null = null;

      const clearTimers = (timeoutHandle: ReturnType<typeof setTimeout>) => {
        clearTimeout(timeoutHandle);
        if (progressTimer) {
          clearInterval(progressTimer);
          progressTimer = null;
        }
      };

      const cleanupTempDir = () => {
        fs.promises.rm(previewDir, { recursive: true, force: true }).catch(() => {});
      };

      const destroyPreviewTorrent = () => {
        if (torrentRef) {
          const t = torrentRef;
          torrentRef = null;
          try {
            t.destroy({ destroyStore: true }, () => {
              cleanupTempDir();
            });
          } catch {
            cleanupTempDir();
          }
        } else {
          cleanupTempDir();
        }
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        clearTimers(timer);
        const reason = this.buildTimeoutMessage(diag, client);
        logWarn('Metadata retrieval timed out', {
          infoHashHint: diag.infoHashHint,
          elapsedMs: Date.now() - diag.startedAt,
          dhtNodes: getDhtNodeCount(client),
          dhtAnnounces: diag.dhtAnnounces,
          trackerAnnounces: diag.trackerAnnounces,
          discoveredPeers: diag.discoveredPeers,
          discoveredBySource: diag.discoveredBySource,
          connectedWires: diag.connectedWires,
          utMetadataPeers: diag.utMetadataPeers,
          metadataSize: diag.metadataSize,
          trackerWarnings: diag.trackerWarnings,
          socketErrors: diag.socketErrors,
        });
        destroyPreviewTorrent();
        reject(new Error(reason));
      }, METADATA_TIMEOUT_MS);

      try {
        // Preserve original magnet/torrent trackers without injecting untrusted external trackers
        const torrent = client.add(source, {
          path: previewDir,
          deselect: true,
        } as WebTorrent.TorrentOptions);
        torrentRef = torrent;

        const recordWarning = (label: string, warn: unknown) => {
          const msg = formatErrorMessage(warn);
          if (!diag.trackerWarnings.includes(msg)) {
            diag.trackerWarnings.push(msg);
          }
          logWarn(`Metadata ${label} warning`, {
            infoHash: torrent.infoHash || diag.infoHashHint,
            warning: msg,
          });
        };

        torrent.on('warning', (w) => recordWarning('torrent', w));

        torrent.on('trackerAnnounce', () => {
          diag.trackerAnnounces++;
          logInfo('Metadata tracker announce completed', {
            infoHash: torrent.infoHash || diag.infoHashHint,
            trackerAnnounces: diag.trackerAnnounces,
            discoveredPeers: diag.discoveredPeers,
          });
        });

        torrent.on('dhtAnnounce', () => {
          diag.dhtAnnounces++;
          logInfo('Metadata DHT announce completed', {
            infoHash: torrent.infoHash || diag.infoHashHint,
            dhtAnnounces: diag.dhtAnnounces,
            dhtNodes: getDhtNodeCount(client),
            discoveredPeers: diag.discoveredPeers,
          });
        });

        const collectedPeers = new Set<string>();
        let discoveryAttached = false;
        const attachDiscoveryListeners = () => {
          if (discoveryAttached || !torrent.discovery) return;
          discoveryAttached = true;
          torrent.discovery.on('peer', (peer: string, peerSource: string) => {
            diag.discoveredPeers++;
            if (typeof peer === 'string' && collectedPeers.size < 150) {
              collectedPeers.add(peer);
            }
            const srcKey = peerSource || 'unknown';
            diag.discoveredBySource[srcKey] = (diag.discoveredBySource[srcKey] ?? 0) + 1;
            if (diag.discoveredPeers === 1 || diag.discoveredPeers === 10) {
              logInfo('Metadata peer discovery progress', {
                infoHash: torrent.infoHash || diag.infoHashHint,
                discoveredPeers: diag.discoveredPeers,
                bySource: diag.discoveredBySource,
              });
            }
          });
          torrent.discovery.on('warning', (w) => recordWarning('tracker/discovery', w));
          torrent.discovery.on('error', (err) => {
            const msg = formatErrorMessage(err);
            if (!diag.socketErrors.includes(msg)) diag.socketErrors.push(msg);
            logError('Metadata discovery socket error', {
              infoHash: torrent.infoHash || diag.infoHashHint,
              error: msg,
            });
          });
        };

        if (torrent.discovery) {
          attachDiscoveryListeners();
        } else {
          torrent.once('_infoHash', () => {
            setTimeout(attachDiscoveryListeners, 0);
          });
          setTimeout(attachDiscoveryListeners, 50);
        }

        torrent.on('wire', (wire, addr) => {
          diag.connectedWires++;
          if (typeof addr === 'string' && addr.includes(':') && collectedPeers.size < 150) {
            collectedPeers.add(addr);
          }
          if (diag.connectedWires <= 3) {
            logInfo('Metadata peer wire connected', {
              infoHash: torrent.infoHash || diag.infoHashHint,
              connectedWires: diag.connectedWires,
              activePeers: torrent.numPeers,
              peer: addr || wire.remoteAddress || 'unknown',
            });
          }

          let countedUtMetadata = false;
          wire.on('extended', (ext, obj) => {
            if (ext === 'handshake' && !countedUtMetadata) {
              const m = obj?.m as Record<string, unknown> | undefined;
              if (m && typeof m.ut_metadata === 'number') {
                countedUtMetadata = true;
                diag.utMetadataPeers++;
                if (typeof obj.metadata_size === 'number' && obj.metadata_size > 0) {
                  diag.metadataSize = obj.metadata_size;
                }
                if (diag.utMetadataPeers <= 3) {
                  logInfo('Peer supports BEP-9 ut_metadata', {
                    infoHash: torrent.infoHash || diag.infoHashHint,
                    utMetadataPeers: diag.utMetadataPeers,
                    metadataSize: diag.metadataSize,
                  });
                }
              }
            }
          });

          if (wire.ut_metadata) {
            wire.ut_metadata.on('warning', (w) => recordWarning('ut_metadata', w));
          }
        });

        if (isMagnet) {
          progressTimer = setInterval(() => {
            if (settled) return;
            logInfo('Metadata retrieval in progress', {
              infoHash: torrent.infoHash || diag.infoHashHint,
              elapsedMs: Date.now() - diag.startedAt,
              dhtNodes: getDhtNodeCount(client),
              discoveredPeers: diag.discoveredPeers,
              connectedWires: diag.connectedWires,
              activePeers: torrent.numPeers,
              utMetadataPeers: diag.utMetadataPeers,
              metadataSize: diag.metadataSize,
            });
          }, 5000);
        }

        const onMetadata = () => {
          if (settled) return;
          settled = true;
          clearTimers(timer);

          try {
            const infoHash = torrent.infoHash.toLowerCase();
            const files = torrent.files.map((file, index) => ({
              index,
              name: file.name,
              path: file.path,
              length: file.length,
            }));
            const totalSize = files.reduce((sum, f) => sum + f.length, 0);
            const trackers = Array.from(
              new Set([...magnetTrackers, ...(torrent.announce ?? [])])
            );
            const magnetUri = originalMagnet || torrent.magnetURI;
            const torrentBuffer = Buffer.isBuffer(source)
              ? source
              : torrent.torrentFile
                ? Buffer.from(torrent.torrentFile)
                : null;

            const existing = this.downloads.get(infoHash);
            const isDuplicate = Boolean(
              existing && existing.status !== 'cancelled' && existing.status !== 'failed'
            );

            const previewId = crypto.randomUUID();
            const preview: TorrentPreview = {
              previewId,
              infoHash,
              name: torrent.name || infoHash,
              totalSize,
              magnetUri,
              files,
              trackers,
              isDuplicate,
            };

            logInfo('Metadata retrieved successfully', {
              infoHash,
              name: preview.name,
              files: files.length,
              totalSize,
              trackers: trackers.length,
              elapsedMs: Date.now() - diag.startedAt,
              discoveredPeers: diag.discoveredPeers,
              connectedWires: diag.connectedWires,
            });

            this.previews.set(previewId, {
              preview,
              torrentBuffer,
              discoveredPeerAddrs: Array.from(collectedPeers),
              createdAt: Date.now(),
            });

            destroyPreviewTorrent();
            resolve(preview);
          } catch (err) {
            destroyPreviewTorrent();
            reject(err instanceof Error ? err : new Error(String(err)));
          }
        };

        torrent.on('error', (err) => {
          if (settled) return;
          settled = true;
          clearTimers(timer);
          const msg = formatErrorMessage(err);
          diag.socketErrors.push(msg);
          logError('Metadata retrieval error', {
            infoHash: torrent.infoHash || diag.infoHashHint,
            error: msg,
          });
          destroyPreviewTorrent();
          reject(err instanceof Error ? err : new Error(msg));
        });

        if (torrent.files && torrent.files.length > 0 && torrent.infoHash) {
          onMetadata();
        } else {
          torrent.once('metadata', onMetadata);
        }
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimers(timer);
          destroyPreviewTorrent();
          reject(err instanceof Error ? err : new Error(String(err)));
        }
      }
    });
  }

  cancelPreview(previewId: string): void {
    this.previews.delete(previewId);
  }

  async startDownload(payload: StartDownloadPayload): Promise<DownloadItem> {
    const cached = this.previews.get(payload.previewId);
    if (!cached) {
      throw new Error('Metadata session expired. Please inspect the magnet or torrent again.');
    }

    const { preview, torrentBuffer, discoveredPeerAddrs } = cached;
    const destination = path.resolve(payload.destination.trim());
    if (!destination) {
      throw new Error('Please choose a valid download destination folder.');
    }

    const validIndices = Array.from(
      new Set(
        payload.selectedFileIndices.filter(
          (idx) => Number.isInteger(idx) && idx >= 0 && idx < preview.files.length
        )
      )
    ).sort((a, b) => a - b);

    if (validIndices.length === 0) {
      throw new Error('Select at least one file to download.');
    }

    const existing = this.downloads.get(preview.infoHash);
    if (existing && existing.status !== 'cancelled' && existing.status !== 'failed') {
      throw new Error(`"${existing.name}" is already in your downloads list.`);
    }

    // Ensure destination exists & is writable
    await fs.promises.mkdir(destination, { recursive: true });

    const selectedSet = new Set(validIndices);
    const selectedSize = preview.files
      .filter((f) => selectedSet.has(f.index))
      .reduce((sum, f) => sum + f.length, 0);

    // Check disk space
    const disk = await getDiskSpace(destination);
    if (selectedSize > disk.freeBytes) {
      throw new Error(
        `Insufficient disk space in ${destination}. Required: ${formatBytes(selectedSize)}, available: ${formatBytes(disk.freeBytes)}.`
      );
    }

    if (torrentBuffer) {
      storeService.saveTorrentBuffer(preview.infoHash, torrentBuffer);
    }

    const files: DownloadFile[] = preview.files.map((f) => ({
      index: f.index,
      name: f.name,
      path: f.path,
      length: f.length,
      downloaded: 0,
      progress: 0,
      selected: selectedSet.has(f.index),
    }));

    const item: DownloadItem = {
      id: preview.infoHash,
      infoHash: preview.infoHash,
      magnetUri: preview.magnetUri,
      name: preview.name,
      status: 'queued',
      destination,
      totalSize: preview.totalSize,
      selectedSize,
      downloaded: 0,
      uploaded: 0,
      progress: 0,
      downloadSpeed: 0,
      uploadSpeed: 0,
      peers: 0,
      eta: null,
      ratio: 0,
      files,
      trackers: preview.trackers,
      addedAt: Date.now(),
      completedAt: null,
      selectedFileIndices: validIndices,
    };

    this.previews.delete(payload.previewId);
    if (discoveredPeerAddrs.length > 0) {
      this.seedPeerCache.set(item.id, discoveredPeerAddrs);
    }
    this.downloads.set(item.id, item);
    this.persistNow();
    this.processQueue();
    this.broadcast();
    return item;
  }

  private processQueue(): void {
    if (this.shuttingDown) return;
    const settings = storeService.getSettings();

    let activeDownloading = 0;
    for (const item of this.downloads.values()) {
      if (item.status === 'downloading' || item.status === 'metadata') {
        activeDownloading++;
      }
    }

    if (activeDownloading >= settings.maxSimultaneousDownloads) return;

    const queued = Array.from(this.downloads.values())
      .filter((d) => d.status === 'queued')
      .sort((a, b) => a.addedAt - b.addedAt);

    for (const item of queued) {
      if (activeDownloading >= settings.maxSimultaneousDownloads) break;
      activeDownloading++;
      this.activateTorrent(item, false).catch((err) => {
        this.markFailed(item, err instanceof Error ? err.message : String(err));
      });
    }
  }

  private async activateTorrent(item: DownloadItem, isSeedingResume: boolean): Promise<void> {
    if (!this.client) return;

    // Avoid duplicate active instance
    if (this.activeTorrents.has(item.id)) return;

    await fs.promises.mkdir(item.destination, { recursive: true });

    const cachedBuffer = storeService.loadTorrentBuffer(item.infoHash);
    const source: string | Buffer = cachedBuffer ?? item.magnetUri;

    if (!isSeedingResume) {
      item.status = 'downloading';
      item.error = undefined;
      this.broadcast();
    }

    const existingInClient = await this.client.get(item.infoHash);
    if (existingInClient) {
      await new Promise<void>((resolve) => {
        existingInClient.destroy({ destroyStore: false }, () => resolve());
      });
    }

    const preservedTrackers = item.trackers.length > 0 ? item.trackers : undefined;
    const torrent = this.client.add(source, {
      path: item.destination,
      announce: preservedTrackers,
      storeCacheSlots: 64,
      maxWebConns: 8,
    });

    // Immediately hand off peers already discovered during metadata inspection
    const warmPeers = this.seedPeerCache.get(item.id);
    if (warmPeers && warmPeers.length > 0) {
      this.seedPeerCache.delete(item.id);
      const injectPeers = () => {
        for (const addr of warmPeers) {
          try {
            torrent.addPeer(addr);
          } catch {
            // Ignore individual invalid/duplicate peer addresses
          }
        }
      };
      if (torrent.ready) {
        injectPeers();
      } else {
        torrent.once('_infoHash', () => setTimeout(injectPeers, 0));
      }
    }

    logInfo('Activated download torrent', {
      infoHash: item.infoHash,
      name: item.name,
      sourceType: cachedBuffer ? 'cached-torrent' : 'magnet',
      trackers: item.trackers.length,
      dhtNodes: getDhtNodeCount(this.client),
    });

    torrent.on('warning', (w) => {
      logWarn('Download torrent/tracker warning', {
        infoHash: item.infoHash,
        warning: formatErrorMessage(w),
      });
    });

    let firstWireLogged = false;
    torrent.on('wire', (_wire, addr) => {
      if (!firstWireLogged) {
        firstWireLogged = true;
        logInfo('Download connected to first peer', {
          infoHash: item.infoHash,
          peer: addr || 'unknown',
          activePeers: torrent.numPeers,
        });
      }
    });

    this.activeTorrents.set(item.id, torrent);
    this.ensureTickRunning();

    const applyFileSelection = () => {
      // Save torrent buffer once metadata arrives if not cached yet
      if (torrent.torrentFile && !storeService.loadTorrentBuffer(item.infoHash)) {
        storeService.saveTorrentBuffer(item.infoHash, Buffer.from(torrent.torrentFile));
      }

      const selectedSet = new Set(item.selectedFileIndices);
      if (torrent.pieces && torrent.pieces.length > 0) {
        torrent.deselect(0, torrent.pieces.length - 1, 0);
      }

      // Deselect unselected files first, then select desired files so shared boundary pieces remain selected
      torrent.files.forEach((file, idx) => {
        if (selectedSet.size > 0 && !selectedSet.has(idx)) {
          file.deselect();
        }
      });
      torrent.files.forEach((file, idx) => {
        if (selectedSet.size === 0 || selectedSet.has(idx)) {
          file.select();
        }
      });

      if (torrent.announce && torrent.announce.length > 0) {
        item.trackers = Array.from(new Set([...item.trackers, ...torrent.announce]));
      }
    };

    if (torrent.ready) {
      applyFileSelection();
    } else {
      torrent.once('ready', applyFileSelection);
    }

    torrent.on('error', (err) => {
      const msg = err instanceof Error ? err.message : String(err);
      this.markFailed(item, msg);
    });

    torrent.on('done', () => {
      this.syncTorrentState(item, torrent);
      if (item.status === 'downloading') {
        this.handleDownloadComplete(item, torrent);
      }
    });
  }

  private syncTorrentState(item: DownloadItem, torrent: WebTorrent.Torrent): void {
    const selectedSet = new Set(item.selectedFileIndices);
    let selectedDownloaded = 0;
    let selectedTotal = 0;
    let allSelectedDone = item.files.length > 0;

    if (torrent.files && torrent.files.length > 0) {
      item.files = torrent.files.map((tf, index) => {
        const selected = selectedSet.size === 0 || selectedSet.has(index);
        const downloaded = Math.min(tf.length, tf.downloaded);
        const progress = tf.length > 0 ? Math.min(1, downloaded / tf.length) : 1;

        if (selected) {
          selectedDownloaded += downloaded;
          selectedTotal += tf.length;
          if (progress < 1) {
            allSelectedDone = false;
          }
        }

        const existingHttpUrl =
          selected && progress >= 1
            ? httpServer.buildFileUrl(item.id, index, tf.name)
            : undefined;

        return {
          index,
          name: tf.name,
          path: tf.path,
          length: tf.length,
          downloaded,
          progress,
          selected,
          httpUrl: existingHttpUrl,
        };
      });
    } else {
      allSelectedDone = false;
    }

    item.selectedSize = selectedTotal > 0 ? selectedTotal : item.selectedSize;
    item.downloaded = selectedDownloaded;
    item.uploaded = torrent.uploaded;
    item.progress =
      item.selectedSize > 0
        ? Math.min(1, selectedDownloaded / item.selectedSize)
        : Math.min(1, torrent.progress);
    item.downloadSpeed = item.status === 'downloading' ? torrent.downloadSpeed : 0;
    item.uploadSpeed = torrent.uploadSpeed;
    item.peers = torrent.numPeers;
    item.ratio =
      item.selectedSize > 0 ? Number((item.uploaded / item.selectedSize).toFixed(2)) : 0;

    if (item.status === 'downloading') {
      const remaining = Math.max(0, item.selectedSize - item.downloaded);
      item.eta =
        item.downloadSpeed > 0 ? Math.ceil(remaining / item.downloadSpeed) : null;

      if (allSelectedDone && item.selectedSize > 0) {
        this.handleDownloadComplete(item, torrent);
      }
    } else if (item.status === 'seeding') {
      item.eta = null;
      const settings = storeService.getSettings();
      if (
        settings.seedingBehavior === 'seed_ratio' &&
        item.ratio >= settings.seedRatioLimit
      ) {
        this.finishSeeding(item, torrent);
      }
    }
  }

  private handleDownloadComplete(item: DownloadItem, torrent: WebTorrent.Torrent): void {
    if (item.status === 'completed' || item.status === 'seeding') return;

    item.progress = 1;
    item.downloaded = item.selectedSize;
    item.downloadSpeed = 0;
    item.eta = null;
    item.completedAt = Date.now();
    item.files = item.files.map((f) => ({
      ...f,
      downloaded: f.selected ? f.length : f.downloaded,
      progress: f.selected ? 1 : f.progress,
      httpUrl: f.selected ? httpServer.buildFileUrl(item.id, f.index, f.name) : undefined,
    }));

    const settings = storeService.getSettings();
    notificationService.notifyCompleted(item.name);

    if (settings.seedingBehavior === 'stop') {
      this.finishSeeding(item, torrent);
    } else {
      item.status = 'seeding';
      this.persistNow();
      this.processQueue();
      this.broadcast();
    }
  }

  private finishSeeding(item: DownloadItem, torrent: WebTorrent.Torrent): void {
    item.status = 'completed';
    item.downloadSpeed = 0;
    item.uploadSpeed = 0;
    item.peers = 0;
    item.eta = null;
    this.activeTorrents.delete(item.id);
    try {
      torrent.destroy({ destroyStore: false });
    } catch {
      // Ignore destroy errors
    }
    this.persistNow();
    this.processQueue();
    this.broadcast();
    this.stopTickIfIdle();
  }

  private markFailed(item: DownloadItem, message: string): void {
    const torrent = this.activeTorrents.get(item.id);
    if (torrent) {
      this.activeTorrents.delete(item.id);
      try {
        torrent.destroy({ destroyStore: false });
      } catch {
        // Ignore
      }
    }
    item.status = 'failed';
    item.error = message;
    item.downloadSpeed = 0;
    item.uploadSpeed = 0;
    item.peers = 0;
    item.eta = null;
    notificationService.notifyFailed(item.name, message);
    this.persistNow();
    this.processQueue();
    this.broadcast();
    this.stopTickIfIdle();
  }

  async pauseDownload(id: string): Promise<void> {
    const item = this.downloads.get(id);
    if (!item) throw new Error('Download not found.');

    if (
      item.status !== 'downloading' &&
      item.status !== 'queued' &&
      item.status !== 'metadata' &&
      item.status !== 'seeding'
    ) {
      return;
    }

    const wasSeeding = item.status === 'seeding';
    const torrent = this.activeTorrents.get(id);
    if (torrent) {
      this.syncTorrentState(item, torrent);
      this.activeTorrents.delete(id);
      await new Promise<void>((resolve) => {
        torrent.destroy({ destroyStore: false }, () => resolve());
      });
    }

    item.status = wasSeeding ? 'completed' : 'paused';
    item.downloadSpeed = 0;
    item.uploadSpeed = 0;
    item.peers = 0;
    item.eta = null;

    this.persistNow();
    this.processQueue();
    this.broadcast();
    this.stopTickIfIdle();
  }

  async resumeDownload(id: string): Promise<void> {
    const item = this.downloads.get(id);
    if (!item) throw new Error('Download not found.');
    if (
      item.status !== 'paused' &&
      item.status !== 'failed' &&
      item.status !== 'cancelled'
    ) {
      return;
    }

    const disk = await getDiskSpace(item.destination);
    const remaining = Math.max(0, item.selectedSize - item.downloaded);
    if (remaining > disk.freeBytes) {
      throw new Error(
        `Insufficient disk space to resume. Remaining: ${formatBytes(remaining)}, available: ${formatBytes(disk.freeBytes)}.`
      );
    }

    item.status = 'queued';
    item.error = undefined;
    this.persistNow();
    this.processQueue();
    this.broadcast();
  }

  async retryDownload(id: string): Promise<void> {
    const item = this.downloads.get(id);
    if (!item) throw new Error('Download not found.');

    const torrent = this.activeTorrents.get(id);
    if (torrent) {
      this.activeTorrents.delete(id);
      await new Promise<void>((resolve) => {
        torrent.destroy({ destroyStore: false }, () => resolve());
      });
    }

    item.error = undefined;
    item.status = 'queued';
    this.persistNow();
    this.processQueue();
    this.broadcast();
  }

  async cancelDownload(id: string, deleteFiles: boolean): Promise<void> {
    const item = this.downloads.get(id);
    if (!item) throw new Error('Download not found.');

    const torrent = this.activeTorrents.get(id);
    if (torrent) {
      this.activeTorrents.delete(id);
      await new Promise<void>((resolve) => {
        torrent.destroy({ destroyStore: false }, () => resolve());
      });
    }

    if (deleteFiles) {
      await this.deleteDownloadedFilesSafely(item);
      item.downloaded = 0;
      item.progress = 0;
      item.files = item.files.map((f) => ({
        ...f,
        downloaded: 0,
        progress: 0,
        httpUrl: undefined,
      }));
    }

    item.status = 'cancelled';
    item.downloadSpeed = 0;
    item.uploadSpeed = 0;
    item.peers = 0;
    item.eta = null;

    this.persistNow();
    this.processQueue();
    this.broadcast();
    this.stopTickIfIdle();
  }

  async removeDownload(id: string, deleteFiles: boolean): Promise<void> {
    const item = this.downloads.get(id);
    if (!item) return;

    const torrent = this.activeTorrents.get(id);
    if (torrent) {
      this.activeTorrents.delete(id);
      await new Promise<void>((resolve) => {
        torrent.destroy({ destroyStore: false }, () => resolve());
      });
    }

    if (deleteFiles) {
      await this.deleteDownloadedFilesSafely(item);
    }

    storeService.deleteTorrentBuffer(item.infoHash);
    this.downloads.delete(id);

    this.persistNow();
    this.processQueue();
    this.broadcast();
    this.stopTickIfIdle();
  }

  async pauseAll(): Promise<void> {
    const ids = Array.from(this.downloads.values())
      .filter(
        (d) =>
          d.status === 'downloading' ||
          d.status === 'queued' ||
          d.status === 'metadata' ||
          d.status === 'seeding'
      )
      .map((d) => d.id);

    for (const id of ids) {
      await this.pauseDownload(id);
    }
  }

  async resumeAll(): Promise<void> {
    const ids = Array.from(this.downloads.values())
      .filter((d) => d.status === 'paused')
      .map((d) => d.id);

    for (const id of ids) {
      try {
        await this.resumeDownload(id);
      } catch {
        // Continue resuming others
      }
    }
  }

  clearHistory(scope: 'completed' | 'failed' | 'all_inactive'): number {
    let removed = 0;
    for (const [id, item] of this.downloads.entries()) {
      const shouldRemove =
        (scope === 'completed' && item.status === 'completed') ||
        (scope === 'failed' && (item.status === 'failed' || item.status === 'cancelled')) ||
        (scope === 'all_inactive' &&
          (item.status === 'completed' ||
            item.status === 'failed' ||
            item.status === 'cancelled'));

      if (shouldRemove) {
        storeService.deleteTorrentBuffer(item.infoHash);
        this.downloads.delete(id);
        removed++;
      }
    }

    if (removed > 0) {
      this.persistNow();
      this.broadcast();
    }
    return removed;
  }

  applySettings(settings: AppSettings): void {
    if (this.client) {
      const dl = toThrottleRate(settings.downloadSpeedLimitKbps);
      const ul = toThrottleRate(settings.uploadSpeedLimitKbps);
      try {
        this.client.throttleDownload(dl);
        this.client.throttleUpload(ul);
      } catch (err) {
        logError('Failed to apply throttle limits', { error: formatErrorMessage(err) });
      }
    }

    if (settings.seedingBehavior === 'stop') {
      for (const item of this.downloads.values()) {
        if (item.status === 'seeding') {
          const torrent = this.activeTorrents.get(item.id);
          if (torrent) {
            this.finishSeeding(item, torrent);
          } else {
            item.status = 'completed';
          }
        }
      }
    }

    this.refreshAllHttpUrls();
    this.processQueue();
    this.broadcast();
  }

  refreshAllHttpUrls(): void {
    for (const item of this.downloads.values()) {
      this.hydrateHttpUrls(item);
    }
    this.broadcast();
  }

  private hydrateHttpUrls(item: DownloadItem): void {
    item.files = item.files.map((f) => ({
      ...f,
      httpUrl:
        f.selected && f.progress >= 1
          ? httpServer.buildFileUrl(item.id, f.index, f.name)
          : undefined,
    }));
  }

  private async deleteDownloadedFilesSafely(item: DownloadItem): Promise<void> {
    // Delete only specific files belonging to this torrent, verified inside item.destination
    const topDirs = new Set<string>();
    for (const file of item.files) {
      const fullPath = path.resolve(item.destination, file.path);
      if (!isSafeSubPath(item.destination, fullPath)) continue;

      try {
        if (fs.existsSync(fullPath)) {
          await fs.promises.rm(fullPath, { force: true });
        }
      } catch {
        // Ignore individual file errors
      }

      const relSegments = file.path.split(/[\\/]/).filter(Boolean);
      if (relSegments.length > 1 && relSegments[0]) {
        topDirs.add(path.resolve(item.destination, relSegments[0]));
      }
    }

    // Remove empty torrent subdirectories if applicable
    for (const dir of topDirs) {
      if (!isSafeSubPath(item.destination, dir)) continue;
      try {
        if (fs.existsSync(dir)) {
          const remaining = await fs.promises.readdir(dir);
          if (remaining.length === 0) {
            await fs.promises.rm(dir, { recursive: true, force: true });
          }
        }
      } catch {
        // Ignore
      }
    }
  }

  private ensureTickRunning(): void {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => {
      if (this.activeTorrents.size === 0) {
        this.stopTickIfIdle();
        return;
      }

      for (const [id, torrent] of this.activeTorrents.entries()) {
        const item = this.downloads.get(id);
        if (item) {
          this.syncTorrentState(item, torrent);
        }
      }

      this.broadcast();
      this.schedulePersist();
    }, 500);
  }

  private stopTickIfIdle(): void {
    if (this.activeTorrents.size === 0 && this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private schedulePersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistNow();
    }, 5000);
  }

  private persistNow(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    storeService.saveDownloads(Array.from(this.downloads.values()));
  }

  private broadcast(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Ignore listener errors
      }
    }
  }

  private cleanupExpiredPreviews(): void {
    const now = Date.now();
    for (const [id, entry] of this.previews.entries()) {
      if (now - entry.createdAt > 15 * 60 * 1000) {
        this.previews.delete(id);
      }
    }
  }

  async shutdown(): Promise<void> {
    this.shuttingDown = true;
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }

    // Sync final progress before persisting so unfinished downloads restore cleanly
    for (const [id, torrent] of this.activeTorrents.entries()) {
      const item = this.downloads.get(id);
      if (item) {
        this.syncTorrentState(item, torrent);
      }
    }

    this.persistNow();

    const destroyClient = (c: WebTorrent.Instance | null) =>
      new Promise<void>((resolve) => {
        if (!c) {
          resolve();
          return;
        }
        const safetyTimer = setTimeout(resolve, 3000);
        c.destroy(() => {
          clearTimeout(safetyTimer);
          resolve();
        });
      });

    await Promise.all([destroyClient(this.client), destroyClient(this.previewClient)]);
    this.client = null;
    this.previewClient = null;
    this.activeTorrents.clear();
  }
}

export const torrentEngine = new TorrentEngine();
