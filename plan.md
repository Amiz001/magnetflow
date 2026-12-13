# MagnetFlow — Premium Desktop Download Manager

Build a complete, production-quality Windows desktop magnet-link downloader named **MagnetFlow** for downloading legally distributable files.

The current directory is the project root. An existing `assets` directory contains the official application branding:

- `assets/logo.png` — Horizontal MagnetFlow brand logo.
- `assets/icon.png` — Square MagnetFlow application icon.

Inspect these assets before implementation. Use them exactly as provided. Do not generate replacement branding.

## 1. Technology Stack

- Electron.js
- React
- TypeScript with strict mode
- Vite
- Tailwind CSS
- WebTorrent
- Lucide React icons
- Zustand
- Electron Store
- Electron Builder
- NSIS Windows installer

Use stable, mutually compatible dependencies.

## 2. Branding and Asset Usage

### Horizontal Logo — assets/logo.png

Use this exclusively for branding inside the application:

- Sidebar header.
- About application screen.
- Application startup screen, if implemented.
- Other appropriate internal branding locations.

Preserve its original aspect ratio. Do not place it inside an unnecessary card or decorative container.

### Application Icon — assets/icon.png

Use this as the official application icon for:

- Windows executable.
- Windows taskbar.
- Desktop shortcut.
- Start menu shortcut.
- System tray.
- Windows Alt+Tab switcher.
- Installer and uninstaller.
- Native application notifications.

Generate a proper multi-resolution Windows ICO file from the supplied icon, including 16, 24, 32, 48, 64, 128 and 256px sizes.

Preserve transparency where present in the original image.

Configure Electron and Electron Builder to use the generated ICO file appropriately.

Do not use the horizontal logo as the executable icon. Do not use the square application icon as a replacement for the horizontal branding inside the sidebar.

## 3. Core Functionality

Implement all functionality using real torrent operations:

- Accept magnet URLs.
- Import local `.torrent` files.
- Retrieve torrent metadata.
- Display available files before downloading.
- Allow individual file selection.
- Allow users to select the destination directory.
- Support multiple simultaneous downloads.
- Support pause, resume, cancel, retry and remove operations.
- Display real-time download progress.
- Display download speed, upload speed, connected peers, downloaded size, total size and estimated remaining time.
- Support configurable download and upload speed limits.
- Persist download history.
- Restore unfinished downloads after application restart.
- Open completed files and their containing folders.
- Generate local HTTP download links for completed files.
- Copy generated download links.
- Configure seeding behavior.
- Display native desktop notifications for completed and failed downloads.
- Support bulk download actions.
- Handle duplicate torrents, invalid URLs, unavailable peers, network failures and insufficient disk space.

Do not simulate download operations or progress.

## 4. Brand Color Palette

Create a premium dark navy theme matching the supplied MagnetFlow branding.

### Backgrounds

- Main background: `#080C18`
- Sidebar background: `#0B1020`
- Secondary surface: `#101727`
- Elevated surface: `#151E30`
- Hover surface: `#1B263B`
- Active surface: `#172B4A`

### Brand Colors

- Primary blue: `#2563EB`
- Bright blue: `#168BFF`
- Cyan accent: `#06B6E9`
- Soft blue: `#93C5FD`
- Primary hover: `#3B82F6`

### Typography

- Primary text: `#F4F7FF`
- Secondary text: `#A0ACC2`
- Muted text: `#68758D`
- Disabled text: `#46536B`

### Borders

- Default border: `#202B40`
- Subtle border: `#182235`
- Focus border: `#3B82F6`

### Semantic Colors

- Success: `#34D399`
- Warning: `#FBBF24`
- Error: `#F87171`

Define these colors as centralized CSS design tokens.

Do not scatter hardcoded colors throughout components.

Use blue as the primary interactive accent. Reserve semantic colors for meaningful states. Ensure readable contrast throughout the application.

## 5. Design Direction — Critical Requirement

The application must NOT look like a generic AI-generated SaaS dashboard or a website wrapped inside Electron.

Create a distinctive, premium desktop software experience inspired by the design quality of Linear, Raycast, modern Windows utilities and professional download managers.

The application should feel intentionally designed, mature, responsive and professionally engineered.

### Strictly Avoid

