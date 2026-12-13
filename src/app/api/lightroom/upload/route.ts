import { NextRequest, NextResponse } from 'next/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import {
  authenticateStudioApiKey,
  getWidgetServiceClient,
} from '@/lib/studio-api-auth';
import { getGalleryR2Client } from '@/lib/gallery-download-helpers';

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateStudioApiKey(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const galleryId = Number(formData.get('galleryId'));
    const albumIdRaw = formData.get('albumId');
    const albumId = albumIdRaw ? Number(albumIdRaw) : null;
    const caption = formData.get('caption') ? String(formData.get('caption')).trim() : null;

    if (!file || !galleryId) {
      return NextResponse.json({ success: false, error: 'Missing file or galleryId' }, { status: 400 });
    }

    const supabase = getWidgetServiceClient();
    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Gallery_ID, User_ID, Cover_Image')
      .eq('Gallery_ID', galleryId)
      .eq('User_ID', auth.userId)
      .maybeSingle();

    if (!gallery) {
      return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
    }

    const r2 = getGalleryR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;
    if (!r2 || !bucketName) {
      return NextResponse.json({ success: false, error: 'Cloudflare R2 not configured' }, { status: 500 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const rawBuffer = Buffer.from(arrayBuffer);
    const sanitizedName = (file.name || `photo-${Date.now()}.jpg`)
      .replace(/[/\\]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/__+/g, '_');

    const stamp = Date.now();
    const origKey = `galleries/${galleryId}/${albumId || 'root'}/${stamp}_${sanitizedName}`;
    await r2.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: origKey,
        Body: rawBuffer,
        ContentType: file.type || 'image/jpeg',
      })
    );
    const origUrl = `/api/r2?key=${encodeURIComponent(origKey)}`;

    let thumbUrl = origUrl;
    try {
      const webpBuffer = await sharp(rawBuffer)
        .rotate()
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();
      const thumbKey = `galleries/${galleryId}/thumbs/lr_${stamp}_${sanitizedName}.webp`;
      await r2.send(
        new PutObjectCommand({
          Bucket: bucketName,
          Key: thumbKey,
          Body: webpBuffer,
          ContentType: 'image/webp',
          CacheControl: 'public, max-age=31536000, immutable',
        })
      );
      thumbUrl = `/api/r2?key=${encodeURIComponent(thumbKey)}`;
    } catch {
      // Fall back to original URL if sharp conversion fails
    }

    const { data: mediaRow, error: insertErr } = await supabase
      .from('Gallery_Media')
      .insert({
        Gallery_ID: galleryId,
        Album_ID: albumId,
        Media_Type: 'photo',
        Url: origUrl,
        Thumbnail_Url: thumbUrl,
        File_Name: sanitizedName,
        ...(caption ? { Caption: caption } : {}),
      })
      .select('*')
      .single();

    if (insertErr) throw insertErr;

    if (!gallery.Cover_Image) {
      await supabase
        .from('Galleries')
        .update({ Cover_Image: thumbUrl })
        .eq('Gallery_ID', galleryId);
    }

    return NextResponse.json({ success: true, media: mediaRow });
  } catch (err: any) {
    console.error('Lightroom upload error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
