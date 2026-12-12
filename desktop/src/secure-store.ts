import { app, safeStorage } from 'electron';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_BASE_URL,
  DesktopSettingsPublic,
  PersistedDesktopConfig,
  SplitMode,
  WindowBoundsState,
} from './types';

const CONFIG_FILENAME = 'clover-desktop-config.json';

function normalizeBaseUrl(raw?: string | null): string {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_BASE_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // fallback below
  }
  return DEFAULT_BASE_URL;
}

function defaultConfig(): PersistedDesktopConfig {
  return {
    baseUrl: DEFAULT_BASE_URL,
    encryptedWidgetToken: null,
    widgetTokenHint: null,
    alertsEnabled: true,
    pollIntervalMinutes: 5,
    splitMode: 'off',
    secondaryPath: '/dashboard/calendar',
  };
}

export class SecureDesktopStore {
  private configPath: string;
  private config: PersistedDesktopConfig;

  constructor() {
    this.configPath = path.join(app.getPath('userData'), CONFIG_FILENAME);
    this.config = this.loadFromDisk();
  }

  private loadFromDisk(): PersistedDesktopConfig {
    try {
      if (!fs.existsSync(this.configPath)) {
        return defaultConfig();
      }
      const raw = fs.readFileSync(this.configPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedDesktopConfig>;
      return {
        ...defaultConfig(),
        ...parsed,
        baseUrl: normalizeBaseUrl(parsed.baseUrl),
        pollIntervalMinutes: Math.max(1, Math.min(60, Number(parsed.pollIntervalMinutes) || 5)),
        splitMode:
          parsed.splitMode === 'brief' || parsed.splitMode === 'secondary'
            ? parsed.splitMode
            : 'off',
        secondaryPath:
          typeof parsed.secondaryPath === 'string' && parsed.secondaryPath.startsWith('/dashboard')
            ? parsed.secondaryPath
            : '/dashboard/calendar',
      };
    } catch {
      return defaultConfig();
    }
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
    } catch (err) {
      console.error('[Clover Desktop] Failed to persist config:', err);
    }
  }

  getBaseUrl(): string {
    return normalizeBaseUrl(this.config.baseUrl);
  }

  getWidgetToken(): string | null {
    const encoded = this.config.encryptedWidgetToken;
    if (!encoded) return null;
    try {
      if (!safeStorage.isEncryptionAvailable()) {
        return null;
      }
      const buf = Buffer.from(encoded, 'base64');
      const decrypted = safeStorage.decryptString(buf).trim();
      return decrypted || null;
    } catch {
      return null;
    }
  }

  setWidgetToken(token: string | null): boolean {
    const trimmed = (token || '').trim();
    if (!trimmed) {
      this.config.encryptedWidgetToken = null;
      this.config.widgetTokenHint = null;
      this.saveToDisk();
      return true;
    }

    if (!safeStorage.isEncryptionAvailable()) {
      return false;
    }

    const encrypted = safeStorage.encryptString(trimmed);
    this.config.encryptedWidgetToken = encrypted.toString('base64');
    this.config.widgetTokenHint = trimmed.slice(-4);
    this.saveToDisk();
    return true;
  }

  getPublicSettings(): DesktopSettingsPublic {
    return {
      baseUrl: this.getBaseUrl(),
      hasWidgetToken: Boolean(this.config.encryptedWidgetToken && this.getWidgetToken()),
      widgetTokenHint: this.config.widgetTokenHint || null,
      alertsEnabled: this.config.alertsEnabled,
      pollIntervalMinutes: this.config.pollIntervalMinutes,
      splitMode: this.config.splitMode,
      secondaryPath: this.config.secondaryPath,
    };
  }

  updateSettings(patch: {
    baseUrl?: string;
    widgetToken?: string;
    clearWidgetToken?: boolean;
    alertsEnabled?: boolean;
    pollIntervalMinutes?: number;
    splitMode?: SplitMode;
    secondaryPath?: string;
  }): { ok: boolean; error?: string; settings: DesktopSettingsPublic } {
    if (typeof patch.baseUrl === 'string' && patch.baseUrl.trim()) {
      this.config.baseUrl = normalizeBaseUrl(patch.baseUrl);
    }

    if (patch.clearWidgetToken) {
      this.setWidgetToken(null);
    } else if (typeof patch.widgetToken === 'string' && patch.widgetToken.trim()) {
      const saved = this.setWidgetToken(patch.widgetToken);
      if (!saved) {
        return {
          ok: false,
          error: 'OS secure credential storage is unavailable on this system.',
          settings: this.getPublicSettings(),
        };
      }
    }

    if (typeof patch.alertsEnabled === 'boolean') {
      this.config.alertsEnabled = patch.alertsEnabled;
    }

    if (typeof patch.pollIntervalMinutes === 'number' && Number.isFinite(patch.pollIntervalMinutes)) {
      this.config.pollIntervalMinutes = Math.max(1, Math.min(60, Math.round(patch.pollIntervalMinutes)));
    }

    if (patch.splitMode === 'off' || patch.splitMode === 'brief' || patch.splitMode === 'secondary') {
      this.config.splitMode = patch.splitMode;
    }

    if (typeof patch.secondaryPath === 'string' && patch.secondaryPath.startsWith('/')) {
      this.config.secondaryPath = patch.secondaryPath;
    }

    this.saveToDisk();
    return { ok: true, settings: this.getPublicSettings() };
  }

  getWindowBounds(): WindowBoundsState | undefined {
    return this.config.windowBounds;
  }

  setWindowBounds(bounds: WindowBoundsState): void {
    this.config.windowBounds = bounds;
    this.saveToDisk();
  }

  getLastEmail(): string | null {
    return typeof this.config.lastEmail === 'string' && this.config.lastEmail.trim()
      ? this.config.lastEmail.trim()
      : null;
  }

  setLastEmail(email: string | null): void {
    const clean = (email || '').trim();
    this.config.lastEmail = clean || null;
    this.saveToDisk();
  }
}
