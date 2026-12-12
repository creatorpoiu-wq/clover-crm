import {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  session,
  shell,
  WebContentsView,
} from 'electron';
import path from 'path';
import { buildApplicationMenu, CloverTrayController } from './menu';
import {
  getMacOSWidgetStatus,
  importExistingMacOSWidgetConfig,
  MacOSWidgetStatus,
  reloadEmbeddedMacOSWidget,
  syncToEmbeddedMacOSWidget,
} from './macos-widget-bridge';
import { CloverBackgroundPoller } from './poller';
import { isInternalCloverUrl, parseCloverProtocolUrl, sanitizeCloverPath } from './protocol';
import { SecureDesktopStore } from './secure-store';
import { AppUpdateState, AuthPhase, SplitMode, WidgetSummaryPayload } from './types';
import { CloverAutoUpdater } from './updater';

const TOP_BAR_HEIGHT = 48;
const SPLIT_PANEL_WIDTH = 340;
const SECONDARY_HEADER_HEIGHT = 38;
const CLOVER_PARTITION = 'persist:clover-studio';
const BRAND_MINT_BG = '#35885B';

let mainWindow: BrowserWindow | null = null;
let workspaceView: WebContentsView | null = null;
let secondaryView: WebContentsView | null = null;
let overlayView: WebContentsView | null = null;

let store: SecureDesktopStore;
let poller: CloverBackgroundPoller;
let updater: CloverAutoUpdater;
let trayController: CloverTrayController | null = null;

let authPhase: AuthPhase = 'splash';
let currentPath = '/dashboard';
let currentUrl = '';
let isLoading = true;
let isOffline = false;
let offlineMessage = '';
let overlayMode: 'none' | 'palette' | 'settings' | 'offline' = 'none';
let latestSummary: WidgetSummaryPayload | null = null;
let summaryError: string | undefined;
let pendingProtocolPath: string | null = null;
let macWidgetStatus: MacOSWidgetStatus = {
  supported: process.platform === 'darwin',
  embedded: false,
  appGroupId: null,
};

let latestUpdateState: AppUpdateState = {
  currentVersion: app.getVersion(),
  phase: app.isPackaged ? 'idle' : 'unsupported',
  availableVersion: null,
  downloadPercent: null,
  lastCheckedAt: null,
  errorMessage: null,
  isPackaged: app.isPackaged,
};

// Enforce single instance so `clover://` links from the macOS Widget always focus this window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

// Register `clover://` protocol client
if (process.defaultApp && process.argv.length >= 2) {
  app.setAsDefaultProtocolClient('clover', process.execPath, [path.resolve(process.argv[1])]);
} else {
  app.setAsDefaultProtocolClient('clover');
}

function getTargetUrl(routePath: string): string {
  const safePath = sanitizeCloverPath(routePath);
  return `${store.getBaseUrl()}${safePath}`;
}

function showAndFocusWindow(): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function buildShellState() {
  const settings = store.getPublicSettings();
  return {
    authPhase,
    appVersion: app.getVersion(),
    lastEmail: store.getLastEmail(),
    currentPath,
    currentUrl: currentUrl || getTargetUrl(currentPath),
    canGoBack: workspaceView?.webContents.navigationHistory.canGoBack() ?? false,
    canGoForward: workspaceView?.webContents.navigationHistory.canGoForward() ?? false,
    isLoading,
    isOffline,
    offlineMessage,
    settings,
    summary: latestSummary,
    summaryError,
    update: latestUpdateState,
    platform: process.platform,
  };
}

function buildOverlayState() {
  return {
    mode: overlayMode === 'none' ? 'palette' : overlayMode,
    currentPath,
    currentUrl: currentUrl || getTargetUrl(currentPath),
    offlineMessage,
    settings: store.getPublicSettings(),
    update: latestUpdateState,
    macWidget: macWidgetStatus,
  };
}