- Generic dashboard templates.
- Excessive rounded cards.
- Generic pill-shaped status badges.
- Colorful badges for every state.
- Excessive gradients.
- Unnecessary glowing effects.
- Excessive glassmorphism.
- Generic dashboard statistic cards.
- Decorative illustrations.
- Excessive whitespace.
- Tiny typography.
- Oversized empty containers.
- Repetitive card-based layouts.
- Unnecessary icons beside every label.
- Emoji-based interface elements.
- Excessively rounded buttons.
- Generic welcome messages.
- Marketing copy inside functional screens.
- Unnecessary animations.
- Generic AI-generated empty states.
- Unnecessary section descriptions.

Every interface element should have a functional purpose.

## 6. Typography

Typography must contribute significantly to the visual identity.

Use:

- **Geist** as the primary UI typeface.
- **JetBrains Mono** for transfer speeds, technical information and numerical download statistics.

Bundle fonts locally.

Do not use Arial, Roboto, Poppins or generic template typography as the primary typeface.

Use a larger, confident typography hierarchy:

- Main page headings: 30–34px, semibold.
- Section headings: 20–24px, semibold.
- Download filenames: 15–16px, medium.
- Navigation labels: 14–15px, medium.
- Body text: 14–16px.
- Button labels: 14–15px, medium.
- Table headers: 12–13px, medium.
- Supporting information: 12–13px.
- Important numerical values: 22–28px.

Avoid 10px or 11px text for important information.

Use tabular numbers for frequently changing statistics to prevent layout shifts.

Maintain comfortable line heights and strong visual hierarchy.

## 7. Premium Custom Window Design — High Priority

The application window itself must feel like a professionally designed Windows desktop application.

Do not use the default Electron title bar or default white Windows title bar.

Implement a custom dark title bar that integrates seamlessly with the application design.

Prefer Electron's hidden title bar configuration with Windows titleBarOverlay where appropriate to preserve native window behavior. Use a fully custom frameless window only if necessary.

### Window Appearance

- Default window size: approximately 1440 × 900.
- Minimum window size: approximately 1000 × 650.
- Dark navy window background.
- Seamless integration between title bar, sidebar and main content.
- Subtle window borders where appropriate.
- Native Windows 11 rounded window corners where supported.
- No unnecessary decorative outer borders.
- No white flashes during application startup.
- No visible browser navigation elements.
- No default Electron application menu in the production interface.

### Title Bar

Design a compact, premium title bar approximately 42–48px high.

Include:

- Subtle application branding or application name.
- Appropriate draggable regions.
- Minimize control.
- Maximize and restore control.
- Close control.

The window controls should match the dark navy theme and behave consistently with Windows conventions.

Use a proper red hover state for the close control.

Avoid generic rounded icon buttons for window controls.

The title bar should look like an integrated part of MagnetFlow, not a separate toolbar placed above a website.

### Native Window Behavior

Ensure support for:

- Dragging the window.
- Double-clicking the title bar to maximize or restore.
- Window resizing from edges and corners.
- Minimize, maximize and restore.
- Windows Snap Layouts where supported.
- Multi-monitor usage.
- High-DPI display scaling.
- Correct taskbar integration.
- Alt+Tab behavior.
- Keyboard shortcuts.
- Remembering window position and dimensions.
- Restoring the previous window state safely.

Ensure all interactive title bar elements are excluded from draggable regions.

Do not sacrifice native Windows functionality for visual appearance.

### Startup Experience

Set the BrowserWindow background color to match the application background.

Show the application window when the renderer is ready to avoid white flashes or partially rendered layouts.

If a loading screen is necessary, use a minimal dark screen with the existing horizontal logo. Avoid long artificial splash-screen delays.

## 8. Main Application Layout

Create a desktop-first layout with:

- Custom title bar.
- Left navigation sidebar.
- Main download workspace.
- Optional right-side download details panel.
- Persistent bottom status bar.

The application should make efficient use of available window space.

Avoid designing it like a responsive marketing website.

### Sidebar

Use a compact sidebar approximately 220–240px wide.

Place `assets/logo.png` at the top.

Navigation items:

- All Downloads
- Downloading
- Completed
- Paused
- Failed
- Settings

Use understated plain-text download counts instead of generic pill badges.

Use a subtle blue-tinted active navigation state.

Include available disk space and a minimal storage usage indicator near the bottom.

Allow the sidebar to collapse when appropriate.

### Main Workspace

Include:

- Strong page heading.
- Prominent magnet URL input.
- Paste from clipboard action.
- Add Download button.
- Import Torrent action.
- Search functionality.
- Sorting controls.
- Filtering controls.
- Download management actions.

Keep the main workspace focused on downloading and managing files.

Do not add generic analytics dashboards.

## 9. Download List

Use a refined desktop-style table or structured list rather than oversized individual cards.

Display:

