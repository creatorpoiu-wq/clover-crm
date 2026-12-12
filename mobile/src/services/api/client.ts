import Constants from 'expo-constants';
import { getAccessToken } from './supabaseClient';

const DEFAULT_API_BASE = 'https://clover-crm.vercel.app';
const REQUEST_TIMEOUT_MS = 15_000;

export function getCloverApiBaseUrl(): string {
  const fromEnv = (process.env.EXPO_PUBLIC_CLOVER_API_URL || '').trim();
  const fromExtra = String(Constants.expoConfig?.extra?.cloverApiUrl || '').trim();
  return (fromEnv || fromExtra || DEFAULT_API_BASE).replace(/\/+$/, '');
}

export class CloverApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message);
    this.name = 'CloverApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    timeoutMs?: number;
  } = {}
): Promise<T> {
  const token = await getAccessToken();
  if (!token) {
    throw new CloverApiError('Your session has expired. Please sign in again.', 401, false);
  }

  const baseUrl = getCloverApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}${normalizedPath}`, {
      method: options.method || 'GET',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let json: any = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { error: text };
    }

    if (!response.ok || json?.success === false) {
      throw new CloverApiError(
        json?.error || `Request failed (${response.status})`,
        response.status,
        false
      );
    }

    return json as T;
  } catch (err) {
    if (err instanceof CloverApiError) {
      throw err;
    }
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new CloverApiError(
      isAbort
        ? 'Connection timed out. Pull to refresh or tap Retry.'
        : 'Unable to reach Clover servers. Showing cached data.',
      0,
      true
    );
  } finally {
    clearTimeout(timeout);
  }
}
