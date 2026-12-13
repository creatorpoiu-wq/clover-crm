import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import {
  mergeAppConfigEmailMeta,
  parseEmailSettingsJson,
} from '@/lib/app-config-meta';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const galleryId = url.searchParams.get('galleryId');

    if (!galleryId) {
      return NextResponse.json({ success: false, error: 'Missing galleryId parameter' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data: gallery, error: galleryError } = await supabase
      .from('Galleries')
      .select('User_ID')
      .eq('Gallery_ID', galleryId)
      .single();

    if (galleryError || !gallery || gallery.User_ID !== user.id) {
      return NextResponse.json({ success: false, error: "Unauthorized to access this gallery's proofing data" }, { status: 403 });
    }

    const serviceSupabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const [{ data: favorites, error: favsError }, { data: cfg }] = await Promise.all([
      serviceSupabase
        .from('Gallery_Favorites')
        .select(`
          Favorite_ID,
          Client_Email,
          Created_At,
          Media_ID,
          Gallery_Media:Media_ID (
            Url,
            Thumbnail_Url,
            Media_Type,
            File_Name
          )
        `)
        .eq('Gallery_ID', galleryId)
        .order('Created_At', { ascending: false }),
      supabase
        .from('AppConfig')
        .select('Email_Settings')
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    if (favsError) throw favsError;

    const meta = parseEmailSettingsJson(cfg?.Email_Settings);
    const proofingBucket = meta._gallery_proofing?.[String(galleryId)]?.clients || {};

    const grouped: Record<string, any[]> = {};
    (favorites || []).forEach((fav: any) => {
      const email = fav.Client_Email;
      if (!grouped[email]) grouped[email] = [];

      const mediaItem = Array.isArray(fav.Gallery_Media) ? fav.Gallery_Media[0] : fav.Gallery_Media;
      const clientMeta = proofingBucket[email.toLowerCase().trim()] || {};
      const note = clientMeta?.notes?.[String(fav.Media_ID)] || '';

      grouped[email].push({
        favoriteId: fav.Favorite_ID,
        mediaId: fav.Media_ID,
        createdAt: fav.Created_At,
        url: mediaItem?.Url || '',
        thumbnailUrl: mediaItem?.Thumbnail_Url || '',
        mediaType: mediaItem?.Media_Type || 'photo',
        fileName: mediaItem?.File_Name || `media-${fav.Media_ID}`,
        note,
      });
    });

    const clientStatuses: Record<string, { locked: boolean; submittedAt: string | null; submittedListName: string | null; lists: Record<string, number[]>; notes: Record<string, string> }> = {};
    for (const [emailKey, cMeta] of Object.entries<any>(proofingBucket)) {
      clientStatuses[emailKey] = {
        locked: Boolean(cMeta?.locked),
        submittedAt: cMeta?.submittedAt || null,
        submittedListName: cMeta?.submittedListName || null,
        lists: cMeta?.lists || {},
        notes: cMeta?.notes || {},
      };
      if (!grouped[emailKey]) {
        grouped[emailKey] = [];
      }
    }

    return NextResponse.json({ success: true, data: grouped, clientStatuses });
  } catch (err: any) {
    console.error('Error fetching admin proofing data:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { action, galleryId, clientEmail } = body;
    if (action !== 'unlock_selection' || !galleryId || !clientEmail) {
      return NextResponse.json({ success: false, error: 'Invalid unlock parameters' }, { status: 400 });
    }

    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Gallery_ID, User_ID')
      .eq('Gallery_ID', galleryId)
      .eq('User_ID', user.id)
      .maybeSingle();

    if (!gallery) {
      return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
    }

    const cleanEmail = String(clientEmail).toLowerCase().trim();
    const galKey = String(galleryId);

    await mergeAppConfigEmailMeta(supabase, user.id, (curr) => {
      const gp = curr._gallery_proofing && typeof curr._gallery_proofing === 'object' ? { ...curr._gallery_proofing } : {};
      const gb = gp[galKey] && typeof gp[galKey] === 'object' ? { ...gp[galKey] } : {};
      const clients = gb.clients && typeof gb.clients === 'object' ? { ...gb.clients } : {};
      if (clients[cleanEmail]) {
        clients[cleanEmail] = {
          ...clients[cleanEmail],
          locked: false,
        };
      }
      gb.clients = clients;
      gp[galKey] = gb;
      return { ...curr, _gallery_proofing: gp };
    });

    return NextResponse.json({ success: true, unlocked: true });
  } catch (err: any) {
    console.error('Error unlocking proofing selection:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
