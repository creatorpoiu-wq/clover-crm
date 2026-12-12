# Clover Native Desktop App (with Built-in macOS Desktop Widget)

Unified macOS-first (cross-platform ready) Electron desktop app for **Clover** (`https://clover-crm.vercel.app`) with persistent login sessions, global `⌘K` Command Palette, Split / Quick-Reference Mode, background OS alerts, OS-level encrypted token storage (`safeStorage`), offline resilience, and the **native macOS WidgetKit Desktop Widget embedded directly inside `Clover.app`**.

## One-Step Build & Install on macOS (App + Built-in Desktop Widget)
```bash
npm run install:mac
```
This builds and installs a single unified **`/Applications/Clover.app`** containing:
- The Clover Desktop Electron app (`clover://` protocol handler)
- The embedded macOS Desktop Widget (`Contents/PlugIns/CloverWidgetExtension.appex`)
- The sandboxed `CloverWidgetSync` bridge (`Contents/Resources/CloverWidgetSync`)

No separate widget companion app is required!

## Single Setup Flow
1. Open `/Applications/Clover.app` and sign in to Clover.
2. Press **`⌘,`** (or click the gear icon) and click **"Auto-Connect from Signed-In Session"**.
   - Automatically provisions a read-only widget token using your signed-in Clover session, stores it encrypted via macOS Keychain (`safeStorage`), syncs it directly to the embedded macOS Desktop Widget, and refreshes the widget immediately.
3. Right-click your Mac desktop → **Edit Widgets…** → search **Clover Studio** → add **Medium** or **Large**.
4. Clicking any **Pending Inquiry**, **Calendar Event**, or **Notification** on your macOS desktop widget opens straight inside **Clover.app** at the exact route.

## Run Locally (Dev Mode)
```bash
npm run dev:desktop
```

## Package Standalone Installers (macOS / Windows)
```bash
# macOS (unified app + embedded widget installed to /Applications/Clover.app)
npm run install:mac

# Windows
npm run build:windows
```

## Keyboard Shortcuts
- `⌘K` / `Ctrl+K` — Command Palette (jump to any Clover route or desktop action)
- `⌘\` / `Ctrl+\` — Toggle Split / Quick-Reference Panel (`Off` → `Studio Brief` → `Side-by-Side`)
- `⌘1`–`⌘9` — Instant navigation across Home, Projects, Calendar, Inbox, Contacts, Proposals, Galleries, Print Store, Finance
- `⌘,` / `Ctrl+,` — Desktop Settings (One-click Auto-Connect, Base URL, encrypted Widget Token, background OS alerts)
- `⌘R` / `Ctrl+R` — Reload active Clover workspace
- `⌘⇧C` — Copy current Clover URL