function broadcastShellState(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('shell:state', buildShellState());
  }
  if (overlayView && !overlayView.webContents.isDestroyed() && overlayMode !== 'none') {
    overlayView.webContents.send('overlay:state', buildOverlayState());
  }
}

function layoutViews(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const [winW, winH] = mainWindow.getContentSize();
  const isAuthed = authPhase === 'authenticated';
  const contentHeight = Math.max(200, winH - TOP_BAR_HEIGHT);
  const settings = store.getPublicSettings();
  const canSplit = isAuthed && winW >= 960 && settings.splitMode !== 'off';
  const splitWidth = canSplit ? SPLIT_PANEL_WIDTH : 0;
  const primaryWidth = Math.max(360, winW - splitWidth);

  if (workspaceView) {
    if (isAuthed) {
      if (!mainWindow.contentView.children.includes(workspaceView)) {
        mainWindow.contentView.addChildView(workspaceView);
      }
      workspaceView.setBounds({
        x: 0,
        y: TOP_BAR_HEIGHT,
        width: primaryWidth,
        height: contentHeight,
      });
    } else if (mainWindow.contentView.children.includes(workspaceView)) {
      mainWindow.contentView.removeChildView(workspaceView);
    }
  }

  if (secondaryView) {
    if (canSplit && settings.splitMode === 'secondary') {
      if (!mainWindow.contentView.children.includes(secondaryView)) {
        mainWindow.contentView.addChildView(secondaryView);
      }
      secondaryView.setBounds({
        x: primaryWidth,
        y: TOP_BAR_HEIGHT + SECONDARY_HEADER_HEIGHT,
        width: splitWidth,
        height: Math.max(120, contentHeight - SECONDARY_HEADER_HEIGHT),
      });
    } else if (mainWindow.contentView.children.includes(secondaryView)) {
      mainWindow.contentView.removeChildView(secondaryView);
    }
  }

  if (overlayView) {
    if (overlayMode !== 'none') {
      // Ensure overlay is always the topmost child view
      if (mainWindow.contentView.children.includes(overlayView)) {
        mainWindow.contentView.removeChildView(overlayView);
      }
      mainWindow.contentView.addChildView(overlayView);
      overlayView.setBounds({
        x: 0,
        y: isAuthed ? TOP_BAR_HEIGHT : 0,
        width: winW,
        height: isAuthed ? contentHeight : winH,
      });
      overlayView.webContents.focus();
    } else if (mainWindow.contentView.children.includes(overlayView)) {
      mainWindow.contentView.removeChildView(overlayView);
    }
  }
}

function enterAuthenticatedWorkspace(routePath = '/dashboard'): void {
  const targetRoute = pendingProtocolPath || routePath;
  pendingProtocolPath = null;
  authPhase = 'authenticated';
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor('#FAF9F6');
  }
  navigateWorkspace(targetRoute);
  if (store.getPublicSettings().splitMode === 'secondary' && secondaryView) {
    const secPath = store.getPublicSettings().secondaryPath || '/dashboard/calendar';
    void secondaryView.webContents.loadURL(getTargetUrl(secPath)).catch(() => {});
  }
}

function enterLoginScreen(): void {
  authPhase = 'login';
  isLoading = false;
  isOffline = false;
  offlineMessage = '';
  if (overlayMode === 'offline' || overlayMode === 'palette') {
    overlayMode = 'none';
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setBackgroundColor('#FAF9F6');
  }
  layoutViews();
  broadcastShellState();
}

async function verifyDesktopSession(): Promise<boolean> {
  const baseUrl = store.getBaseUrl();
  const cloverSession = session.fromPartition(CLOVER_PARTITION);

  try {
    const res = await cloverSession.fetch(`${baseUrl}/api/desktop/auth`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as { authenticated?: boolean; user?: { email?: string } };
      if (data?.user?.email) {
        store.setLastEmail(data.user.email);
      }
      return Boolean(data?.authenticated);
    }
  } catch {
    // Fall through to legacy /api/auth check
  }

  try {
    const fallback = await cloverSession.fetch(`${baseUrl}/api/auth`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
    });
    return fallback.ok;
  } catch {
    return false;
  }
}

