import { NextRequest, NextResponse } from 'next/server';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { createClient } from '@/utils/supabase/server';

const PRIVATE_KEY_PREFIXES = ['receipts/', 'private/', 'documents/', 'contracts/'];

const SAFE_INLINE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'application/pdf',
]);

function getR2Client() {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

export async function GET(request: NextRequest) {
  const key = request.nextUrl.searchParams.get('key');

  if (!key || key.includes('..') || key.startsWith('/')) {
    return new NextResponse('Invalid key', { status: 400 });
  }

  const normalizedKey = key.toLowerCase();
  const isPrivateKey = PRIVATE_KEY_PREFIXES.some((prefix) => normalizedKey.startsWith(prefix));

  if (isPrivateKey) {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return new NextResponse('Unauthorized', { status: 401 });
    }
  }

  try {
    const client = getR2Client();
    const command = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
    });

    const response = await client.send(command);

    if (!response.Body) {
      return new NextResponse('Not found', { status: 404 });
    }

    const rawType = (response.ContentType || 'application/octet-stream').toLowerCase().split(';')[0].trim();
    const isSafeInline = SAFE_INLINE_TYPES.has(rawType);
    const contentType = isSafeInline ? rawType : 'application/octet-stream';

    // Prefer AWS SDK v3 web stream conversion when available
    const body =
      typeof (response.Body as any).transformToWebStream === 'function'
        ? (response.Body as any).transformToWebStream()
        : (response.Body as unknown as ReadableStream);

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Cache-Control': isPrivateKey
        ? 'private, no-store, max-age=0'
        : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'; img-src 'self'; media-src 'self'",
    };

    if (!isSafeInline) {
      const safeName = key.split('/').pop()?.replace(/[^a-zA-Z0-9._-]/g, '_') || 'download';
      headers['Content-Disposition'] = `attachment; filename="${safeName}"`;
    }

    return new NextResponse(body, { status: 200, headers });
  } catch (err: any) {
    console.error('R2 proxy error:', err);
    if (err.name === 'NoSuchKey') {
      return new NextResponse('Not found', { status: 404 });
    }
    return new NextResponse('Error fetching media', { status: 500 });
  }
}
