import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import JSZip from 'jszip';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import {
  checkGalleryDownloadAllowance,
  fetchMediaBytes,
  recordGalleryDownloadLog,
  resizeForWebDownload,
  sanitizeDownloadFilename,
} from '@/lib/gallery-download-helpers';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      slug,
      scope = 'all',
      albumId,
      mediaIds,
      resolution = 'high',
      email,
      downloadPin,
      password,
    } = body || {};

    if (!slug) {
      return NextResponse.json({ success: false, error: 'Missing gallery slug' }, { status: 400 });
    }

    const supabase = getServiceClient();
    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Gallery_ID, User_ID, Title, Client_Name, Slug, Is_Published, Allow_Download, Password')
      .eq('Slug', String(slug))
      .maybeSingle();

    if (!gallery || !gallery.Is_Published) {
      return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
    }

    if (gallery.Allow_Download === false) {
      return NextResponse.json(
        { success: false, error: 'Downloads are disabled for this gallery.' },
        { status: 403 }
      );
    }

    // Verify gallery password if set
    if (gallery.Password && String(gallery.Password).trim().length > 0) {
      if (String(password || '') !== gallery.Password) {
        return NextResponse.json(
          { success: false, error: 'Gallery password verification required.' },
          { status: 401 }
        );
      }
    }

    // Verify download PIN if configured
    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', gallery.User_ID)
      .maybeSingle();
    const meta = parseEmailSettingsJson(cfg?.Email_Settings);
    const prot = meta._gallery_protection?.[String(gallery.Gallery_ID)] || {};
    const expectedPin = String(prot.downloadPin || '').replace(/\D/g, '');
    if (expectedPin && String(downloadPin || '').replace(/\D/g, '') !== expectedPin) {
      return NextResponse.json(
        { success: false, error: 'Valid Download PIN is required.' },
        { status: 401 }
      );
    }

    // Enforce resolution toggle if studio disabled high-res or web-size
    const resMode: 'high' | 'web' = resolution === 'web' ? 'web' : 'high';
    if (resMode === 'high' && prot.allowHighRes === false) {
      return NextResponse.json(
        { success: false, error: 'High-resolution downloads are disabled; select Web Size.' },
        { status: 403 }
      );
    }

    // Fetch matching gallery media
    const { data: allMedia } = await supabase
      .from('Gallery_Media')
      .select('Media_ID, Album_ID, Media_Type, Url, File_Name')
      .eq('Gallery_ID', gallery.Gallery_ID)
      .eq('Media_Type', 'photo')
      .order('Sort_Order', { ascending: true })
      .order('Created_At', { ascending: true });

    let items = allMedia || [];
    if (scope === 'album' && albumId) {
      items = items.filter((m: any) => Number(m.Album_ID) === Number(albumId));
    } else if ((scope === 'favorites' || scope === 'selected') && Array.isArray(mediaIds)) {
      const idSet = new Set(mediaIds.map(Number));
      items = items.filter((m: any) => idSet.has(Number(m.Media_ID)));
    }

    if (items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No photos found in this selection.' },
        { status: 404 }
      );
    }

    // Check package download limits
    const allowance = await checkGalleryDownloadAllowance({
      supabase,
      userId: gallery.User_ID,
      galleryId: gallery.Gallery_ID,
      email,
      requestedMediaIds: items.map((i: any) => Number(i.Media_ID)),
    });

    if (!allowance.allowed) {
      return NextResponse.json(
        {
          success: false,
          limitReached: true,
          ...allowance,
          error: `Free download limit reached (${allowance.maxFreeDownloads} photos included).`,
        },
        { status: 402 }
      );
    }

    // Pack ZIP with concurrency limit of 4
    const zip = new JSZip();
    const usedNames = new Set<string>();
    let addedCount = 0;

    let cursor = 0;
    const worker = async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        const item = items[idx] as any;
        try {
          const fetched = await fetchMediaBytes(item.Url);
          if (!fetched) continue;

          let fileBuf = fetched.buffer;
          if (resMode === 'web' && fetched.contentType.startsWith('image/')) {
            try {
              const resized = await resizeForWebDownload(fileBuf);
              fileBuf = resized.buffer;
            } catch {
              // keep original buffer
            }
          }

          let baseName = sanitizeDownloadFilename(
            item.File_Name || fetched.fallbackName || `photo-${item.Media_ID}.jpg`
          );
          if (resMode === 'web') {
            baseName = baseName.replace(/\.[^.]+$/, '') + '-web.jpg';
          }
          if (usedNames.has(baseName)) {
            const dotIdx = baseName.lastIndexOf('.');
            baseName =
              dotIdx > 0
                ? `${baseName.slice(0, dotIdx)}-${idx + 1}${baseName.slice(dotIdx)}`
                : `${baseName}-${idx + 1}`;
          }
          usedNames.add(baseName);
          zip.file(baseName, fileBuf);
          addedCount++;
        } catch {
          // skip failed item cleanly
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(4, items.length) }, () => worker()));

    if (addedCount === 0) {
      return NextResponse.json(
        { success: false, error: 'Could not package photos for download.' },
        { status: 500 }
      );
    }

    await recordGalleryDownloadLog({
      supabase,
      userId: gallery.User_ID,
      galleryId: gallery.Gallery_ID,
      email,
      resolution: resMode,
      scope: String(scope),
      mediaIds: items.map((i: any) => Number(i.Media_ID)),
    }).catch(() => {});

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });
    const safeTitle = sanitizeDownloadFilename(gallery.Client_Name || gallery.Title || slug).replace(/\s+/g, '-');
    const zipFilename = `${safeTitle}-${scope}-${resMode}.zip`;

    const headers = new Headers();
    headers.set('Content-Type', 'application/zip');
    headers.set('Content-Disposition', `attachment; filename="${zipFilename}"`);
    headers.set('Cache-Control', 'no-store');

    return new NextResponse(new Uint8Array(zipBuffer), { status: 200, headers });
  } catch (err: any) {
    console.error('[Gallery ZIP Download] error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to generate ZIP archive.' },
      { status: 500 }
    );
  }
}
