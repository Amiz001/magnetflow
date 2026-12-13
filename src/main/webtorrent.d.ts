declare module 'webtorrent' {
  import type { EventEmitter } from 'node:events';

  namespace WebTorrent {
    interface Options {
      maxConns?: number;
      nodeId?: string | Uint8Array;
      peerId?: string | Uint8Array;
      tracker?: boolean | Record<string, unknown>;
      dht?: boolean | Record<string, unknown>;
      lsd?: boolean;
      utPex?: boolean;
      utp?: boolean;
      natUpnp?: boolean | string;
      natPmp?: boolean;
      torrentPort?: number;
      dhtPort?: number;
      downloadLimit?: number;
      uploadLimit?: number;
    }

    interface TorrentOptions {
      announce?: string[];
      path?: string;
      deselect?: boolean;
      maxWebConns?: number;
      storeCacheSlots?: number;
      paused?: boolean;
      skipVerify?: boolean;
      destroyStoreOnDestroy?: boolean;
    }

    interface DestroyOptions {
      destroyStore?: boolean;
    }

    interface TorrentFile {
      readonly name: string;
      readonly path: string;
      readonly length: number;
      readonly downloaded: number;
      readonly progress: number;
      select(priority?: number): void;
      deselect(): void;
    }

    interface UtMetadataExtension extends EventEmitter {
      readonly metadataSize?: number;
      on(event: 'metadata', listener: (metadata: Uint8Array) => void): this;
      on(event: 'warning', listener: (err: Error | string) => void): this;
    }

    interface Wire extends EventEmitter {
      readonly remoteAddress?: string;
      readonly remotePort?: number;
      readonly peerId?: string;
      readonly peerExtendedHandshake?: Record<string, unknown>;
      readonly ut_metadata?: UtMetadataExtension;
      on(event: 'extended', listener: (ext: string, obj: Record<string, unknown>) => void): this;
    }

    interface Discovery extends EventEmitter {
      on(event: 'peer', listener: (peer: string, source: string) => void): this;
      on(event: 'trackerAnnounce' | 'dhtAnnounce', listener: () => void): this;
      on(event: 'warning' | 'error', listener: (err: Error | string) => void): this;
    }

    interface DhtInstance extends EventEmitter {
      readonly ready?: boolean;
      readonly nodes?: {
        toArray?: () => Array<unknown>;
      };
      address?: () => { address: string; family: string; port: number } | null;
      on(event: 'listening' | 'ready', listener: () => void): this;
      on(event: 'error' | 'warning', listener: (err: Error | string) => void): this;
    }

    interface ConnPool {
      readonly tcpServer?: EventEmitter;
      readonly utpServer?: EventEmitter;
    }

    interface Torrent extends EventEmitter {
      readonly infoHash: string;
      readonly magnetURI: string;
      readonly torrentFile: Uint8Array;
      readonly name: string;
      readonly length: number;
      readonly files: TorrentFile[];
      readonly announce: string[];
      readonly pieces: Array<unknown>;
      readonly ready: boolean;
      readonly done: boolean;
      readonly paused: boolean;
      readonly downloaded: number;
      readonly uploaded: number;
      readonly downloadSpeed: number;
      readonly uploadSpeed: number;
      readonly progress: number;
      readonly ratio: number;
      readonly numPeers: number;
      readonly timeRemaining: number;
      readonly discovery?: Discovery;
      readonly wires?: Wire[];
      select(start: number, end: number, priority?: number, notify?: () => void): void;
      deselect(start: number, end: number, priority?: number): void;
      addPeer(peer: string): boolean;
      pause(): void;
      resume(): void;
      destroy(opts?: DestroyOptions | (() => void), cb?: () => void): void;
      on(event: 'error' | 'warning', listener: (err: Error | string) => void): this;
      on(event: 'wire', listener: (wire: Wire, addr?: string) => void): this;
      on(
        event: 'metadata' | 'ready' | 'done' | 'download' | 'upload' | 'trackerAnnounce' | 'dhtAnnounce' | '_infoHash',
        listener: (...args: unknown[]) => void
      ): this;
      once(
        event: 'metadata' | 'ready' | 'done' | '_infoHash',
        listener: () => void
      ): this;
    }

    interface Instance extends EventEmitter {
      readonly torrents: Torrent[];
      readonly downloadSpeed: number;
      readonly uploadSpeed: number;
      readonly progress: number;
      readonly ratio: number;
      readonly torrentPort: number;
      readonly utp: boolean;
      readonly dht?: DhtInstance;
      readonly _connPool?: ConnPool;
      add(
        torrentId: string | Buffer | Uint8Array,
        opts?: TorrentOptions,
        ontorrent?: (torrent: Torrent) => void
      ): Torrent;
      get(torrentId: string | Buffer): Promise<Torrent | null>;
      throttleDownload(rate: number): void;
      throttleUpload(rate: number): void;
      destroy(cb?: (err?: Error | string) => void): void;
      on(event: 'error', listener: (err: Error | string) => void): this;
      on(event: 'torrent', listener: (torrent: Torrent) => void): this;
    }
  }

  class WebTorrent implements WebTorrent.Instance {
    static readonly UTP_SUPPORT: boolean;
    static readonly WEBRTC_SUPPORT: boolean;
    constructor(opts?: WebTorrent.Options);
    readonly torrents: WebTorrent.Torrent[];
    readonly downloadSpeed: number;
    readonly uploadSpeed: number;
    readonly progress: number;
    readonly ratio: number;
    readonly torrentPort: number;
    readonly utp: boolean;
    readonly dht?: WebTorrent.DhtInstance;
    readonly _connPool?: WebTorrent.ConnPool;
    add(
      torrentId: string | Buffer | Uint8Array,
      opts?: WebTorrent.TorrentOptions,
      ontorrent?: (torrent: WebTorrent.Torrent) => void
    ): WebTorrent.Torrent;
    get(torrentId: string | Buffer): Promise<WebTorrent.Torrent | null>;
    throttleDownload(rate: number): void;
    throttleUpload(rate: number): void;
    destroy(cb?: (err?: Error | string) => void): void;
    addListener(eventName: string | symbol, listener: (...args: unknown[]) => void): this;
    on(event: 'error', listener: (err: Error | string) => void): this;
    on(event: 'torrent', listener: (torrent: WebTorrent.Torrent) => void): this;
    on(eventName: string | symbol, listener: (...args: unknown[]) => void): this;
    once(eventName: string | symbol, listener: (...args: unknown[]) => void): this;
    removeListener(eventName: string | symbol, listener: (...args: unknown[]) => void): this;
    off(eventName: string | symbol, listener: (...args: unknown[]) => void): this;
    removeAllListeners(event?: string | symbol): this;
    setMaxListeners(n: number): this;
    getMaxListeners(): number;
    listeners(eventName: string | symbol): Array<(...args: unknown[]) => void>;
    rawListeners(eventName: string | symbol): Array<(...args: unknown[]) => void>;
    emit(eventName: string | symbol, ...args: unknown[]): boolean;
    listenerCount(eventName: string | symbol, listener?: (...args: unknown[]) => void): number;
    prependListener(eventName: string | symbol, listener: (...args: unknown[]) => void): this;
    prependOnceListener(eventName: string | symbol, listener: (...args: unknown[]) => void): this;
    eventNames(): Array<string | symbol>;
  }

  export default WebTorrent;
}
