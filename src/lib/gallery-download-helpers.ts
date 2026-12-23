import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { mergeAppConfigEmailMeta, parseEmailSettingsJson } from '@/lib/app-config-meta';

export function isBlockedDownloadHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

export function sanitizeDownloadFilename(raw: string): string {
  const cleaned = raw.replace(/[/\\?%*:|"<>]/g, '_').trim();
  return cleaned || `photo-${Date.now()}.jpg`;
}

export function getGalleryR2Client(): S3Client | null {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!accountId || !accessKeyId || !secretAccessKey) return null;
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });
}

export function extractR2KeyFromUrl(targetUrl: string): string | null {
  if (!targetUrl) return null;
  if (targetUrl.startsWith('/api/r2')) {
    const parsed = new URL(targetUrl, 'https://placeholder.local');
    return parsed.searchParams.get('key');
  }
  try {
    const parsed = new URL(targetUrl);
    if (parsed.pathname === '/api/r2' && parsed.searchParams.get('key')) {
      return parsed.searchParams.get('key');
    }
  } catch {
    return null;
  }
  return null;
}

export async function fetchMediaBytes(
  targetUrl: string
): Promise<{ buffer: Buffer; contentType: string; fallbackName: string } | null> {
  const r2Key = extractR2KeyFromUrl(targetUrl);
  if (r2Key) {
    if (r2Key.includes('..')) return null;
    const r2 = getGalleryR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;
    if (!r2 || !bucketName) return null;
    const result = await r2.send(new GetObjectCommand({ Bucket: bucketName, Key: r2Key }));
    if (!result.Body) return null;
    const bytes = await result.Body.transformToByteArray();
    const keyParts = r2Key.split('/');
    const fallbackName =
      keyParts[keyParts.length - 1]?.replace(/^\d+_/, '') || `photo-${Date.now()}.jpg`;
    return {
      buffer: Buffer.from(bytes),
      contentType: result.ContentType || 'image/jpeg',
      fallbackName,
    };
  }

  let parsedExternal: URL;
  try {
    parsedExternal = new URL(targetUrl);
  } catch {
    return null;
  }
  if (parsedExternal.protocol !== 'https:' || isBlockedDownloadHost(parsedExternal.hostname)) {
    return null;
  }

  const response = await fetch(parsedExternal.toString());
  if (!response.ok) return null;
  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  if (
    !contentType.startsWith('image/') &&
    !contentType.startsWith('video/') &&
    contentType !== 'application/octet-stream'
  ) {
    return null;
  }

  const arrayBuffer = await response.arrayBuffer();
  const parts = parsedExternal.pathname.split('/');
  const lastPart = parts[parts.length - 1];
  const fallbackName = lastPart && lastPart.includes('.') ? lastPart : `photo-${Date.now()}.jpg`;
  return {
    buffer: Buffer.from(arrayBuffer),
    contentType,
    fallbackName,
  };
}

export async function resizeForWebDownload(buffer: Buffer): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  const resized = await sharp(buffer)
    .rotate()
    .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer();
  return { buffer: resized, contentType: 'image/jpeg' };
}

export interface DownloadAllowanceResult {
  allowed: boolean;
  maxFreeDownloads: number;
  usedCount: number;
  remaining: number | null;
  fullUnlocked: boolean;
  extraPhotoPrice: number;
  fullGalleryDigitalPrice: number;
  downloadedMediaIds: number[];
  unlockedMediaIds: number[];
  newRequestedMediaIds: number[];
  extraCountNeeded: number;
  extraMediaIdsNeeded: number[];
  extraTotalUsd: number;
}

