import { contextBridge, ipcRenderer } from 'electron';
import {
  AppUpdateState,
  AuthPhase,
  DesktopSettingsPublic,
  SplitMode,
  WidgetSummaryPayload,
} from './types';

export interface ShellStatePayload {
  authPhase: AuthPhase;
  appVersion: string;
  lastEmail: string | null;
  currentPath: string;
  currentUrl: string;
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
  isOffline: boolean;
  offlineMessage?: string;
  settings: DesktopSettingsPublic;
  summary: WidgetSummaryPayload | null;
  summaryError?: string;
  update: AppUpdateState;
  platform: NodeJS.Platform;
}

export interface DesktopAuthResult {
  ok: boolean;
  error?: string;
  message?: string;
  requiresEmailConfirmation?: boolean;
}

contextBridge.exposeInMainWorld('cloverShell', {
  getInitialState: (): Promise<ShellStatePayload> => ipcRenderer.invoke('shell:get-state'),
  navigate: (routePath: string) => ipcRenderer.invoke('shell:navigate', routePath),
  goBack: () => ipcRenderer.invoke('shell:go-back'),
  goForward: () => ipcRenderer.invoke('shell:go-forward'),
  reload: () => ipcRenderer.invoke('shell:reload'),
  openCommandPalette: () => ipcRenderer.invoke('overlay:open', 'palette'),
  openSettings: () => ipcRenderer.invoke('overlay:open', 'settings'),
  setSplitMode: (mode: SplitMode) => ipcRenderer.invoke('shell:set-split-mode', mode),
  setSecondaryPath: (routePath: string) => ipcRenderer.invoke('shell:set-secondary-path', routePath),
  refreshSummary: () => ipcRenderer.invoke('poller:refresh'),
  copyCurrentUrl: () => ipcRenderer.invoke('shell:copy-url'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  authSignIn: (payload: { email: string; password: string }): Promise<DesktopAuthResult> =>
    ipcRenderer.invoke('auth:sign-in', payload),
  authSignUp: (payload: {
    fullName: string;
    studioName: string;
    email: string;
    password: string;
  }): Promise<DesktopAuthResult> => ipcRenderer.invoke('auth:sign-up', payload),
  authForgotPassword: (payload: { email: string }): Promise<DesktopAuthResult> =>
    ipcRenderer.invoke('auth:forgot-password', payload),
  authGoogleSignIn: (): Promise<DesktopAuthResult> => ipcRenderer.invoke('auth:google-oauth'),
  onStateChange: (cb: (state: ShellStatePayload) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: ShellStatePayload) => cb(state);
    ipcRenderer.on('shell:state', handler);
    return () => ipcRenderer.removeListener('shell:state', handler);
  },
});
