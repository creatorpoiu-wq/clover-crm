#!/bin/bash
set -euo pipefail

# Builds Universal macOS (arm64 + x64) distribution artifacts for Clover Desktop:
#   - Clover-<version>-universal.dmg       (drag-to-Applications installer)
#   - Clover-<version>-universal-mac.zip   (Squirrel.Mac auto-update archive)
#   - latest-mac.yml                       (electron-updater release manifest)
#
# Credentials are read strictly from environment variables:
#   APPLE_SIGNING_IDENTITY (mapped to CSC_NAME) or CSC_LINK + CSC_KEY_PASSWORD
#   APPLE_ID, APPLE_PASSWORD (or APPLE_APP_SPECIFIC_PASSWORD), APPLE_TEAM_ID
#   GH_TOKEN (required when passing --publish / npm run release:mac)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../.." && pwd)"
PUBLISH_MODE="never"

if [ "${1:-}" = "--publish" ]; then
  PUBLISH_MODE="always"
fi

cd "$ROOT_DIR"

echo "==> Step 1/3: Compiling Clover Desktop TypeScript..."
./node_modules/.bin/tsc -p desktop/tsconfig.json

# Map APPLE_SIGNING_IDENTITY -> CSC_NAME for electron-builder if CSC_NAME/CSC_LINK not set
if [ -n "${APPLE_SIGNING_IDENTITY:-}" ] && [ -z "${CSC_NAME:-}" ] && [ -z "${CSC_LINK:-}" ]; then
  export CSC_NAME="$APPLE_SIGNING_IDENTITY"
fi

EXTRA_ARGS=()
if [ "$PUBLISH_MODE" = "always" ]; then
  if [ -z "${GH_TOKEN:-}" ]; then
    echo "Error: GH_TOKEN is required to publish releases to GitHub Releases."
    echo "Export GH_TOKEN with a GitHub token that has 'repo' / 'contents:write' permission, then retry."
    exit 1
  fi
  echo "==> Step 2/3: Building & publishing Universal macOS release to GitHub Releases..."
else
  echo "==> Step 2/3: Building Universal macOS (.dmg + .zip + latest-mac.yml) locally..."
fi

if [ -z "${CSC_NAME:-}" ] && [ -z "${CSC_LINK:-}" ]; then
  if [ "$PUBLISH_MODE" = "always" ]; then
    echo "Warning: No Developer ID signing certificate configured (APPLE_SIGNING_IDENTITY / CSC_LINK)."
    echo "         Auto-updates on macOS require a valid Developer ID Application signature."
  else
    echo "    Note: No APPLE_SIGNING_IDENTITY or CSC_LINK set — running unsigned local build."
    echo "          Set APPLE_SIGNING_IDENTITY (or CSC_LINK + CSC_KEY_PASSWORD) for distribution signing."
    EXTRA_ARGS+=("-c.mac.identity=null")
    export SKIP_NOTARIZE=1
  fi
fi

./node_modules/.bin/electron-builder --mac --universal --publish "$PUBLISH_MODE" "${EXTRA_ARGS[@]}"

echo "==> Step 3/3: Build artifacts in dist-desktop/:"
ls -lh "$ROOT_DIR/dist-desktop/" | grep -E "(\.dmg|\.zip|latest-mac\.yml|\.blockmap)" || ls -lh "$ROOT_DIR/dist-desktop/"
