import { contextBridge, ipcRenderer } from 'electron';
import { AppUpdateState, DesktopSettingsPublic, SplitMode } from './types';

export interface OverlayStatePayload {
  mode: 'palette' | 'settings' | 'offline';
  currentPath: string;
  currentUrl: string;
  offlineMessage?: string;
  settings: DesktopSettingsPublic;
  update?: AppUpdateState;
  macWidget?: {
    supported: boolean;
    embedded: boolean;
    appGroupId: string | null;
  };
}

contextBridge.exposeInMainWorld('cloverOverlay', {
  getState: (): Promise<OverlayStatePayload> => ipcRenderer.invoke('overlay:get-state'),
  close: () => ipcRenderer.invoke('overlay:close'),
  navigate: (routePath: string) => ipcRenderer.invoke('shell:navigate', routePath),
  reload: () => ipcRenderer.invoke('shell:reload'),
  toggleSplitMode: () => ipcRenderer.invoke('shell:toggle-split-mode'),
  copyCurrentUrl: () => ipcRenderer.invoke('shell:copy-url'),
  openCurrentInBrowser: () => ipcRenderer.invoke('shell:open-external-current'),
  refreshAlerts: () => ipcRenderer.invoke('poller:refresh'),
  saveSettings: (patch: {
    baseUrl?: string;
    widgetToken?: string;
    clearWidgetToken?: boolean;
    alertsEnabled?: boolean;
    pollIntervalMinutes?: number;
    splitMode?: SplitMode;
    secondaryPath?: string;
  }) => ipcRenderer.invoke('settings:save', patch),
  autoConnectWidget: () => ipcRenderer.invoke('settings:auto-connect'),
  reloadDesktopWidget: () => ipcRenderer.invoke('widget:reload'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  testConnection: () => ipcRenderer.invoke('poller:test'),
  onStateChange: (cb: (state: OverlayStatePayload) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, state: OverlayStatePayload) => cb(state);
    ipcRenderer.on('overlay:state', handler);
    return () => ipcRenderer.removeListener('overlay:state', handler);
  },
});