function openOverlay(mode: 'palette' | 'settings' | 'offline'): void {
  overlayMode = mode;
  layoutViews();
  broadcastShellState();
}

function closeOverlay(): void {
  if (overlayMode === 'offline' && isOffline) {
    // Allow dismissing offline screen only via Retry/Reload
    return;
  }
  overlayMode = 'none';
  layoutViews();
  workspaceView?.webContents.focus();
  broadcastShellState();
}

function navigateWorkspace(routePath: string): void {
  const safePath = sanitizeCloverPath(routePath);
  currentPath = safePath;
  isOffline = false;
  offlineMessage = '';
  if (overlayMode !== 'none') {
    overlayMode = 'none';
  }
  const url = getTargetUrl(safePath);
  currentUrl = url;
  showAndFocusWindow();
  layoutViews();
  broadcastShellState();
  void workspaceView?.webContents.loadURL(url).catch(() => {});
}

function setSplitMode(mode: SplitMode): void {
  store.updateSettings({ splitMode: mode });
  if (mode === 'secondary' && secondaryView) {
    const secPath = store.getPublicSettings().secondaryPath || '/dashboard/calendar';
    const currentSec = secondaryView.webContents.getURL();
    if (!currentSec || !currentSec.startsWith(store.getBaseUrl())) {
      void secondaryView.webContents.loadURL(getTargetUrl(secPath)).catch(() => {});
    }
  }
  layoutViews();
  broadcastShellState();
}

function toggleSplitMode(): void {
  const current = store.getPublicSettings().splitMode;
  const next: SplitMode = current === 'off' ? 'brief' : current === 'brief' ? 'secondary' : 'off';
  setSplitMode(next);
}

function attachWebViewNavigationRules(view: WebContentsView, isPrimary: boolean): void {
  const wc = view.webContents;

  // Intercept global desktop shortcuts even when focus is inside the Clover web workspace
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const cmdOrCtrl = process.platform === 'darwin' ? input.meta : input.control;
    if (!cmdOrCtrl) return;

    const key = input.key.toLowerCase();
    if (key === 'k' && !input.shift && !input.alt) {
      event.preventDefault();
      if (overlayMode === 'palette') closeOverlay();
      else openOverlay('palette');
    } else if (key === '\\' && !input.shift && !input.alt) {
      event.preventDefault();
      toggleSplitMode();
    } else if (key === ',' && !input.shift && !input.alt) {
      event.preventDefault();
      if (overlayMode === 'settings') closeOverlay();
      else openOverlay('settings');
    } else if (key === 'r' && !input.shift && !input.alt) {
      event.preventDefault();
      wc.reload();
    }
  });

  // External vs. internal link handling for target="_blank" popups
  wc.setWindowOpenHandler(({ url }) => {
    const baseUrl = store.getBaseUrl();
    if (isInternalCloverUrl(url, baseUrl)) {
      void wc.loadURL(url);
      return { action: 'deny' };
    }
    // Allow OAuth flows (Google / Supabase) in a clean popup if needed, otherwise open external browser
    try {
      const parsed = new URL(url);
      if (
        parsed.hostname.endsWith('accounts.google.com') ||
        parsed.hostname.endsWith('supabase.co')
      ) {
        return { action: 'allow' };
      }
    } catch {
      // fall through
    }
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  // Keep external navigations outside the app window unless they are Clover or OAuth
  wc.on('will-navigate', (event, url) => {
    const baseUrl = store.getBaseUrl();
    if (isInternalCloverUrl(url, baseUrl)) return;
    try {
      const parsed = new URL(url);
      if (
        parsed.hostname.endsWith('accounts.google.com') ||
        parsed.hostname.endsWith('supabase.co') ||
        parsed.protocol === 'about:'
      ) {
        return;
      }
    } catch {
      return;
    }
    event.preventDefault();
    void shell.openExternal(url);
  });

  if (isPrimary) {
    wc.on('did-start-loading', () => {
      isLoading = true;
      broadcastShellState();
    });

    wc.on('did-stop-loading', () => {
      isLoading = false;
      broadcastShellState();
    });

    const syncUrl = (url: string) => {
      currentUrl = url;
      let pathname = '';
      try {
        const parsed = new URL(url);
        pathname = parsed.pathname;
        currentPath = `${parsed.pathname}${parsed.search}`;
      } catch {
        // ignore
      }
      // If the Clover web app signed out and redirected to /login, transition cleanly to native Desktop Login
      if (pathname === '/login' || pathname.startsWith('/login/')) {
        enterLoginScreen();
        return;
      }
      isOffline = false;
      offlineMessage = '';
      if (overlayMode === 'offline') {
        overlayMode = 'none';
        layoutViews();
      }
      broadcastShellState();
    };

    wc.on('did-navigate', (_e, url) => syncUrl(url));
    wc.on('did-navigate-in-page', (_e, url) => syncUrl(url));

    wc.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return; // -3 is harmless aborted navigation
      isLoading = false;
      isOffline = true;
      offlineMessage = `${errorDescription || 'Unable to load Clover'} (${validatedURL || store.getBaseUrl()})`;
      overlayMode = 'offline';
      layoutViews();
      broadcastShellState();
    });
  }
}

