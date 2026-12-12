import { app, Notification } from 'electron';
import { SecureDesktopStore } from './secure-store';
import { WidgetSummaryPayload } from './types';

export interface PollerCallbacks {
  onSummaryUpdated: (summary: WidgetSummaryPayload | null, status: { online: boolean; error?: string }) => void;
  onNavigateDeepLink: (path: string) => void;
}

export class CloverBackgroundPoller {
  private store: SecureDesktopStore;
  private callbacks: PollerCallbacks;
  private timer: NodeJS.Timeout | null = null;
  private lastSummary: WidgetSummaryPayload | null = null;
  private seenInquiryIds = new Set<string>();
  private seenNotificationIds = new Set<string>();
  private hasBaseline = false;

  constructor(store: SecureDesktopStore, callbacks: PollerCallbacks) {
    this.store = store;
    this.callbacks = callbacks;
  }

  getLastSummary(): WidgetSummaryPayload | null {
    return this.lastSummary;
  }

  start(): void {
    this.stop();
    const settings = this.store.getPublicSettings();
    const intervalMs = Math.max(1, settings.pollIntervalMinutes) * 60 * 1000;
    void this.pollNow(false);
    this.timer = setInterval(() => {
      void this.pollNow(false);
    }, intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  restart(): void {
    this.start();
  }

  async pollNow(isManualTest: boolean): Promise<{ ok: boolean; summary?: WidgetSummaryPayload; error?: string }> {
    const token = this.store.getWidgetToken();
    const baseUrl = this.store.getBaseUrl();

    if (!token) {
      this.updateDockBadge(0);
      this.callbacks.onSummaryUpdated(this.lastSummary, {
        online: true,
        error: isManualTest ? 'Add your read-only Widget Token in Desktop Settings to enable live alerts.' : undefined,
      });
      return { ok: false, error: 'No widget token configured.' };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      const res = await fetch(`${baseUrl}/api/widget/summary`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'x-clover-widget-key': token,
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.status === 401 || res.status === 403) {
        const errMsg = 'Widget token rejected (401). Rotate your token in Clover Settings → Integrations.';
        this.callbacks.onSummaryUpdated(this.lastSummary, { online: true, error: errMsg });
        return { ok: false, error: errMsg };
      }

      if (!res.ok) {
        const errMsg = `Clover returned HTTP ${res.status}.`;
        this.callbacks.onSummaryUpdated(this.lastSummary, { online: false, error: errMsg });
        return { ok: false, error: errMsg };
      }

      const data = (await res.json()) as WidgetSummaryPayload;
      if (!data?.success) {
        return { ok: false, error: 'Invalid summary payload.' };
      }

      const prevHasBaseline = this.hasBaseline;
      this.lastSummary = data;

      // Update macOS Dock badge if alerts enabled
      const settings = this.store.getPublicSettings();
      const badgeTotal = settings.alertsEnabled
        ? (data.pendingInquiries?.totalCount || 0) + (data.notifications?.unreadCount || 0)
        : 0;
      this.updateDockBadge(badgeTotal);

      // Fire native OS notifications only for genuinely NEW items after initial baseline
      if (prevHasBaseline && settings.alertsEnabled && Notification.isSupported()) {
        for (const inq of data.pendingInquiries?.items || []) {
          if (!this.seenInquiryIds.has(inq.id)) {
            this.fireNotification(
              `New Inquiry • ${inq.clientName}`,
              `${inq.inquiryType}${inq.eventDate ? ` (${inq.eventDate})` : ''} — ${inq.status}`,
              inq.deepLink || '/dashboard/hub'
            );
          }
        }
        for (const notif of data.notifications?.items || []) {
          if (!this.seenNotificationIds.has(notif.id)) {
            this.fireNotification(notif.title, notif.message, notif.deepLink || '/dashboard');
          }
        }
      }

      // Refresh seen sets
      for (const inq of data.pendingInquiries?.items || []) {
        this.seenInquiryIds.add(inq.id);
      }
      for (const notif of data.notifications?.items || []) {
        this.seenNotificationIds.add(notif.id);
      }
      this.hasBaseline = true;

      this.callbacks.onSummaryUpdated(data, { online: true });
      return { ok: true, summary: data };
    } catch (err: any) {
      const msg = err?.name === 'AbortError' ? 'Request timed out.' : 'Offline — unable to reach Clover.';
      this.callbacks.onSummaryUpdated(this.lastSummary, { online: false, error: msg });
      return { ok: false, error: msg };
    }
  }

  private updateDockBadge(count: number): void {
    if (process.platform === 'darwin' && app.dock) {
      app.dock.setBadge(count > 0 ? (count > 99 ? '99+' : String(count)) : '');
    }
  }

  private fireNotification(title: string, body: string, deepLink: string): void {
    try {
      const n = new Notification({ title, body, silent: false });
      n.on('click', () => {
        this.callbacks.onNavigateDeepLink(deepLink);
      });
      n.show();
    } catch {
      // non-fatal
    }
  }
}