- File name.
- Appropriate file-type icon.
- Total file size.
- Download progress.
- Current download speed.
- Upload speed.
- Connected peers.
- Estimated remaining time.
- Download status.
- Contextual actions.

Use comfortable row heights, clear typography and subtle horizontal separators.

Progress bars should be clean and visually distinctive.

Represent statuses with plain text and small meaningful indicators instead of generic colorful badges.

Support:

- Single selection.
- Multiple selection.
- Bulk actions.
- Right-click context menus.
- Sorting.
- Search.
- Keyboard navigation.

Keep the layout stable as download statistics update.

## 10. Download Details Panel

When a download is selected, open a right-side details panel.

The panel should resize the main content rather than unnecessarily overlaying it.

Make the panel resizable if practical.

Include:

- Download name.
- Overall progress.
- Download and upload speeds.
- Downloaded and uploaded data.
- Connected peers.
- Estimated remaining time.
- File list with individual file progress.
- Download destination.
- Torrent information hash.
- Tracker information.
- Local HTTP download links.
- Relevant download actions.

Organize information into clear sections using spacing, typography and subtle separators.

Do not place every section inside a separate card.

## 11. Bottom Status Bar

Create a persistent native-style bottom status bar displaying:

- Total download speed.
- Total upload speed.
- Active download count.
- Network connection status.
- Available storage.

Use tabular numbers and subtle separators.

Ensure the status bar feels integrated into the application window.

## 12. System Tray Integration

Use the supplied application icon for the system tray.

Provide a functional tray context menu containing:

- Open MagnetFlow.
- Pause all downloads.
- Resume all downloads.
- Current transfer speeds.
- Quit MagnetFlow.

Support minimizing to the system tray.

Allow users to configure whether closing the window minimizes the application or exits it.

When running in the background, downloads should continue according to user settings.

Make quitting behavior explicit and predictable.

## 13. Settings

Implement a functional settings screen.

### General

- Default download location.
- Launch on Windows startup.
- Minimize to system tray.
- Close-to-tray behavior.
- Desktop notifications.
- Restore previous window size and position.

### Downloads

- Maximum simultaneous downloads.
- Download speed limit.
- Upload speed limit.
- Resume unfinished downloads on startup.
- Seeding behavior after completion.

### Appearance

- Dark theme as the default.
- Optional light theme only if it can be implemented with equal design quality.

### Advanced

- Local HTTP server configuration.
- Listening port.
- Download history management.
- Application data management.

### About

- Existing horizontal logo.
- Application name.
- Current application version.
- Relevant application information.

Persist settings locally.

## 14. Interaction and Visual Quality

- Use a consistent 4px or 8px spacing system.
- Use modest border radii, generally 6–8px.
- Use subtle borders instead of heavy shadows.
- Reserve shadows for floating menus and overlays.
- Use consistent icon sizes, generally 16–20px.
- Use restrained transitions of approximately 120–180ms.
- Avoid animating continuously changing statistics.
- Implement meaningful hover, focus, active and disabled states.
- Support keyboard navigation.
- Include accessible focus indicators.
- Provide useful keyboard shortcuts.
- Prevent layout shifts.
- Provide minimal, meaningful empty states.
- Use skeletons only where appropriate.

Prioritize usability, responsiveness and visual consistency over decoration.

## 15. Application Architecture

Maintain a clear separation between Electron main process, preload and React renderer.

### Main Process

Responsible for:

- WebTorrent client lifecycle.
- Download management.
- Filesystem operations.
- Persistent storage.
- Local HTTP server.
- Native notifications.
- System tray.
- Window management.
- IPC handlers.

### Preload

- Expose a strictly typed API using contextBridge.
- Expose only required functionality.
- Do not expose unrestricted Node.js APIs.

### Renderer

Responsible for:

- User interface.
- Application state.
- Download progress presentation.
- Settings.
- User interactions.

Use shared TypeScript types for IPC contracts.

Organize code into reusable components, services, hooks, stores and utilities.

Avoid oversized components and monolithic service files.

## 16. Security and Reliability

- Enable context isolation.
- Disable Node integration in the renderer.
- Enable renderer sandboxing where compatible.
- Configure a suitable Content Security Policy.
- Validate IPC inputs.
- Validate magnet URLs and torrent metadata.
- Prevent directory traversal.
- Restrict downloaded files to approved destination directories.
- Bind the local HTTP server to localhost by default.
- Prevent arbitrary filesystem access through HTTP endpoints.
- Do not automatically execute downloaded files.
- Handle unexpected errors gracefully.
- Throttle progress updates.
- Avoid memory leaks and duplicate event listeners.
- Properly clean up torrent clients and network connections.
- Preserve unfinished download data when closing.
- Do not delete downloaded files without explicit user confirmation.