function createMainWindow(): void {
  const savedBounds = store.getWindowBounds();
  const isMac = process.platform === 'darwin';

  mainWindow = new BrowserWindow({
    width: savedBounds?.width || 1380,
    height: savedBounds?.height || 880,
    x: savedBounds?.x,
    y: savedBounds?.y,
    minWidth: 860,
    minHeight: 620,
    title: 'Clover Studio',
    backgroundColor: BRAND_MINT_BG,
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    trafficLightPosition: isMac ? { x: 14, y: 16 } : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload-shell.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  // Load persistent session partition so Clover auth cookies stay logged in across restarts
  const cloverSession = session.fromPartition(CLOVER_PARTITION);

  workspaceView = new WebContentsView({
    webPreferences: {
      session: cloverSession,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  secondaryView = new WebContentsView({
    webPreferences: {
      session: cloverSession,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  overlayView = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload-overlay.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  overlayView.setBackgroundColor('#00000000');

  // Keep workspaceView detached during initial mint-green Splash & Login phases
  attachWebViewNavigationRules(workspaceView, true);
  attachWebViewNavigationRules(secondaryView, false);

  authPhase = 'splash';
  const rendererDir = path.resolve(__dirname, '../renderer');
  void mainWindow.loadFile(path.join(rendererDir, 'shell.html'));
  void overlayView.webContents.loadFile(path.join(rendererDir, 'overlay.html'));

  // Intercept Escape inside overlay to close Command Palette / Settings
  overlayView.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape' && overlayMode !== 'offline') {
      event.preventDefault();
      closeOverlay();
    }
  });

  // Persist window bounds cleanly
  let resizeTimer: NodeJS.Timeout | null = null;
  const saveBoundsDebounced = () => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMaximized() || mainWindow.isFullScreen()) {
      return;
    }
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      store.setWindowBounds(mainWindow.getBounds());
    }, 400);
  };

  mainWindow.on('resize', () => {
    layoutViews();
    saveBoundsDebounced();
  });
  mainWindow.on('move', saveBoundsDebounced);
  mainWindow.on('closed', () => {
    mainWindow = null;
    workspaceView = null;
    secondaryView = null;
    overlayView = null;
  });

  layoutViews();

  const initialPath = pendingProtocolPath || '/dashboard';
  pendingProtocolPath = null;

  // Check session cleanly while showing the brand mint-green Splash Screen
  void (async () => {
    const startedAt = Date.now();
    const isAuthenticated = await verifyDesktopSession();
    const elapsed = Date.now() - startedAt;
    const minSplashMs = 550;
    if (elapsed < minSplashMs) {
      await new Promise((resolve) => setTimeout(resolve, minSplashMs - elapsed));
    }

    if (!mainWindow || mainWindow.isDestroyed()) return;

    if (isAuthenticated) {
      enterAuthenticatedWorkspace(initialPath);
    } else {
      enterLoginScreen();
    }
  })();
}

function registerIpcHandlers(): void {
  ipcMain.handle('shell:get-state', () => buildShellState());
  ipcMain.handle('overlay:get-state', () => buildOverlayState());

  ipcMain.handle('shell:navigate', (_e, routePath: string) => {
    navigateWorkspace(routePath);
    return { ok: true };
  });

  ipcMain.handle('shell:go-back', () => {
    if (workspaceView?.webContents.navigationHistory.canGoBack()) {
      workspaceView.webContents.navigationHistory.goBack();
    }
  });

  ipcMain.handle('shell:go-forward', () => {
    if (workspaceView?.webContents.navigationHistory.canGoForward()) {
      workspaceView.webContents.navigationHistory.goForward();
    }
  });

  ipcMain.handle('shell:reload', () => {
    isOffline = false;
    offlineMessage = '';
    if (overlayMode === 'offline') {
      overlayMode = 'none';
      layoutViews();
    }
    if (workspaceView) {
      const target = currentUrl || getTargetUrl(currentPath);
      void workspaceView.webContents.loadURL(target).catch(() => {});
    }
    broadcastShellState();
  });

  ipcMain.handle('shell:set-split-mode', (_e, mode: SplitMode) => {
    setSplitMode(mode);
    return { ok: true };
  });

  ipcMain.handle('shell:toggle-split-mode', () => {
    toggleSplitMode();
    return { ok: true };
  });

  ipcMain.handle('shell:set-secondary-path', (_e, routePath: string) => {
    const safe = sanitizeCloverPath(routePath);
    store.updateSettings({ secondaryPath: safe });
    if (secondaryView) {
      void secondaryView.webContents.loadURL(getTargetUrl(safe)).catch(() => {});
    }
    broadcastShellState();
    return { ok: true };
  });

  ipcMain.handle('shell:copy-url', () => {
    clipboard.writeText(currentUrl || getTargetUrl(currentPath));
    return { ok: true };
  });

  ipcMain.handle('shell:open-external-current', () => {
    void shell.openExternal(currentUrl || getTargetUrl(currentPath));
    return { ok: true };
  });

  ipcMain.handle('overlay:open', (_e, mode: 'palette' | 'settings') => {
    if (overlayMode === mode) closeOverlay();
    else openOverlay(mode);
    return { ok: true };
  });

  ipcMain.handle('overlay:close', () => {
    closeOverlay();
    return { ok: true };
  });

  ipcMain.handle('settings:save', async (_e, patch) => {
    const prevBase = store.getBaseUrl();
    const result = store.updateSettings(patch || {});
    if (result.ok) {
      // Mirror settings straight into the embedded macOS Desktop Widget so there is only 1 setup
      if (macWidgetStatus.embedded) {
        await syncToEmbeddedMacOSWidget({
          baseUrl: store.getBaseUrl(),
          widgetToken: patch?.clearWidgetToken ? null : store.getWidgetToken(),
          clearToken: Boolean(patch?.clearWidgetToken),
          openInDesktopApp: true,
        }).catch(() => {});
      }
      poller.restart();
      if (store.getBaseUrl() !== prevBase) {
        navigateWorkspace('/dashboard');
      } else {
        layoutViews();
        broadcastShellState();
      }
    }
    return {
      ...result,
      widgetSynced: macWidgetStatus.embedded,
    };
  });

  ipcMain.handle('settings:auto-connect', async () => {
    const baseUrl = store.getBaseUrl();
    const cloverSession = session.fromPartition(CLOVER_PARTITION);
    try {
      const response = await cloverSession.fetch(`${baseUrl}/api/widget/token`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
      });
      if (response.status === 401) {
        return {
          ok: false,
          error: 'Please sign in to Clover in the main window first, then click Auto-Connect again.',
        };
      }
      const data = (await response.json()) as {
        success?: boolean;
        token?: string;
        error?: string;
      };
      if (!response.ok || !data?.success || !data?.token) {
        return {
          ok: false,
          error: data?.error || `Could not provision widget token (HTTP ${response.status}).`,
        };
      }

      const saved = store.updateSettings({ widgetToken: data.token });
      if (!saved.ok) {
        return saved;
      }

      const pollRes = await poller.pollNow(true);
      if (macWidgetStatus.embedded) {
        await syncToEmbeddedMacOSWidget({
          baseUrl,
          widgetToken: data.token,
          openInDesktopApp: true,
          summary: pollRes.summary || null,
        }).catch(() => {});
      }
      poller.restart();
      broadcastShellState();

      return {
        ok: true,
        settings: store.getPublicSettings(),
        summary: pollRes.summary,
        widgetSynced: macWidgetStatus.embedded,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach Clover to auto-connect.',
      };
    }
  });

  ipcMain.handle('widget:reload', async () => {
    if (!macWidgetStatus.embedded) {
      return { ok: false, error: 'Embedded macOS widget is not installed.' };
    }
    const syncRes = await syncToEmbeddedMacOSWidget({
      baseUrl: store.getBaseUrl(),
      widgetToken: store.getWidgetToken(),
      openInDesktopApp: true,
      summary: latestSummary,
    });
    if (!syncRes.ok) {
      return reloadEmbeddedMacOSWidget();
    }
    return syncRes;
  });

  ipcMain.handle('poller:refresh', async () => {
    return poller.pollNow(false);
  });

  ipcMain.handle('poller:test', async () => {
    return poller.pollNow(true);
  });

  ipcMain.handle('updater:check', async () => {
    return updater.checkForUpdates(true);
  });

  ipcMain.handle('updater:install', () => {
    return { ok: updater.quitAndInstall() };
  });

  ipcMain.handle(
    'auth:sign-in',
    async (_e, payload: { email?: string; password?: string }) => {
      const baseUrl = store.getBaseUrl();
      const cloverSession = session.fromPartition(CLOVER_PARTITION);
      const email = String(payload?.email || '').trim();
      const password = String(payload?.password || '');

      try {
        const res = await cloverSession.fetch(`${baseUrl}/api/desktop/auth`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ action: 'signin', email, password }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
        };

        if (!res.ok || !data?.success) {
          return {
            ok: false,
            error: data?.error || 'Invalid email or password.',
          };
        }

        store.setLastEmail(email);
        enterAuthenticatedWorkspace('/dashboard');
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to reach Clover to sign in.',
        };
      }
    }
  );

  ipcMain.handle(
    'auth:sign-up',
    async (
      _e,
      payload: { fullName?: string; studioName?: string; email?: string; password?: string }
    ) => {
      const baseUrl = store.getBaseUrl();
      const cloverSession = session.fromPartition(CLOVER_PARTITION);
      const email = String(payload?.email || '').trim();

      try {
        const res = await cloverSession.fetch(`${baseUrl}/api/desktop/auth`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            action: 'signup',
            fullName: payload?.fullName || '',
            studioName: payload?.studioName || '',
            email,
            password: payload?.password || '',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          authenticated?: boolean;
          requiresEmailConfirmation?: boolean;
          error?: string;
        };

        if (!res.ok || !data?.success) {
          return {
            ok: false,
            error: data?.error || 'Could not create studio account.',
          };
        }

        store.setLastEmail(email);
        if (data.authenticated) {
          enterAuthenticatedWorkspace('/dashboard/settings');
        }
        return {
          ok: true,
          requiresEmailConfirmation: Boolean(data.requiresEmailConfirmation),
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to create studio account.',
        };
      }
    }
  );

  ipcMain.handle('auth:forgot-password', async (_e, payload: { email?: string }) => {
    const baseUrl = store.getBaseUrl();
    const cloverSession = session.fromPartition(CLOVER_PARTITION);
    const email = String(payload?.email || '').trim();

    try {
      const res = await cloverSession.fetch(`${baseUrl}/api/desktop/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ action: 'forgot', email }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data?.success) {
        return { ok: false, error: data?.error || 'Could not send password reset email.' };
      }
      return { ok: true, message: data.message };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to send password reset email.',
      };
    }
  });

  ipcMain.handle('auth:google-oauth', async () => {
    const baseUrl = store.getBaseUrl();
    const cloverSession = session.fromPartition(CLOVER_PARTITION);

    try {
      const res = await cloverSession.fetch(`${baseUrl}/api/desktop/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ action: 'google' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        url?: string;
        error?: string;
      };

      if (!res.ok || !data?.success || !data?.url) {
        return { ok: false, error: data?.error || 'Unable to start Google sign-in.' };
      }

      return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        let settled = false;
        const finish = (result: { ok: boolean; error?: string }) => {
          if (settled) return;
          settled = true;
          resolve(result);
        };

        const authWin = new BrowserWindow({
          width: 500,
          height: 660,
          parent: mainWindow || undefined,
          modal: false,
          title: 'Sign in with Google — Clover',
          backgroundColor: '#FAF9F6',
          autoHideMenuBar: true,
          webPreferences: {
            session: cloverSession,
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
          },
        });

        // Strip Electron token from UA so accounts.google.com never blocks with 403 disallowed_useragent
        const cleanChromeUa = authWin.webContents
          .getUserAgent()
          .replace(/\s*Electron\/\S+/gi, '')
          .replace(/\s*Clover\/\S+/gi, '');
        authWin.webContents.setUserAgent(cleanChromeUa);

        const checkCompletion = (navUrl: string) => {
          try {
            const parsed = new URL(navUrl);
            const targetBase = new URL(baseUrl);
            if (parsed.host !== targetBase.host) return;

            if (parsed.pathname.startsWith('/dashboard')) {
              if (!authWin.isDestroyed()) authWin.close();
              enterAuthenticatedWorkspace(`${parsed.pathname}${parsed.search}`);
              finish({ ok: true });
              return;
            }

            if (parsed.pathname === '/login') {
              const errParam = parsed.searchParams.get('error');
              if (errParam) {
                if (!authWin.isDestroyed()) authWin.close();
                finish({ ok: false, error: errParam });
              }
            }
          } catch {
            // ignore
          }
        };

        authWin.webContents.on('did-navigate', (_ev, navUrl) => checkCompletion(navUrl));
        authWin.webContents.on('did-redirect-navigation', (_ev, navUrl) => checkCompletion(navUrl));
        authWin.on('closed', () => finish({ ok: false, error: 'Google sign-in was cancelled.' }));

        void authWin.loadURL(data.url!).catch(() => {
          if (!authWin.isDestroyed()) authWin.close();
          finish({ ok: false, error: 'Could not open Google sign-in window.' });
        });
      });
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Google sign-in failed.',
      };
    }
  });
}

