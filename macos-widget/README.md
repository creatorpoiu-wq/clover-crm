# Clover macOS Desktop Widget (`WidgetKit`)

Native macOS 14+ (Sonoma & Sequoia) SwiftUI companion app + `WidgetKit` extension surfacing **Pending Inquiries**, **Upcoming Calendar**, and **Studio Notifications** directly on your Mac desktop and Notification Center with deep links back into Clover.

## Quick Setup (2 Minutes)

1. **Generate a read-only Widget Token in Clover:**
   - Open Clover → **Settings → Integrations → macOS Desktop Widget**.
   - Click **Generate Widget Token** and copy both your **Clover Base URL** and your `clv_w_...` token.
   - *(Optional)* You can also set `CLOVER_WIDGET_API_KEY` + `CLOVER_WIDGET_USER_ID` as server environment variables.

2. **Install Permanently to `/Applications` (Important!):**
   - Do **not** leave the widget running only inside Xcode's *WidgetKit Simulator* — macOS removes temporary simulator widgets as soon as Simulator closes.
   - Instead, open `macos-widget/CloverWidget.xcodeproj` in Xcode, select your **Apple Developer Team** under *Signing & Capabilities* on both targets, and run the 1-command installer:
     ```bash
     ./macos-widget/install-desktop-widget.sh
     ```
   - This builds a **Release** `CloverWidgetApp.app`, installs it into `/Applications/CloverWidgetApp.app`, and registers the WidgetKit extension permanently with macOS.

3. **Connect & Pin the Widget:**
   - Launch **CloverWidgetApp** from `/Applications`, paste your **Clover Base URL** and **Widget Token**, and click **Save, Test & Refresh Widget**.
   - Right-click your real Mac desktop → **Edit Widgets…** → search **Clover Studio** → add **Medium** or **Large**. It will stay pinned permanently even after closing Xcode and rebooting.

## Security & Offline Behavior
- Widget tokens are stored securely in **macOS Keychain** (`CloverWidgetStore.swift`), never in source code.
- The last successful `/api/widget/summary` payload is cached in the shared App Group `UserDefaults` so the widget stays populated offline (with a subtle `Offline • Cached` pill) and refreshes automatically every 15 minutes.
- Deep links open valid Clover routes (`/dashboard`, `/dashboard/calendar`, `/dashboard/hub`, `/dashboard/pipeline`) in your default browser.
