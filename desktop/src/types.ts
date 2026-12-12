export type SplitMode = 'off' | 'brief' | 'secondary';

export type AuthPhase = 'splash' | 'login' | 'authenticated';

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'available'
  | 'downloading'
  | 'ready'
  | 'error'
  | 'unsupported';

export interface AppUpdateState {
  currentVersion: string;
  phase: UpdatePhase;
  availableVersion: string | null;
  downloadPercent: number | null;
  lastCheckedAt: string | null;
  errorMessage: string | null;
  isPackaged: boolean;
}

export interface DesktopSettingsPublic {
  baseUrl: string;
  hasWidgetToken: boolean;
  widgetTokenHint: string | null;
  alertsEnabled: boolean;
  pollIntervalMinutes: number;
  splitMode: SplitMode;
  secondaryPath: string;
}

export interface WindowBoundsState {
  width: number;
  height: number;
  x?: number;
  y?: number;
}

export interface PersistedDesktopConfig {
  baseUrl: string;
  encryptedWidgetToken?: string | null;
  widgetTokenHint?: string | null;
  alertsEnabled: boolean;
  pollIntervalMinutes: number;
  splitMode: SplitMode;
  secondaryPath: string;
  lastEmail?: string | null;
  windowBounds?: WindowBoundsState;
}

export interface WidgetSummaryCalendarItem {
  id: string;
  title: string;
  startAt: string;
  endAt: string | null;
  clientName: string | null;
  location: string | null;
  kind: string;
  deepLink: string;
}

export interface WidgetSummaryNotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  createdAt: string;
  deepLink: string;
}

export interface WidgetSummaryPendingInquiryItem {
  id: string;
  inquiryId: number;
  clientName: string;
  inquiryType: string;
  eventDate: string | null;
  status: string;
  createdAt: string;
  deepLink: string;
}

export interface WidgetSummaryPayload {
  success: boolean;
  studioName: string;
  generatedAt: string;
  calendar: {
    upcomingCount: number;
    deepLink: string;
    items: WidgetSummaryCalendarItem[];
  };
  notifications: {
    unreadCount: number;
    deepLink: string;
    items: WidgetSummaryNotificationItem[];
  };
  pendingInquiries: {
    totalCount: number;
    deepLink: string;
    items: WidgetSummaryPendingInquiryItem[];
  };
}

export interface CloverRouteItem {
  id: string;
  label: string;
  shortLabel: string;
  path: string;
  shortcut?: string;
  category: 'Workspace' | 'Studio' | 'Create';
}

export const CLOVER_ROUTES: CloverRouteItem[] = [
  { id: 'home', label: 'Home Overview', shortLabel: 'Home', path: '/dashboard', shortcut: '⌘1', category: 'Workspace' },
  { id: 'pipeline', label: 'Projects Pipeline', shortLabel: 'Projects', path: '/dashboard/pipeline', shortcut: '⌘2', category: 'Workspace' },
  { id: 'calendar', label: 'Calendar & Schedule', shortLabel: 'Calendar', path: '/dashboard/calendar', shortcut: '⌘3', category: 'Workspace' },
  { id: 'hub', label: 'Inbox & Hub', shortLabel: 'Inbox', path: '/dashboard/hub', shortcut: '⌘4', category: 'Workspace' },
  { id: 'contacts', label: 'Contacts Directory', shortLabel: 'Contacts', path: '/dashboard/contacts', shortcut: '⌘5', category: 'Workspace' },
  { id: 'proposals', label: 'New Wedding Proposal', shortLabel: 'Proposals', path: '/dashboard/proposals', shortcut: '⌘6', category: 'Create' },
  { id: 'galleries', label: 'Client Galleries', shortLabel: 'Galleries', path: '/dashboard/galleries', shortcut: '⌘7', category: 'Studio' },
  { id: 'store', label: 'Print Store & Orders', shortLabel: 'Store', path: '/dashboard/store', shortcut: '⌘8', category: 'Studio' },
  { id: 'finance', label: 'Finance & Legal', shortLabel: 'Finance', path: '/dashboard/finance', shortcut: '⌘9', category: 'Studio' },
  { id: 'automations', label: 'Automations', shortLabel: 'Automations', path: '/dashboard/automations', category: 'Studio' },
  { id: 'reports', label: 'Reports & P&L Analytics', shortLabel: 'Reports', path: '/dashboard/reports', category: 'Studio' },
  { id: 'settings', label: 'Clover Web Settings', shortLabel: 'Settings', path: '/dashboard/settings', category: 'Studio' },
];

export const DEFAULT_BASE_URL = 'https://clover-crm.vercel.app';
