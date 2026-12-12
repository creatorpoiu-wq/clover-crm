# Clover macOS Desktop Widget (`WidgetKit`)

Native macOS 14+ (Sonoma & Sequoia) SwiftUI companion app + `WidgetKit` extension surfacing **Pending Inquiries**, **Upcoming Calendar**, and **Studio Notifications** directly on your Mac desktop and Notification Center with deep links back into Clover.

## Quick Setup (2 Minutes)

1. **Generate a read-only Widget Token in Clover:**
   - Open Clover → **Settings → Integrations → macOS Desktop Widget**.
   - Click **Generate Widget Token** and copy both your **Clover Base URL** and your `clv_w_...` token.
   - *(Optional)* You can also set `CLOVER_WIDGET_API_KEY` + `CLOVER_WIDGET_USER_ID` as server environment variables.

2. **Open & Run in Xcode:**
   - Open `macos-widget/CloverWidget.xcodeproj` in Xcode 15+.
   - Select your **Apple Developer Team** under *Signing & Capabilities* on both `CloverWidgetApp` and `CloverWidgetExtension` targets (and ensure the App Group `group.com.clovercrm.widget` matches in `CloverWidgetStore.swift` and both `.entitlements` files).
   - Build & Run `CloverWidgetApp`.

3. **Connect & Pin the Widget:**
   - Paste your **Clover Base URL** and **Widget Token** into the companion app and click **Save, Test & Refresh Widget**.
   - Right-click your Mac desktop → **Edit Widgets…** → search **Clover Studio** → add **Medium** or **Large**.

## Security & Offline Behavior
- Widget tokens are stored securely in **macOS Keychain** (`CloverWidgetStore.swift`), never in source code.
- The last successful `/api/widget/summary` payload is cached in the shared App Group `UserDefaults` so the widget stays populated offline (with a subtle `Offline • Cached` pill) and refreshes automatically every 15 minutes.
- Deep links open valid Clover routes (`/dashboard`, `/dashboard/calendar`, `/dashboard/hub`, `/dashboard/pipeline`) in your default browser.
