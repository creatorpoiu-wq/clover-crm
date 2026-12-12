#!/bin/bash
set -euo pipefail

# Builds ONE unified macOS /Applications/Clover.app containing:
#   1. The Clover Desktop Electron app (clover:// protocol, Command Palette, Split View, Alerts)
#   2. The embedded native macOS WidgetKit extension (Contents/PlugIns/CloverWidgetExtension.appex)
#   3. The sandboxed CloverWidgetSync helper (Contents/Resources/CloverWidgetSync)
#
# Result: ONE app, ONE setup — no separate CloverWidgetApp needed.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
WIDGET_DIR="$ROOT_DIR/macos-widget"
WIDGET_PROJECT="$WIDGET_DIR/CloverWidget.xcodeproj"
WIDGET_BUILD="$WIDGET_DIR/build"
DEST_APP="/Applications/Clover.app"
OLD_WIDGET_APP="/Applications/CloverWidgetApp.app"

echo "==> Step 1/6: Detecting Apple Development signing identity..."
SIGN_LINE="${SIGN_IDENTITY:-}"
if [ -z "$SIGN_LINE" ]; then
  SIGN_LINE="$(security find-identity -v -p codesigning 2>/dev/null | grep 'Apple Development:' | head -n 1 || true)"
fi

if [ -z "$SIGN_LINE" ]; then
  echo "Error: No 'Apple Development' signing identity found in your macOS Keychain."
  echo "Open Xcode -> Settings -> Accounts -> sign in with your Apple ID and create an Apple Development certificate."
  exit 1
fi

