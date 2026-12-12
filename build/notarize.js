/**
 * electron-builder afterSign hook for Apple notarization (macOS).
 * Reads credentials strictly from environment variables — never hardcoded.
 *
 * Supported env combinations:
 *   1. Apple ID + App-Specific Password + Team ID:
 *        APPLE_ID, APPLE_PASSWORD (or APPLE_APP_SPECIFIC_PASSWORD), APPLE_TEAM_ID
 *   2. App Store Connect API Key:
 *        APPLE_API_KEY, APPLE_API_KEY_ID, APPLE_API_ISSUER
 *
 * If notarization env vars are not present (e.g. local ad-hoc / unsigned build),
 * notarization is skipped cleanly with an informational message.
 */

const path = require('path');

exports.default = async function afterSign(context) {
  const { electronPlatformName, appOutDir } = context;
  if (electronPlatformName !== 'darwin') {
    return;
  }

  if (process.env.SKIP_NOTARIZE === '1' || process.env.SKIP_NOTARIZE === 'true') {
    console.log('[notarize] Skipping notarization (SKIP_NOTARIZE is set).');
    return;
  }

  const appleId = process.env.APPLE_ID;
  const appleIdPassword = process.env.APPLE_PASSWORD || process.env.APPLE_APP_SPECIFIC_PASSWORD;
  const teamId = process.env.APPLE_TEAM_ID;

  const appleApiKey = process.env.APPLE_API_KEY;
  const appleApiKeyId = process.env.APPLE_API_KEY_ID;
  const appleApiIssuer = process.env.APPLE_API_ISSUER;

  const hasAppleIdCreds = Boolean(appleId && appleIdPassword && teamId);
  const hasApiKeyCreds = Boolean(appleApiKey && appleApiKeyId && appleApiIssuer);

  if (!hasAppleIdCreds && !hasApiKeyCreds) {
    console.log(
      '[notarize] Skipping Apple notarization — set APPLE_ID + APPLE_PASSWORD + APPLE_TEAM_ID (or App Store Connect API key vars) to enable.'
    );
    return;
  }

  const appName = context.packager.appInfo.productFilename;
  const appPath = path.join(appOutDir, `${appName}.app`);

  let notarize;
  try {
    ({ notarize } = require('@electron/notarize'));
  } catch (err) {
    console.warn(
      '[notarize] @electron/notarize is not installed; skipping notarization.',
      err instanceof Error ? err.message : err
    );
    return;
  }

  console.log(`[notarize] Submitting ${appPath} to Apple notarytool...`);

  const options = hasApiKeyCreds
    ? {
        tool: 'notarytool',
        appPath,
        appleApiKey,
        appleApiKeyId,
        appleApiIssuer,
      }
    : {
        tool: 'notarytool',
        appPath,
        appleId,
        appleIdPassword,
        teamId,
      };

  await notarize(options);
  console.log(`[notarize] Successfully notarized & stapled ${appPath}`);
};
