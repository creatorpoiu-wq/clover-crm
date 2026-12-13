import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import {
  mergeAppConfigEmailMeta,
  parseEmailSettingsJson,
} from '@/lib/app-config-meta';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const galleryIdParam = new URL(req.url).searchParams.get('galleryId');
    if (!galleryIdParam) {
      return NextResponse.json({ success: false, error: 'Missing galleryId' }, { status: 400 });
    }

    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Gallery_ID, User_ID, Title')
      .eq('Gallery_ID', galleryIdParam)
      .eq('User_ID', user.id)
      .maybeSingle();

    if (!gallery) {
      return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
    }

    const { data: config } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', user.id)
      .maybeSingle();

    const meta = parseEmailSettingsJson(config?.Email_Settings);
    const galKey = String(gallery.Gallery_ID);
    const analytics = meta._gallery_analytics?.[galKey] || {};
    const downloadLogs: any[] = Array.isArray(meta._gallery_download_logs?.[galKey])
      ? [...meta._gallery_download_logs[galKey]].reverse()
      : [];

    const guests: any[] = Array.isArray(analytics.guests) ? [...analytics.guests].reverse() : [];
    const events: any[] = Array.isArray(analytics.events) ? [...analytics.events].reverse() : [];
    const totalViews = Number(analytics.totalViews || 0);
    const totalDownloads = downloadLogs.reduce(
      (sum, log) => sum + (Number(log?.count) || 1),
      0
    );

    return NextResponse.json({
      success: true,
      analytics: {
        totalViews,
        uniqueGuests: guests.length,
        totalDownloads,
        guests,
        events: events.slice(0, 150),
        downloadLogs: downloadLogs.slice(0, 150),
      },
    });
  } catch (err: any) {
    console.error('Gallery analytics GET error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { slug, eventType, email, name, mediaId, size } = body;

    if (!slug || !eventType) {
      return NextResponse.json({ success: false, error: 'Missing slug or eventType' }, { status: 400 });
    }

    const service = getServiceClient();
    const { data: gallery } = await service
      .from('Galleries')
      .select('Gallery_ID, User_ID, Title, Is_Published')
      .eq('Slug', slug)
      .maybeSingle();

    if (!gallery) {
      return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
    }

    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanName = typeof name === 'string' ? name.trim().slice(0, 120) : '';
    const nowIso = new Date().toISOString();

    const { data: cfg } = await service
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', gallery.User_ID)
      .maybeSingle();

    const existingMeta = parseEmailSettingsJson(cfg?.Email_Settings);
    const protection = existingMeta._gallery_protection?.[String(gallery.Gallery_ID)] || {};

    await mergeAppConfigEmailMeta(service, gallery.User_ID, (curr) => {
      const map =
        curr._gallery_analytics && typeof curr._gallery_analytics === 'object'
          ? { ...curr._gallery_analytics }
          : {};
      const galKey = String(gallery.Gallery_ID);
      const bucket = map[galKey] && typeof map[galKey] === 'object' ? { ...map[galKey] } : {};
      const events: any[] = Array.isArray(bucket.events) ? [...bucket.events] : [];
      const guests: any[] = Array.isArray(bucket.guests) ? [...bucket.guests] : [];

      events.push({
        eventType: String(eventType),
        email: cleanEmail || null,
        name: cleanName || null,
        mediaId: mediaId ? Number(mediaId) : null,
        size: size || null,
        at: nowIso,
      });

      if (cleanEmail && cleanEmail.includes('@')) {
        const idx = guests.findIndex((g) => String(g?.email || '').toLowerCase() === cleanEmail);
        if (idx >= 0) {
          guests[idx] = {
            ...guests[idx],
            name: cleanName || guests[idx].name || '',
            lastSeenAt: nowIso,
            visitCount: Number(guests[idx].visitCount || 1) + (eventType === 'view' ? 1 : 0),
          };
        } else {
          guests.push({
            email: cleanEmail,
            name: cleanName,
            capturedAt: nowIso,
            lastSeenAt: nowIso,
            visitCount: 1,
          });
        }
      }

      map[galKey] = {
        totalViews: Number(bucket.totalViews || 0) + (eventType === 'view' ? 1 : 0),
        guests: guests.slice(-500),
        events: events.slice(-500),
      };

      return { ...curr, _gallery_analytics: map };
    });

    // Sync captured guest to Newsletter_Subscribers when enabled
    if (
      eventType === 'guest_capture' &&
      cleanEmail &&
      cleanEmail.includes('@') &&
      protection.autoAddGuestsToNewsletter !== false
    ) {
      try {
        const nameParts = cleanName.split(/\s+/).filter(Boolean);
        await service.from('Newsletter_Subscribers').upsert(
          {
            user_id: gallery.User_ID,
            email: cleanEmail,
            first_name: nameParts[0] || '',
            last_name: nameParts.slice(1).join(' ') || '',
            source: `gallery:${slug}`,
            tags: ['gallery-guest', gallery.Title || slug],
            status: 'active',
          },
          { onConflict: 'user_id,email', ignoreDuplicates: false }
        );
      } catch {
        // Non-blocking newsletter sync
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Gallery analytics POST error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