SIGN_HASH="$(echo "$SIGN_LINE" | awk '{print $2}')"
SIGN_NAME="$(echo "$SIGN_LINE" | sed -E 's/.*"([^"]+)".*/\1/')"

# Extract the real Apple Development Team ID from the certificate's Subject OU field
# (Note: the parenthesized ID inside CN is the cert user ID, NOT the Team ID)
TEAM_ID="${DEVELOPMENT_TEAM:-}"
if [ -z "$TEAM_ID" ]; then
  TEAM_ID="$(security find-certificate -c "$SIGN_NAME" -p 2>/dev/null \
    | openssl x509 -noout -subject 2>/dev/null \
    | sed -nE 's/.*OU=([A-Z0-9]+).*/\1/p' \
    | head -n 1 || true)"
fi
if [ -z "$TEAM_ID" ] && [ -d "$OLD_WIDGET_APP" ]; then
  TEAM_ID="$(codesign -dvv "$OLD_WIDGET_APP" 2>&1 | awk -F= '/TeamIdentifier=/{print $2}' | head -n 1 || true)"
fi

if [ -z "$SIGN_HASH" ] || [ -z "$TEAM_ID" ]; then
  echo "Error: Could not parse signing identity or Team ID from: $SIGN_LINE"
  exit 1
fi

APP_GROUP_ID="${TEAM_ID}.com.clovercrm.widget"
echo "    Identity:  $SIGN_NAME"
echo "    Team ID:   $TEAM_ID"
echo "    App Group: $APP_GROUP_ID"

echo "==> Step 2/6: Compiling Clover Desktop TypeScript..."
cd "$ROOT_DIR"
./node_modules/.bin/tsc -p desktop/tsconfig.json

echo "==> Step 3/6: Building embedded CloverWidgetExtension.appex (com.clovercrm.desktop.widget)..."
mkdir -p "$WIDGET_BUILD"
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  /Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild \
  -project "$WIDGET_PROJECT" \
  -target CloverWidgetExtension \
  -configuration Release \
  SYMROOT="$WIDGET_BUILD" \
  PRODUCT_BUNDLE_IDENTIFIER="com.clovercrm.desktop.widget" \
  DEVELOPMENT_TEAM="$TEAM_ID" \
  CODE_SIGN_STYLE=Automatic \
  build | tail -n 15

APPEX_SRC="$WIDGET_BUILD/Release/CloverWidgetExtension.appex"
if [ ! -d "$APPEX_SRC" ]; then
  echo "Error: Expected built extension at $APPEX_SRC"
  exit 1
fi
echo "    Built: $APPEX_SRC"

echo "==> Step 4/6: Compiling & signing CloverWidgetSync helper..."
SYNC_BIN="$WIDGET_BUILD/CloverWidgetSync"
SYNC_INFO_PLIST="$WIDGET_BUILD/CloverWidgetSync-Info.plist"
SYNC_ENTITLEMENTS="$WIDGET_BUILD/CloverWidgetSync.entitlements"
SDK_PATH="$(DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer /usr/bin/xcrun --sdk macosx --show-sdk-path)"
ARCH="$(uname -m)"

cat > "$SYNC_INFO_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleIdentifier</key>
  <string>com.clovercrm.desktop.widgetsync</string>
  <key>CFBundleName</key>
  <string>CloverWidgetSync</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
</dict>
</plist>
EOF

DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  /Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/swiftc \
  -O \
  -sdk "$SDK_PATH" \
  -target "${ARCH}-apple-macos14.0" \
  -framework Foundation \
  -framework WidgetKit \
  -Xlinker -sectcreate -Xlinker __TEXT -Xlinker __info_plist -Xlinker "$SYNC_INFO_PLIST" \
  "$WIDGET_DIR/CloverWidgetSync/main.swift" \
  -o "$SYNC_BIN"

cat > "$SYNC_ENTITLEMENTS" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>com.apple.security.app-sandbox</key>
  <true/>
  <key>com.apple.security.application-groups</key>
  <array>
    <string>${APP_GROUP_ID}</string>
  </array>
</dict>
</plist>
EOF

codesign --force --sign "$SIGN_HASH" \
  --identifier "com.clovercrm.desktop.widgetsync" \
  --entitlements "$SYNC_ENTITLEMENTS" \
  "$SYNC_BIN"
echo "    Signed: $SYNC_BIN"

echo "==> Step 5/6: Packaging unified Clover.app bundle..."
if [ ! -d "$ROOT_DIR/node_modules/electron/dist/Electron.app" ]; then
  node "$ROOT_DIR/node_modules/electron/install.js"
fi

./node_modules/.bin/electron-builder --mac --dir \
  -c.electronDist=node_modules/electron/dist \
  -c.mac.identity=null >/dev/null

BUILT_APP="$(find "$ROOT_DIR/dist-desktop" -maxdepth 2 -name "Clover.app" | head -n 1)"
if [ -z "$BUILT_APP" ] || [ ! -d "$BUILT_APP" ]; then
  echo "Error: Could not find packaged Clover.app in dist-desktop/"
  exit 1
fi

# Embed WidgetKit extension inside Clover.app/Contents/PlugIns/
mkdir -p "$BUILT_APP/Contents/PlugIns"
rm -rf "$BUILT_APP/Contents/PlugIns/CloverWidgetExtension.appex"
cp -R "$APPEX_SRC" "$BUILT_APP/Contents/PlugIns/CloverWidgetExtension.appex"

# Embed CloverWidgetSync helper inside Clover.app/Contents/Resources/
cp "$SYNC_BIN" "$BUILT_APP/Contents/Resources/CloverWidgetSync"
chmod +x "$BUILT_APP/Contents/Resources/CloverWidgetSync"

# Clean inside-out code signing (preserving CloverWidgetExtension.appex's sandbox entitlements!)
ELECTRON_ENTITLEMENTS="$ROOT_DIR/build/entitlements.mac.plist"

echo "    Signing embedded Electron frameworks and helpers..."
# Sign loose dylibs/helpers inside Electron Framework
find "$BUILT_APP/Contents/Frameworks" -type f \( -name "*.dylib" -o -name "chrome_crashpad_handler" -o -name "Squirrel" -o -name "ShipIt" \) | while read -r bin; do
  codesign --force --sign "$SIGN_HASH" "$bin"
done

# Sign nested frameworks
find "$BUILT_APP/Contents/Frameworks" -maxdepth 1 -name "*.framework" | while read -r fw; do
  codesign --force --sign "$SIGN_HASH" "$fw"
done

# Sign Electron Helper .app bundles
find "$BUILT_APP/Contents/Frameworks" -maxdepth 1 -name "*.app" | while read -r helper; do
  codesign --force --sign "$SIGN_HASH" --entitlements "$ELECTRON_ENTITLEMENTS" "$helper"
done

# Re-sign CloverWidgetSync inside the bundle with its sandbox + App Group entitlements
codesign --force --sign "$SIGN_HASH" \
  --identifier "com.clovercrm.desktop.widgetsync" \
  --entitlements "$SYNC_ENTITLEMENTS" \
  "$BUILT_APP/Contents/Resources/CloverWidgetSync"

# Sign main Clover.app bundle WITHOUT --deep so CloverWidgetExtension.appex retains its own sandbox signature
codesign --force --sign "$SIGN_HASH" --entitlements "$ELECTRON_ENTITLEMENTS" "$BUILT_APP"

echo "    Verifying signatures..."
codesign --verify --strict "$BUILT_APP/Contents/PlugIns/CloverWidgetExtension.appex"
codesign --verify --strict "$BUILT_APP"

echo "==> Step 6/6: Installing /Applications/Clover.app & retiring standalone CloverWidgetApp..."
if [ -d "$OLD_WIDGET_APP/Contents/PlugIns/CloverWidgetExtension.appex" ]; then
  pluginkit -r "$OLD_WIDGET_APP/Contents/PlugIns/CloverWidgetExtension.appex" 2>/dev/null || true
fi
if [ -d "$WIDGET_BUILD/Release/CloverWidgetApp.app/Contents/PlugIns/CloverWidgetExtension.appex" ]; then
  pluginkit -r "$WIDGET_BUILD/Release/CloverWidgetApp.app/Contents/PlugIns/CloverWidgetExtension.appex" 2>/dev/null || true
fi
if [ -d "$OLD_WIDGET_APP" ]; then
  echo "    Removing legacy standalone $OLD_WIDGET_APP..."
  rm -rf "$OLD_WIDGET_APP"
fi
if [ -d "$WIDGET_BUILD/Release/CloverWidgetApp.app" ]; then
  rm -rf "$WIDGET_BUILD/Release/CloverWidgetApp.app"
fi

# Close running Clover if open before swapping bundle
osascript -e 'tell application "Clover" to quit' 2>/dev/null || true
sleep 0.5

rm -rf "$DEST_APP"
cp -R "$BUILT_APP" "$DEST_APP"

echo "    Registering built-in WidgetKit extension & clover:// protocol..."
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f -R "$DEST_APP" || true
pluginkit -a "$DEST_APP/Contents/PlugIns/CloverWidgetExtension.appex" || true
pluginkit -e use -i com.clovercrm.desktop.widget || true

echo ""
echo "Done! Unified Clover.app (with built-in macOS Desktop Widget) is installed at:"
echo "  $DEST_APP"
echo ""
echo "Next steps:"
echo "  1. Open /Applications/Clover.app and sign in to Clover."
echo "  2. Press Cmd+, and click 'Auto-Connect from Signed-In Session' (one setup for both app & widget)."
echo "  3. Right-click your Mac Desktop -> Edit Widgets... -> search 'Clover Studio'."