// Handle macOS `clover://` deep links from the macOS Desktop Widget
app.on('open-url', (event, url) => {
  event.preventDefault();
  const parsedPath = parseCloverProtocolUrl(url);
  if (!parsedPath) return;
  if (mainWindow && workspaceView && authPhase === 'authenticated') {
    navigateWorkspace(parsedPath);
  } else {
    pendingProtocolPath = parsedPath;
    showAndFocusWindow();
  }
});

// Handle Windows/Linux second-instance protocol links
app.on('second-instance', (_event, argv) => {
  const protoArg = argv.find((arg) => arg.toLowerCase().startsWith('clover://'));
  if (protoArg) {
    const parsedPath = parseCloverProtocolUrl(protoArg);
    if (parsedPath) {
      if (authPhase === 'authenticated') {
        navigateWorkspace(parsedPath);
      } else {
        pendingProtocolPath = parsedPath;
        showAndFocusWindow();
      }
      return;
    }
  }
  showAndFocusWindow();
});

// Check initial launch argv for `clover://`
const initialProtoArg = process.argv.find((arg) => arg.toLowerCase().startsWith('clover://'));
if (initialProtoArg) {
  pendingProtocolPath = parseCloverProtocolUrl(initialProtoArg);
}

app.whenReady().then(async () => {
  store = new SecureDesktopStore();
  macWidgetStatus = await getMacOSWidgetStatus();

  // If the user previously configured the macOS Widget, import credentials automatically so there's zero double setup
  if (macWidgetStatus.embedded && !store.getWidgetToken()) {
    const imported = await importExistingMacOSWidgetConfig().catch(() => null);
    if (imported?.widgetToken) {
      store.updateSettings({
        baseUrl: imported.baseUrl || store.getBaseUrl(),
        widgetToken: imported.widgetToken,
      });
    }
  } else if (macWidgetStatus.embedded && store.getWidgetToken()) {
    // Ensure embedded macOS Desktop Widget is always synced with Clover Desktop's settings
    void syncToEmbeddedMacOSWidget({
      baseUrl: store.getBaseUrl(),
      widgetToken: store.getWidgetToken(),
      openInDesktopApp: true,
    }).catch(() => {});
  }

  registerIpcHandlers();

  const menuActions = {
    navigate: (routePath: string) => navigateWorkspace(routePath),
    openCommandPalette: () => {
      showAndFocusWindow();
      if (overlayMode === 'palette') closeOverlay();
      else openOverlay('palette');
    },
    openSettings: () => {
      showAndFocusWindow();
      if (overlayMode === 'settings') closeOverlay();
      else openOverlay('settings');
    },
    toggleSplitMode: () => {
      showAndFocusWindow();
      toggleSplitMode();
    },
    reloadWorkspace: () => {
      isOffline = false;
      offlineMessage = '';
      if (overlayMode === 'offline') {
        overlayMode = 'none';
        layoutViews();
      }
      workspaceView?.webContents.reload();
    },
    copyCurrentUrl: () => {
      clipboard.writeText(currentUrl || getTargetUrl(currentPath));
    },
    openCurrentInBrowser: () => {
      void shell.openExternal(currentUrl || getTargetUrl(currentPath));
    },
    refreshAlerts: () => {
      void poller.pollNow(false);
    },
    checkForUpdates: () => {
      showAndFocusWindow();
      openOverlay('settings');
      void updater.checkForUpdates(true);
    },
    showWindow: () => showAndFocusWindow(),
  };

  updater = new CloverAutoUpdater({
    onStateChange: (nextState) => {
      latestUpdateState = nextState;
      broadcastShellState();
    },
  });
  latestUpdateState = updater.getState();

  buildApplicationMenu(menuActions);
  trayController = new CloverTrayController(menuActions);

  poller = new CloverBackgroundPoller(store, {
    onSummaryUpdated: (summary, status) => {
      latestSummary = summary;
      summaryError = status.error;
      trayController?.updateSummary(summary);
      if (macWidgetStatus.embedded && summary) {
        void syncToEmbeddedMacOSWidget({
          baseUrl: store.getBaseUrl(),
          openInDesktopApp: true,
          summary,
        }).catch(() => {});
      }
      broadcastShellState();
    },
    onNavigateDeepLink: (routePath) => {
      navigateWorkspace(routePath);
    },
  });

  createMainWindow();
  poller.start();
  updater.start();

  app.on('activate', () => {
    if (!mainWindow) createMainWindow();
    else showAndFocusWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  poller?.stop();
  updater?.stop();
  trayController?.destroy();
});