## 17. Performance

The application must remain responsive while downloading multiple large files.

- Avoid loading complete files into memory.
- Use streaming for HTTP downloads.
- Support HTTP range requests for completed files.
- Avoid unnecessary React re-renders.
- Use efficient Zustand subscriptions.
- Virtualize long download lists if necessary.
- Keep CPU and memory usage reasonable.
- Avoid unnecessary background polling.
- Avoid unnecessary dependencies.
- Ensure packaged WebTorrent dependencies function correctly outside development mode.

## 18. Windows Executable and Installer — Mandatory

Do not stop after creating the development application.

Build the actual Windows software distribution using Electron Builder.

Configure:

- Product name: MagnetFlow
- Application ID: com.magnetflow.desktop
- Initial version: 1.0.0
- Platform: Windows
- Architecture: x64
- Installer target: NSIS
- Additional target: Portable executable
- Application icon: Generated ICO from `assets/icon.png`

### Windows Installer

Generate a branded installer named:

`MagnetFlow-Setup-1.0.0.exe`

The installer must:

- Display the correct MagnetFlow application icon.
- Use MagnetFlow branding.
- Allow users to choose the installation directory.
- Create a desktop shortcut.
- Create a Start menu shortcut.
- Register the application correctly with Windows.
- Provide an uninstall option.
- Support launching the application after installation.

Do not require Node.js, npm or development tools on the end user's computer.

### Portable Executable

Also generate:

`MagnetFlow-Portable-1.0.0.exe`

This version should run without requiring a traditional installation.

Ensure it uses the correct application icon and product metadata.

### Executable Metadata

Configure:

- Product name: MagnetFlow.
- File description: MagnetFlow Desktop Download Manager.
- Product version: 1.0.0.
- Internal application name: MagnetFlow.
- Correct application icon.

### Build Output

Place the final distributable executables inside a dedicated `release` directory.

Expected structure:

```text
release/
├── MagnetFlow-Setup-1.0.0.exe
├── MagnetFlow-Portable-1.0.0.exe
└── win-unpacked/
    └── MagnetFlow.exe
```

Configure appropriate build scripts, including:

- `npm run dev`
- `npm run typecheck`
- `npm run lint`
- `npm run build`
- `npm run dist:win`

Run the actual Windows distribution build.

Verify that the expected executable files have been generated.

Do not claim the executables were successfully created unless the build completed and the files exist.

If Windows packaging cannot complete in the current environment, identify the exact blocker and provide the command required to complete it on Windows.

Do not claim the executables are digitally signed unless a valid signing certificate has been configured.

## 19. Testing and Verification

Before completing implementation:

- Run TypeScript type checking.
- Run linting.
- Resolve compilation errors.
- Test the application using a publicly available Linux distribution torrent.
- Verify magnet metadata retrieval.
- Verify file selection.
- Verify download progress.
- Verify pause and resume.
- Verify cancellation.
- Verify download persistence.
- Verify local HTTP downloads.
- Verify system tray functionality.
- Verify custom window controls.
- Verify window resizing.
- Verify high-DPI behavior where possible.
- Verify application icons.
- Verify the production build.
- Launch the packaged executable and test core functionality where the environment permits.
- Verify installer and portable executable generation.

Clearly report any tests that could not be executed.

## 20. Execution Instructions

Implement the complete working application in the current directory.

1. Inspect the existing branding assets.
2. Initialize the project.
3. Install dependencies.
4. Configure Electron, React, Vite and TypeScript.
5. Implement the download engine.
6. Implement secure IPC communication.
7. Implement the custom desktop window.
8. Implement the complete user interface.
9. Connect every functional control to real application logic.
10. Implement persistent settings and download history.
11. Configure application icons and branding.
12. Implement system tray functionality.
13. Configure Electron Builder.
14. Run type checking and linting.
15. Resolve implementation errors.
16. Build the Windows installer and portable executable.
17. Verify generated distribution files.
18. Create a README containing setup, development, architecture and build instructions.

Do not use mock download data in the final application.

Do not leave non-functional buttons, placeholder features or unfinished screens.

Make sensible technical decisions where requirements are unspecified. Proceed without unnecessary clarification requests.

The final result must feel like a polished, independently developed Windows desktop software product with a distinctive visual identity, professional window design and fully functional download management.

Deliver the complete source code and actual Windows executable distribution files.