#!/bin/bash
set -euo pipefail

# Installs CloverWidgetApp.app permanently into /Applications so macOS Desktop Widgets
# stay pinned on your desktop even after closing Xcode and WidgetKit Simulator.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_PATH="$SCRIPT_DIR/CloverWidget.xcodeproj"
DERIVED_DIR="$HOME/Library/Developer/Xcode/DerivedData"
DEST_APP="/Applications/CloverWidgetApp.app"

# Find the user's Development Team ID from their most recent Xcode build or signing identity
TEAM_ID="${DEVELOPMENT_TEAM:-}"
if [ -z "$TEAM_ID" ]; then
  EXISTING_APP="$(find "$DERIVED_DIR" -maxdepth 5 -name "CloverWidgetApp.app" 2>/dev/null | head -n 1 || true)"
  if [ -n "$EXISTING_APP" ]; then
    TEAM_ID="$(codesign -dvv "$EXISTING_APP" 2>&1 | awk -F= '/TeamIdentifier=/{print $2}' | head -n 1 || true)"
  fi
fi

if [ -x "/Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild" ] && [ -n "$TEAM_ID" ] && [ "$TEAM_ID" != "not set" ]; then
  echo "Building Release CloverWidgetApp.app with Team $TEAM_ID..."
  BUILD_OUT="$SCRIPT_DIR/build"
  DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
    /Applications/Xcode.app/Contents/Developer/usr/bin/xcodebuild \
    -project "$PROJECT_PATH" \
    -target CloverWidgetApp \
    -configuration Release \
    SYMROOT="$BUILD_OUT" \
    DEVELOPMENT_TEAM="$TEAM_ID" \
    build
  SOURCE_APP="$BUILD_OUT/Release/CloverWidgetApp.app"
else
  SOURCE_APP="$(find "$DERIVED_DIR" -maxdepth 5 -name "CloverWidgetApp.app" 2>/dev/null | head -n 1 || true)"
fi

if [ -z "${SOURCE_APP:-}" ] || [ ! -d "$SOURCE_APP" ]; then
  echo "Error: Could not find built CloverWidgetApp.app."
  echo "Open macos-widget/CloverWidget.xcodeproj in Xcode, select CloverWidgetApp scheme, press Cmd+B, then re-run this script."
  exit 1
fi

echo "Installing $SOURCE_APP -> $DEST_APP..."
rm -rf "$DEST_APP"
cp -R "$SOURCE_APP" "$DEST_APP"

echo "Registering WidgetKit extension with macOS..."
pluginkit -a "$DEST_APP/Contents/PlugIns/CloverWidgetExtension.appex" || true
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$DEST_APP" || true

echo "Launching CloverWidgetApp from /Applications..."
open "$DEST_APP"

echo ""
echo "Done! CloverWidgetApp is now permanently installed in /Applications."
echo "Right-click your Mac desktop -> Edit Widgets... -> search 'Clover Studio' to pin Medium or Large permanently."