export async function checkGalleryDownloadAllowance(params: {
  supabase: any;
  userId: string;
  galleryId: number;
  email?: string | null;
  requestedMediaIds: number[];
}): Promise<DownloadAllowanceResult> {
  const { data: cfg } = await supabaseOrDefault(params.supabase, params.userId);
  const meta = parseEmailSettingsJson(cfg?.Email_Settings);
  const prot = meta._gallery_protection?.[String(params.galleryId)] || {};
  const maxFreeDownloads = Math.max(0, Number(prot.maxFreeDownloads) || 0);
  const extraPhotoPrice = Math.max(1, Number(prot.extraPhotoPrice) || 15);
  const fullGalleryDigitalPrice = Math.max(5, Number(prot.fullGalleryDigitalPrice) || 149);

  const uniqueRequested = Array.from(
    new Set(
      (params.requestedMediaIds || [])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0)
    )
  );

  if (maxFreeDownloads <= 0) {
    return {
      allowed: true,
      maxFreeDownloads: 0,
      usedCount: 0,
      remaining: null,
      fullUnlocked: true,
      extraPhotoPrice,
      fullGalleryDigitalPrice,
      downloadedMediaIds: [],
      unlockedMediaIds: [],
      newRequestedMediaIds: [],
      extraCountNeeded: 0,
      extraMediaIdsNeeded: [],
      extraTotalUsd: 0,
    };
  }

  const cleanEmail = String(params.email || '').trim().toLowerCase() || 'guest';
  const unlocks: any[] = Array.isArray(meta._gallery_digital_unlocks?.[String(params.galleryId)])
    ? meta._gallery_digital_unlocks[String(params.galleryId)]
    : [];

  const fullUnlocked = unlocks.some(
    (u) => u?.scope === 'all' && (!u.email || u.email === cleanEmail || cleanEmail === 'guest')
  );
  if (fullUnlocked) {
    return {
      allowed: true,
      maxFreeDownloads,
      usedCount: 0,
      remaining: null,
      fullUnlocked: true,
      extraPhotoPrice,
      fullGalleryDigitalPrice,
      downloadedMediaIds: [],
      unlockedMediaIds: [],
      newRequestedMediaIds: [],
      extraCountNeeded: 0,
      extraMediaIdsNeeded: [],
      extraTotalUsd: 0,
    };
  }

  const unlockedSingleIds = new Set<number>();
  for (const u of unlocks) {
    if (cleanEmail !== 'guest' && u?.email && u.email !== cleanEmail) continue;
    if (u?.scope === 'single' && u.mediaId) {
      const n = Number(u.mediaId);
      if (Number.isFinite(n) && n > 0) unlockedSingleIds.add(n);
    } else if (u?.scope === 'multi' && Array.isArray(u.mediaIds)) {
      for (const rawId of u.mediaIds) {
        const n = Number(rawId);
        if (Number.isFinite(n) && n > 0) unlockedSingleIds.add(n);
      }
    }
  }

  const logs: any[] = Array.isArray(meta._gallery_download_logs?.[String(params.galleryId)])
    ? meta._gallery_download_logs[String(params.galleryId)]
    : [];
  const previouslyDownloadedIds = new Set<number>();
  for (const entry of logs) {
    if (cleanEmail !== 'guest' && entry.email && entry.email !== cleanEmail) continue;
    if (Array.isArray(entry.mediaIds)) {
      entry.mediaIds.forEach((id: any) => {
        const n = Number(id);
        if (Number.isFinite(n) && n > 0) previouslyDownloadedIds.add(n);
      });
    }
  }

  // Only count unique downloaded photos that were NOT separately purchased as extra photos
  const includedUsedIds = Array.from(previouslyDownloadedIds).filter(
    (id) => !unlockedSingleIds.has(id)
  );
  const usedCount = includedUsedIds.length;
  const remaining = Math.max(0, maxFreeDownloads - usedCount);

  // Already-downloaded or already-purchased photos are always free to re-download
  const newRequestedMediaIds = uniqueRequested.filter(
    (id) => !previouslyDownloadedIds.has(id) && !unlockedSingleIds.has(id)
  );

  const extraCountNeeded = Math.max(0, newRequestedMediaIds.length - remaining);
  // First `remaining` new photos fit inside the included quota; the rest require extra purchase
  const extraMediaIdsNeeded =
    extraCountNeeded > 0 ? newRequestedMediaIds.slice(remaining) : [];
  const extraTotalUsd = Math.round(extraCountNeeded * extraPhotoPrice * 100) / 100;

  return {
    allowed: extraCountNeeded === 0,
    maxFreeDownloads,
    usedCount,
    remaining,
    fullUnlocked: false,
    extraPhotoPrice,
    fullGalleryDigitalPrice,
    downloadedMediaIds: Array.from(previouslyDownloadedIds),
    unlockedMediaIds: Array.from(unlockedSingleIds),
    newRequestedMediaIds,
    extraCountNeeded,
    extraMediaIdsNeeded,
    extraTotalUsd,
  };
}

export async function recordGalleryDownloadLog(params: {
  supabase: any;
  userId: string;
  galleryId: number;
  email?: string | null;
  resolution: 'high' | 'web';
  scope: string;
  mediaIds: number[];
}) {
  const cleanEmail = String(params.email || '').trim().toLowerCase() || 'guest';
  await mergeAppConfigEmailMeta(params.supabase, params.userId, (curr) => {
    const logsMap =
      curr._gallery_download_logs && typeof curr._gallery_download_logs === 'object'
        ? { ...curr._gallery_download_logs }
        : {};
    const galKey = String(params.galleryId);
    const list = Array.isArray(logsMap[galKey]) ? [...logsMap[galKey]] : [];
    list.push({
      email: cleanEmail,
      resolution: params.resolution,
      scope: params.scope,
      count: params.mediaIds.length,
      mediaIds: params.mediaIds.slice(0, 500),
      downloadedAt: new Date().toISOString(),
    });
    logsMap[galKey] = list.slice(-250);
    return { ...curr, _gallery_download_logs: logsMap };
  });
}

async function supabaseOrDefault(supabase: any, userId: string) {
  return supabase
    .from('AppConfig')
    .select('Email_Settings')
    .eq('user_id', userId)
    .maybeSingle();
}
