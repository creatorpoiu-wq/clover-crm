import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import {
  checkGalleryDownloadAllowance,
  fetchMediaBytes,
  recordGalleryDownloadLog,
  resizeForWebDownload,
  sanitizeDownloadFilename,
} from '@/lib/gallery-download-helpers';

export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const targetUrl = reqUrl.searchParams.get('url');
    const requestedName = reqUrl.searchParams.get('filename');
    const size = reqUrl.searchParams.get('size') === 'web' ? 'web' : 'high';
    const slug = reqUrl.searchParams.get('slug');
    const mediaId = reqUrl.searchParams.get('mediaId') ? Number(reqUrl.searchParams.get('mediaId')) : 0;
    const email = reqUrl.searchParams.get('email');

    if (!targetUrl) {
      return new NextResponse('Missing url parameter', { status: 400 });
    }

    // Enforce download allowance & log if gallery context is provided
    let galleryContext: { userId: string; galleryId: number } | null = null;
    if (slug) {
      const supabase = getSupabaseAdmin();
      const { data: gallery } = await supabase
        .from('Galleries')
        .select('Gallery_ID, User_ID, Allow_Download')
        .eq('Slug', slug)
        .maybeSingle();

      if (gallery) {
        if (gallery.Allow_Download === false) {
          return new NextResponse('Downloads are disabled for this gallery', { status: 403 });
        }
        galleryContext = { userId: gallery.User_ID, galleryId: gallery.Gallery_ID };

        if (mediaId > 0) {
          const allowance = await checkGalleryDownloadAllowance({
            supabase,
            userId: gallery.User_ID,
            galleryId: gallery.Gallery_ID,
            email,
            requestedMediaIds: [mediaId],
          });
          if (!allowance.allowed) {
            return NextResponse.json(
              {
                success: false,
                limitReached: true,
                ...allowance,
              },
              { status: 402 }
            );
          }
        }
      }
    }

    const fetched = await fetchMediaBytes(targetUrl);
    if (!fetched) {
      return new NextResponse('Unable to fetch media for download', { status: 404 });
    }

    let outputBuffer = fetched.buffer;
    let outputType = fetched.contentType;
    if (size === 'web' && outputType.startsWith('image/')) {
      try {
        const resized = await resizeForWebDownload(outputBuffer);
        outputBuffer = resized.buffer;
        outputType = resized.contentType;
      } catch {
        // fallback to original buffer
      }
    }

    if (galleryContext && mediaId > 0) {
      const supabase = getSupabaseAdmin();
      await recordGalleryDownloadLog({
        supabase,
        userId: galleryContext.userId,
        galleryId: galleryContext.galleryId,
        email,
        resolution: size,
        scope: 'single',
        mediaIds: [mediaId],
      }).catch(() => {});
    }

    const filename = sanitizeDownloadFilename(requestedName || fetched.fallbackName);
    const headers = new Headers();
    headers.set('Content-Type', outputType);
    headers.set('Content-Disposition', `attachment; filename="${filename}"`);
    headers.set('Cache-Control', 'private, max-age=3600');

    return new NextResponse(new Uint8Array(outputBuffer), { status: 200, headers });
  } catch (err: any) {
    console.error('Download proxy error:', err);
    return new NextResponse('Failed to proxy download', { status: 500 });
  }
}
