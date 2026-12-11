import { NextResponse } from 'next/server';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';

function isBlockedHost(hostname: string): boolean {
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
  // Block RFC1918, loopback, link-local / cloud metadata IPs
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

function sanitizeFilename(raw: string): string {
  const cleaned = raw.replace(/[/\\?%*:|"<>]/g, '_').trim();
  return cleaned || `photo-${Date.now()}.jpg`;
}

function getR2Client() {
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

export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const targetUrl = reqUrl.searchParams.get('url');
    const requestedName = reqUrl.searchParams.get('filename');

    if (!targetUrl) {
      return new NextResponse('Missing url parameter', { status: 400 });
    }

    // Fast path: directly stream from R2 if targetUrl points to our own /api/r2?key=... proxy
    let r2Key: string | null = null;
    if (targetUrl.startsWith('/api/r2')) {
      const parsed = new URL(targetUrl, 'https://placeholder.local');
      r2Key = parsed.searchParams.get('key');
    } else {
      try {
        const parsed = new URL(targetUrl);
        if (parsed.pathname === '/api/r2' && parsed.searchParams.get('key')) {
          r2Key = parsed.searchParams.get('key');
        }
      } catch {
        return new NextResponse('Invalid url parameter', { status: 400 });
      }
    }

    if (r2Key) {
      if (r2Key.includes('..')) {
        return new NextResponse('Invalid key', { status: 400 });
      }
      const r2 = getR2Client();
      const bucketName = process.env.R2_BUCKET_NAME;
      if (!r2 || !bucketName) {
        return new NextResponse('Storage not configured', { status: 500 });
      }
      const result = await r2.send(new GetObjectCommand({ Bucket: bucketName, Key: r2Key }));
      if (!result.Body) {
        return new NextResponse('File not found', { status: 404 });
      }
      const bytes = await result.Body.transformToByteArray();
      const keyParts = r2Key.split('/');
      const fallbackName = keyParts[keyParts.length - 1]?.replace(/^\d+_/, '') || `photo-${Date.now()}.jpg`;
      const filename = sanitizeFilename(requestedName || fallbackName);

      const headers = new Headers();
      headers.set('Content-Type', result.ContentType || 'application/octet-stream');
      headers.set('Content-Disposition', `attachment; filename="${filename}"`);
      headers.set('Cache-Control', 'private, max-age=3600');
      return new NextResponse(Buffer.from(bytes), { status: 200, headers });
    }

    // External URL path — enforce HTTPS and block SSRF targets
    let parsedExternal: URL;
    try {
      parsedExternal = new URL(targetUrl);
    } catch {
      return new NextResponse('Invalid URL', { status: 400 });
    }

    if (parsedExternal.protocol !== 'https:' || isBlockedHost(parsedExternal.hostname)) {
      return new NextResponse('Blocked or unsupported download URL', { status: 403 });
    }

    const response = await fetch(parsedExternal.toString());
    if (!response.ok) {
      throw new Error(`Failed to fetch media: ${response.statusText}`);
    }

    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    if (!contentType.startsWith('image/') && !contentType.startsWith('video/') && contentType !== 'application/octet-stream') {
      return new NextResponse('Target URL is not a downloadable media file', { status: 415 });
    }

    const blob = await response.blob();
    const parts = parsedExternal.pathname.split('/');
    const lastPart = parts[parts.length - 1];
    const fallbackName = lastPart && lastPart.includes('.') ? lastPart : `photo-${Date.now()}.jpg`;
    const filename = sanitizeFilename(requestedName || fallbackName);

    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set('Content-Disposition', `attachment; filename="${filename}"`);

    return new NextResponse(blob, { status: 200, headers });
  } catch (err: any) {
    console.error('Download proxy error:', err);
    return new NextResponse('Failed to proxy download', { status: 500 });
  }
}
