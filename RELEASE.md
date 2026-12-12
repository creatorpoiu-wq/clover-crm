# Clover Desktop — macOS Distribution & Auto-Update Release Guide

Clover Desktop (`com.clovercrm.desktop`) ships as a **Universal macOS app** (`arm64` Apple Silicon + `x64` Intel) with signed **Hardened Runtime** entitlements, **Apple notarization**, and silent **background auto-updates** backed by GitHub Releases (`creatorpoiu-wq/clover-crm`).

---

## 1. Required Environment Variables & Secrets

All signing, notarization, and release credentials are read strictly from environment variables (never hardcoded in the repository).

| Variable | Purpose |
| --- | --- |
| `APPLE_SIGNING_IDENTITY` | Local macOS Keychain Developer ID certificate name (e.g. `Developer ID Application: Your Name (TEAMID)`). Mapped automatically to `CSC_NAME`. |
| `CSC_LINK` | *(CI / GitHub Actions)* Base64-encoded `.p12` export of your **Developer ID Application** certificate. |
| `CSC_KEY_PASSWORD` | *(CI / GitHub Actions)* Password protecting the `.p12` certificate. |
| `APPLE_ID` | Apple ID email for `notarytool` notarization. |
| `APPLE_PASSWORD` | App-Specific Password created at [appleid.apple.com](https://appleid.apple.com) (`APPLE_APP_SPECIFIC_PASSWORD` is also accepted). |
| `APPLE_TEAM_ID` | 10-character Apple Developer Team ID (e.g. `RB4NT56GZ2`). |
| `GH_TOKEN` | GitHub personal access token (or `secrets.GITHUB_TOKEN` in CI) with `contents: write` scope for publishing releases. |

*(Optional alternative to Apple ID notarization: set `APPLE_API_KEY`, `APPLE_API_KEY_ID`, and `APPLE_API_ISSUER` for App Store Connect API Key notarization.)*

---

## 2. Release Artifacts Produced

Running `npm run build:mac` or `npm run release:mac` generates all required multi-Mac distribution and auto-updater files in `dist-desktop/`:

- `Clover-<version>-universal.dmg` — Signed, notarized drag-to-Applications installer supporting both Apple Silicon (`arm64`) and Intel (`x64`) Macs.
- `Clover-<version>-universal-mac.zip` — Signed auto-update archive consumed by Squirrel.Mac / `electron-updater`.
- `latest-mac.yml` — Cryptographic SHA-512 manifest read by `electron-updater` to verify and stage background updates.
- `*.blockmap` — Differential delta update maps for faster background downloads.

---

## 3. Releasing a New Version

### Option A: Automated Release via GitHub Actions (Recommended)
1. Configure repository secrets in **GitHub → Settings → Secrets and variables → Actions**:
   - `CSC_LINK`, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`.
2. Bump the version in `package.json` and create a matching git tag:
   ```bash
   npm version patch   # or minor / major (creates commit + vX.Y.Z tag)
   git push origin main --follow-tags
   ```
3. The workflow [`.github/workflows/release-desktop.yml`](.github/workflows/release-desktop.yml) builds the Universal `.dmg` + `.zip`, signs with Hardened Runtime (`build/entitlements.mac.plist`), notarizes via `build/notarize.js`, and publishes the release automatically to GitHub Releases.

### Option B: Local Signed & Notarized Build / Release
```bash
# 1. Bump version
npm version patch

# 2. Export signing & notarization credentials in your shell
export APPLE_SIGNING_IDENTITY="Developer ID Application: Your Name (YOURTEAMID)"
export APPLE_ID="you@example.com"
export APPLE_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="YOURTEAMID"

# 3a. Build & verify locally (no publish)
npm run build:mac

# 3b. Or build, sign, notarize & publish directly to GitHub Releases
export GH_TOKEN="ghp_your_token"
npm run release:mac
```

*(Running `npm run build:mac` without signing env vars creates an unsigned local test Universal `.dmg` and `.zip` in `dist-desktop/`.)*

---

## 4. How Automatic Background Updates Work

- **Check schedule:** Packaged Clover builds automatically check GitHub Releases 10 seconds after launch and every **4 hours** thereafter.
- **Silent download & verification:** When a newer release is published, `electron-updater` downloads the `.zip` silently in the background and verifies both the SHA-512 hash (`latest-mac.yml`) and Apple code signature before staging.
- **Non-intrusive installation:** Clover never force-restarts mid-session. Once staged:
  - A subtle **`Update available · Restart`** pill appears in the top bar.
  - **Desktop Settings (`⌘,`) → App Updates** shows current version, status, last checked time, manual **"Check for Updates"**, and **"Restart to Install Update"** (`quitAndInstall()`).
  - If the user doesn't click restart immediately, the staged update installs cleanly on next quit.
- **Custom/staging feed override (optional):** Set `CLOVER_UPDATE_FEED_URL=https://...` to point a test build at a custom HTTPS update manifest server.

---

## 5. First-Launch Verification on a Secondary Mac

### Signed & Notarized Release (Developer ID + Notarization)
1. Download `Clover-<version>-universal.dmg` from GitHub Releases on the second Mac.
2. Open the `.dmg` and drag **Clover.app** into **Applications**.
3. Launch **Clover** from `/Applications` — macOS Gatekeeper verifies the notarization ticket automatically and opens cleanly with a single standard "downloaded from the internet" confirmation.
4. Optional Terminal verification:
   ```bash
   spctl -a -vv /Applications/Clover.app
   codesign --verify --deep --strict --verbose=2 /Applications/Clover.app
   ```
   Expected output: `accepted` (`source=Notarized Developer ID`).

### Unsigned / Ad-Hoc Test Builds Only
If testing a local unsigned `.dmg` on another Mac before configuring a Developer ID certificate:
- Right-click **Clover.app** in `/Applications` → **Open** → confirm **Open** (or allow under **System Settings → Privacy & Security**).
- Note: macOS Squirrel.Mac auto-updates require a valid Developer ID signature and will report signature verification errors on unsigned builds.
