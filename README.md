# MagnetFlow

MagnetFlow is a Windows desktop magnet-link and BitTorrent download manager built with Electron, React, TypeScript, Tailwind CSS, Zustand, and WebTorrent. It is designed for reliable transfers of legally distributable files such as Linux distributions, open-source releases, and public datasets.

## Features

- **Real BitTorrent Engine (WebTorrent)**: Magnet link metadata retrieval, local `.torrent` import (via button or drag-and-drop), selective individual file downloads, concurrent queue management, pause, resume, cancel, retry, remove, and bulk actions.
- **Speed & Seeding Controls**: Configurable download/upload speed limits, maximum simultaneous downloads, automatic resume of unfinished downloads across restarts, and configurable seeding rules (stop immediately, seed until ratio, or seed indefinitely).
- **Local HTTP Streaming Server**: Localhost-bound (`127.0.0.1`) HTTP file server for completed downloads with full HTTP `Range` request (`206 Partial Content`) support and one-click link copying.
- **Native Windows Desktop Experience**: Custom dark navy integrated title bar using Electron `titleBarOverlay` (preserving Windows 11 Snap Layouts, native rounded corners, edge resizing, and high-DPI scaling), window state persistence, system tray with live transfer speeds and controls, and native Windows notifications.
- **Branding & Multi-Resolution Icons**: Official MagnetFlow horizontal logo (`assets/logo.png`) and square app icon (`assets/Icon.png`) compiled into a 7-resolution Windows ICO (`16, 24, 32, 48, 64, 128, 256px`).

## Architecture

```text
magnetflow/
├── assets/                   # Official branding assets (logo.png, Icon.png)
├── build/                    # Generated multi-resolution icon.ico & icon.png
├── scripts/
│   ├── generate-icons.mjs    # Multi-resolution 32-bit RGBA ICO generator
│   ├── build-electron.mjs    # esbuild bundler for main (ESM) and preload (CJS)
│   └── dev.mjs               # Vite dev server + Electron launcher
├── src/
│   ├── shared/               # Shared IPC channels, strict types, formatters
│   ├── main/                 # Electron main process
│   │   ├── index.ts          # App lifecycle, single-instance lock, shutdown
│   │   ├── torrentEngine.ts  # WebTorrent client, metadata preview, queue, limits
│   │   ├── httpServer.ts     # Localhost HTTP server with Range streaming
│   │   ├── storeService.ts   # electron-store settings, history, window bounds
│   │   ├── windowManager.ts  # BrowserWindow, titleBarOverlay, safe bounds restore
│   │   ├── trayManager.ts    # System tray icon, tooltip, and dynamic menu
│   │   ├── notificationService.ts
│   │   ├── diskService.ts    # Drive space checks via fs.statfs
│   │   ├── paths.ts          # Packaged resource lookup & path traversal guards
│   │   └── ipcHandlers.ts    # Validated IPC endpoints
│   ├── preload/
│   │   └── index.ts          # Strict contextBridge API (sandbox + contextIsolation)
│   └── renderer/             # React + TypeScript + Tailwind UI
│       ├── styles/tokens.css # Centralized design tokens (Dark Navy + Light)
│       ├── store/            # Zustand state store
│       ├── hooks/            # Global keyboard shortcuts
│       └── components/       # TitleBar, Sidebar, Toolbar, DownloadTable,
│                             # DetailsPanel, AddTorrentModal, ContextMenu,
│                             # ConfirmDialog, SettingsView, StatusBar
├── electron-builder.yml      # Windows x64 NSIS installer + Portable config
└── release/                  # Built Windows distributables (after dist:win)
```

## Security Model

- `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true` enabled on `BrowserWindow`.
- Strict Content Security Policy in `src/renderer/index.html`.
- Preload script exposes only typed, explicit IPC operations through `contextBridge`.
- Path traversal checks (`isSafeSubPath`) guard file open, file deletion, and local HTTP serving.
- Local HTTP server binds strictly to `127.0.0.1` and serves only completed selected files registered in MagnetFlow.
- Downloaded files are never automatically executed and are never deleted without explicit user confirmation.

## Setup & Development

### Prerequisites

- Windows 10/11 (x64)
- Node.js 20+ (tested on Node.js 22) and npm 10+
- Trusted HTTPS access to `https://registry.npmjs.org` and GitHub Releases (for Electron & Electron Builder binaries)

> **Note for Corporate / Firewalled Networks (SSL Inspection):**  
> If your network uses an HTTPS-inspecting firewall (e.g., Fortinet FortiGate), ensure your organization's root CA certificate is installed in the Windows **Trusted Root Certification Authorities** store (or configured via `NODE_EXTRA_CA_CERTS`) before running `npm install`.

### Install Dependencies

```powershell
npm install
```

### Run in Development Mode

```powershell
npm run dev
```

### Type Check & Lint

```powershell
npm run typecheck
npm run lint
```

### Production Build

```powershell
npm run build
```

## Building Windows Executables (Installer & Portable)

Run the Electron Builder Windows x64 packaging script:

```powershell
npm run dist:win
```

Expected output in `release/`:

```text
release/
├── MagnetFlow-Setup-1.0.0.exe      # Branded NSIS installer (custom install dir, shortcuts, uninstaller)
├── MagnetFlow-Portable-1.0.0.exe   # Standalone portable executable
└── win-unpacked/
    └── MagnetFlow.exe              # Unpacked executable
```

Note: Executables produced locally are unsigned unless a code-signing certificate is configured in your build environment.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl+L` / `Ctrl+N` | Focus magnet URL input |
| `Ctrl+O` | Import `.torrent` file |
| `Ctrl+K` | Filter downloads |
| `Ctrl+B` | Toggle sidebar |
| `Ctrl+,` | Open Settings |
| `Ctrl+A` | Select all visible downloads |
| `Up` / `Down` | Navigate downloads |
| `Enter` | Open details panel for selected download |
| `Delete` | Remove selected download(s) (with confirmation) |
| `Escape` | Close modal, context menu, or details panel |
