import { execFile, spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { WidgetSummaryPayload } from './types';

export interface MacOSWidgetStatus {
  supported: boolean;
  embedded: boolean;
  appGroupId: string | null;
}

interface SyncHelperPayload {
  appGroupId: string;
  baseUrl?: string;
  widgetToken?: string;
  clearToken?: boolean;
  openInDesktopApp?: boolean;
  cachedSummaryJson?: string;
}

interface HelperResponse {
  ok: boolean;
  baseUrl?: string;
  widgetToken?: string;
  openInDesktopApp?: boolean;
  error?: string;
}

/**
 * Resolves the bundled CloverWidgetSync helper inside Clover.app/Contents/Resources/
 * (or the local build folder during dev runs).
 */
function findSyncHelperPath(): string | null {
  if (process.platform !== 'darwin') return null;

  const candidates = [
    path.join(process.resourcesPath, 'CloverWidgetSync'),
    path.resolve(__dirname, '../../macos-widget/build/CloverWidgetSync'),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Resolves the App Group ID directly from the embedded CloverWidgetExtension.appex Info.plist
 * so the Team Identifier prefix always matches the signed macOS WidgetKit extension.
 */
function findEmbeddedWidgetPlistPath(): string | null {
  if (process.platform !== 'darwin') return null;

  const appContentsDir = path.resolve(process.resourcesPath, '..');
  const candidates = [
    path.join(appContentsDir, 'PlugIns', 'CloverWidgetExtension.appex', 'Contents', 'Info.plist'),
    '/Applications/Clover.app/Contents/PlugIns/CloverWidgetExtension.appex/Contents/Info.plist',
    path.resolve(
      __dirname,
      '../../macos-widget/build/Release/CloverWidgetExtension.appex/Contents/Info.plist'
    ),
  ];

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {
      // ignore
    }
  }
  return null;
}

let cachedAppGroupId: string | null | undefined;

async function resolveAppGroupId(): Promise<string | null> {
  if (cachedAppGroupId !== undefined) return cachedAppGroupId;
  if (process.platform !== 'darwin') {
    cachedAppGroupId = null;
    return null;
  }

  const plistPath = findEmbeddedWidgetPlistPath();
  if (!plistPath) {
    cachedAppGroupId = null;
    return null;
  }

  return new Promise((resolve) => {
    execFile(
      '/usr/libexec/PlistBuddy',
      ['-c', 'Print :CloverAppGroupID', plistPath],
      { timeout: 3000 },
      (err, stdout) => {
        if (err) {
          cachedAppGroupId = null;
          resolve(null);
          return;
        }
        const trimmed = (stdout || '').trim();
        if (trimmed && !trimmed.includes('$(')) {
          cachedAppGroupId = trimmed;
          resolve(trimmed);
        } else {
          cachedAppGroupId = null;
          resolve(null);
        }
      }
    );
  });
}

function runHelper(
  helperPath: string,
  args: string[],
  stdinJson?: unknown
): Promise<HelperResponse> {
  return new Promise((resolve) => {
    const child = spawn(helperPath, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
      resolve({ ok: false, error: 'Widget sync helper timed out.' });
    }, 5000);

    child.stdout.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ ok: false, error: err.message });
    });
    child.on('close', () => {
      clearTimeout(timer);
      try {
        const parsed = JSON.parse(stdout.trim()) as HelperResponse;
        resolve(parsed);
      } catch {
        resolve({
          ok: false,
          error: stderr.trim() || stdout.trim() || 'Unexpected response from widget helper.',
        });
      }
    });

    if (stdinJson !== undefined) {
      child.stdin.write(JSON.stringify(stdinJson));
    }
    child.stdin.end();
  });
}

export async function getMacOSWidgetStatus(): Promise<MacOSWidgetStatus> {
  if (process.platform !== 'darwin') {
    return { supported: false, embedded: false, appGroupId: null };
  }
  const helperPath = findSyncHelperPath();
  const appGroupId = await resolveAppGroupId();
  return {
    supported: true,
    embedded: Boolean(helperPath && appGroupId),
    appGroupId,
  };
}

/**
 * Syncs Clover Desktop settings (and optional latest summary snapshot) directly
 * into the embedded macOS WidgetKit extension's App Group and triggers an immediate refresh.
 */
export async function syncToEmbeddedMacOSWidget(params: {
  baseUrl?: string;
  widgetToken?: string | null;
  clearToken?: boolean;
  openInDesktopApp?: boolean;
  summary?: WidgetSummaryPayload | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'darwin') {
    return { ok: false, error: 'Not macOS' };
  }
  const helperPath = findSyncHelperPath();
  const appGroupId = await resolveAppGroupId();
  if (!helperPath || !appGroupId) {
    return { ok: false, error: 'Embedded macOS widget helper not found.' };
  }

  const payload: SyncHelperPayload = {
    appGroupId,
    baseUrl: params.baseUrl,
    openInDesktopApp: params.openInDesktopApp ?? true,
  };

  if (params.clearToken) {
    payload.clearToken = true;
  } else if (params.widgetToken && params.widgetToken.trim()) {
    payload.widgetToken = params.widgetToken.trim();
  }

  if (params.summary) {
    payload.cachedSummaryJson = JSON.stringify(params.summary);
  }

  const res = await runHelper(helperPath, ['--sync'], payload);
  return { ok: Boolean(res.ok), error: res.error };
}

/**
 * Imports any existing Base URL / Widget Token previously saved in the shared App Group
 * (e.g. from an earlier standalone CloverWidgetApp setup) so users never have to set up twice.
 */
export async function importExistingMacOSWidgetConfig(): Promise<{
  baseUrl?: string;
  widgetToken?: string;
} | null> {
  if (process.platform !== 'darwin') return null;
  const helperPath = findSyncHelperPath();
  const appGroupId = await resolveAppGroupId();
  if (!helperPath || !appGroupId) return null;

  const res = await runHelper(helperPath, ['--import', appGroupId]);
  if (!res.ok) return null;
  if (!res.baseUrl && !res.widgetToken) return null;
  return {
    baseUrl: res.baseUrl || undefined,
    widgetToken: res.widgetToken || undefined,
  };
}

export async function reloadEmbeddedMacOSWidget(): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'darwin') return { ok: false, error: 'Not macOS' };
  const helperPath = findSyncHelperPath();
  if (!helperPath) return { ok: false, error: 'Embedded macOS widget helper not found.' };
  const res = await runHelper(helperPath, ['--reload']);
  return { ok: Boolean(res.ok), error: res.error };
}
