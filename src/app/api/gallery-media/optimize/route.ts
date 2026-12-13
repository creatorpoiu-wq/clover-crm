import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import {
  fetchMediaBytes,
  getGalleryR2Client,
} from '@/lib/gallery-download-helpers';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { mediaId } = await req.json();
    if (!mediaId) {
      return NextResponse.json({ success: false, error: 'Missing mediaId' }, { status: 400 });
    }

    const { data: mediaRow, error: mediaErr } = await supabase
      .from('Gallery_Media')
      .select('Media_ID, Gallery_ID, Url, Media_Type, Galleries!inner(User_ID)')
      .eq('Media_ID', mediaId)
      .single();

    if (mediaErr || !mediaRow) {
      return NextResponse.json({ success: false, error: 'Media item not found' }, { status: 404 });
    }
    const ownerId = (mediaRow as any).Galleries?.User_ID;
    if (ownerId !== user.id) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
    if (mediaRow.Media_Type !== 'photo') {
      return NextResponse.json({ success: true, skipped: true });
    }

    const r2 = getGalleryR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;
    if (!r2 || !bucketName) {
      return NextResponse.json({ success: false, error: 'R2 not configured' }, { status: 500 });
    }

    const fetched = await fetchMediaBytes(mediaRow.Url);
    if (!fetched?.buffer) {
      return NextResponse.json({ success: false, error: 'Failed to read source media' }, { status: 400 });
    }

    const webpBuffer = await sharp(fetched.buffer)
      .rotate()
      .resize({ width: 1200, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const thumbKey = `galleries/${mediaRow.Gallery_ID}/thumbs/${mediaRow.Media_ID}_${Date.now()}.webp`;
    await r2.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: thumbKey,
        Body: webpBuffer,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      })
    );

    const thumbnailUrl = `/api/r2?key=${encodeURIComponent(thumbKey)}`;
    const { error: updateErr } = await supabase
      .from('Gallery_Media')
      .update({ Thumbnail_Url: thumbnailUrl })
      .eq('Media_ID', mediaRow.Media_ID);

    if (updateErr) throw updateErr;

    return NextResponse.json({ success: true, thumbnailUrl });
  } catch (err: any) {
    console.error('Media optimize error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
