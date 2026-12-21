import { NextResponse } from 'next/server';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { z } from 'zod';
import { checkRateLimit } from '@/lib/rate-limit';

const MAX_RECEIPT_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_RECEIPT_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'heic',
  'heif',
  'pdf',
]);

const uploadReceiptSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(1).max(100),
  fileSize: z.number().int().positive().max(MAX_RECEIPT_BYTES).optional(),
});

function getR2Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error('Cloudflare R2 is not fully configured on the server (missing account ID, access key, or secret key).');
  }

  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]);

export async function POST(request: Request) {
  try {
    const rl = await checkRateLimit(request, {
      key: 'upload-receipt',
      limit: 15,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many upload requests. Please try again later.' },
        { status: 429 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = uploadReceiptSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid upload request parameters.' },
        { status: 400 }
      );
    }

    const { filename, contentType, fileSize } = parsed.data;

    const normalizedMime = contentType.toLowerCase().split(';')[0].trim();
    if (!ALLOWED_RECEIPT_MIME_TYPES.has(normalizedMime)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported file type. Please upload a JPEG, PNG, WEBP, HEIC, or PDF receipt.' },
        { status: 400 }
      );
    }

    const ext = filename.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_RECEIPT_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported file extension.' },
        { status: 400 }
      );
    }

    const bucketName = process.env.R2_BUCKET_NAME;
    if (!bucketName) {
      throw new Error('R2_BUCKET_NAME environment variable is not defined.');
    }

    const r2Client = getR2Client();

    // Sanitize original filename
    const sanitizedName = filename
      .replace(/[/\\]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/__+/g, '_');

    // Build key: store receipts securely
    const uniqueId = Date.now();
    const key = `receipts/${uniqueId}_${sanitizedName}`;

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      ContentType: normalizedMime,
      ...(fileSize ? { ContentLength: fileSize } : {}),
    });

    // Short-lived presigned PUT URL (10 minutes)
    const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn: 600 });

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '';
    const publicUrl = `${baseUrl}/api/r2?key=${encodeURIComponent(key)}`;

    return NextResponse.json({
      success: true,
      uploadUrl,
      publicUrl,
      key,
    });
  } catch (err: unknown) {
    console.error('R2 upload endpoint error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to prepare receipt upload.' },
      { status: 500 }
    );
  }
}
