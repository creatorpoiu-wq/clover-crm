import { app, Menu, MenuItemConstructorOptions, nativeImage, shell, Tray } from 'electron';
import path from 'path';
import { CLOVER_ROUTES, WidgetSummaryPayload } from './types';

export interface MenuActions {
  navigate: (routePath: string) => void;
  openCommandPalette: () => void;
  openSettings: () => void;
  toggleSplitMode: () => void;
  reloadWorkspace: () => void;
  copyCurrentUrl: () => void;
  openCurrentInBrowser: () => void;
  refreshAlerts: () => void;
  checkForUpdates: () => void;
  showWindow: () => void;
}

export function buildApplicationMenu(actions: MenuActions): void {
  const isMac = process.platform === 'darwin';

  const navSubmenu: MenuItemConstructorOptions[] = [
    {
      label: 'Command Palette…',
      accelerator: 'CmdOrCtrl+K',
      click: () => actions.openCommandPalette(),
    },
    { type: 'separator' },
    ...CLOVER_ROUTES.slice(0, 9).map((route, idx): MenuItemConstructorOptions => ({
      label: route.label,
      accelerator: `CmdOrCtrl+${idx + 1}`,
      click: () => actions.navigate(route.path),
    })),
    { type: 'separator' },
    {
      label: 'Automations',
      click: () => actions.navigate('/dashboard/automations'),
    },
    {
      label: 'Reports & P&L Analytics',
      click: () => actions.navigate('/dashboard/reports'),
    },
    {
      label: 'Clover Web Settings',
      click: () => actions.navigate('/dashboard/settings'),
    },
  ];

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: 'about' as const },
              {
                label: 'Check for Updates…',
                click: () => actions.checkForUpdates(),
              },
              { type: 'separator' as const },
              {
                label: 'Desktop Settings…',
                accelerator: 'CmdOrCtrl+,',
                click: () => actions.openSettings(),
              },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'New Wedding Proposal',
          accelerator: 'CmdOrCtrl+Shift+P',
          click: () => actions.navigate('/dashboard/proposals'),
        },
        {
          label: 'Copy Current Clover URL',
          accelerator: 'CmdOrCtrl+Shift+C',
          click: () => actions.copyCurrentUrl(),
        },
        {
          label: 'Open Current Page in Browser',
          click: () => actions.openCurrentInBrowser(),
        },
        { type: 'separator' },
        ...(!isMac
          ? [
              {
                label: 'Desktop Settings…',
                accelerator: 'CmdOrCtrl+,',
                click: () => actions.openSettings(),
              },
              { type: 'separator' as const },
            ]
          : []),
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'Navigate',
      submenu: navSubmenu,
    },
    {
      label: 'View',
      submenu: [
        {
          label: 'Reload Workspace',
          accelerator: 'CmdOrCtrl+R',
          click: () => actions.reloadWorkspace(),
        },
        {
          label: 'Toggle Split / Quick-Reference',
          accelerator: 'CmdOrCtrl+\\',
          click: () => actions.toggleSplitMode(),
        },
        {
          label: 'Refresh Studio Alerts',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => actions.refreshAlerts(),
        },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: [{ role: 'minimize' }, { role: 'zoom' }, { role: 'front' }],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'Check for Updates…',
          click: () => actions.checkForUpdates(),
        },
        { type: 'separator' },
        {
          label: 'Open Clover Support / Web App',
          click: () => {
            void shell.openExternal('https://clover-crm.vercel.app');
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

export class CloverTrayController {
  private tray: Tray | null = null;
  private actions: MenuActions;

  constructor(actions: MenuActions) {
    this.actions = actions;
    this.initTray();
  }

  private initTray(): void {
    try {
      const iconPath = path.resolve(__dirname, '../../build/icon.png');
      let img = nativeImage.createFromPath(iconPath);
      if (img.isEmpty()) {
        img = nativeImage.createEmpty();
      } else {
        img = img.resize({ width: 18, height: 18 });
      }

      this.tray = new Tray(img);
      this.tray.setToolTip('Clover Studio Desktop');
      this.tray.on('double-click', () => this.actions.showWindow());
      this.updateSummary(null);
    } catch {
      // Tray is optional on environments without status bar support
      this.tray = null;
    }
  }

  updateSummary(summary: WidgetSummaryPayload | null): void {
    if (!this.tray) return;

    const pending = summary?.pendingInquiries?.totalCount || 0;
    const upcoming = summary?.calendar?.upcomingCount || 0;
    const unread = summary?.notifications?.unreadCount || 0;

    if (process.platform === 'darwin') {
      const count = pending + unread;
      this.tray.setTitle(count > 0 ? ` ${count}` : '');
    }

    const statusLine = summary
      ? `${pending} Pending Inquiries • ${upcoming} Upcoming • ${unread} Alerts`
      : 'Clover Studio Desktop';

    this.tray.setToolTip(statusLine);

    const contextMenu = Menu.buildFromTemplate([
      { label: statusLine, enabled: false },
      { type: 'separator' },
      { label: 'Show Clover Window', click: () => this.actions.showWindow() },
      { label: 'Command Palette (⌘K)', click: () => this.actions.openCommandPalette() },
      { type: 'separator' },
      { label: 'Inbox & Hub', click: () => this.actions.navigate('/dashboard/hub') },
      { label: 'Calendar', click: () => this.actions.navigate('/dashboard/calendar') },
      { label: 'Projects Pipeline', click: () => this.actions.navigate('/dashboard/pipeline') },
      { label: 'Finance & Legal', click: () => this.actions.navigate('/dashboard/finance') },
      { type: 'separator' },
      { label: 'Refresh Studio Alerts', click: () => this.actions.refreshAlerts() },
      { label: 'Desktop Settings…', click: () => this.actions.openSettings() },
      { type: 'separator' },
      { label: 'Quit Clover', role: 'quit' },
    ]);

    this.tray.setContextMenu(contextMenu);
  }

  destroy(): void {
    this.tray?.destroy();
    this.tray = null;
  }
}
