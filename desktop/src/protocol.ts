/**
 * Parses incoming `clover://` deep links from the macOS Desktop Widget (or OS)
 * into safe relative Clover web paths (e.g. `/dashboard/calendar`, `/dashboard/hub?inquiryId=66`).
 *
 * Supported formats:
 *   - clover://open?path=/dashboard/calendar
 *   - clover://open?path=%2Fdashboard%2Fhub%3FinquiryId%3D66
 *   - clover://dashboard/pipeline
 */
export function parseCloverProtocolUrl(rawUrl: string): string | null {
  if (!rawUrl || !rawUrl.toLowerCase().startsWith('clover://')) {
    return null;
  }

  try {
    const parsed = new URL(rawUrl);

    // Format 1: clover://open?path=/dashboard/...
    if (parsed.hostname.toLowerCase() === 'open') {
      const targetPath = parsed.searchParams.get('path') || '/dashboard';
      return sanitizeCloverPath(targetPath);
    }

    // Format 2: clover://dashboard/calendar?foo=bar
    const combined = `/${parsed.hostname}${parsed.pathname}${parsed.search}`;
    return sanitizeCloverPath(combined);
  } catch {
    return '/dashboard';
  }
}

export function sanitizeCloverPath(rawPath?: string | null): string {
  const trimmed = String(rawPath || '').trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/dashboard';
  }
  // Prevent protocol injection or traversal
  if (trimmed.includes('://') || trimmed.includes('\\')) {
    return '/dashboard';
  }
  return trimmed;
}

export function isInternalCloverUrl(targetUrl: string, configuredBaseUrl: string): boolean {
  try {
    const target = new URL(targetUrl);
    const base = new URL(configuredBaseUrl);
    if (target.origin === base.origin) {
      return true;
    }
    // Allow auth callbacks on the same root domain or localhost dev
    if (
      (target.hostname === 'clover-crm.vercel.app' || target.hostname === 'studio.crmarx.com') &&
      (base.hostname === 'clover-crm.vercel.app' || base.hostname === 'studio.crmarx.com')
    ) {
      return target.origin === base.origin;
    }
    return false;
  } catch {
    return false;
  }
}
