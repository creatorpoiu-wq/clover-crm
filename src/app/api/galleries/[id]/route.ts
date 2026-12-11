import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';

// GET can be public or auth'd
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const isPublic = url.searchParams.get('public') === 'true';

    let supabase;
    let authedUserId: string | null = null;
    if (isPublic) {
      // Use service role for public access to bypass RLS issues, check Is_Published manually
      supabase = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
    } else {
      supabase = await createServerClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
      }
      authedUserId = user.id;
    }

    // Fetch gallery
    const query = supabase.from('Galleries').select('*');
    
    // id could be Slug or ID depending on the request type
    if (isNaN(Number(id))) {
      query.eq('Slug', id);
    } else {
      query.eq('Gallery_ID', id);
    }

    if (!isPublic && authedUserId) {
      query.eq('User_ID', authedUserId);
    }

    const { data: gallery, error } = await query.single();

    if (error) throw error;

    if (isPublic && !gallery.Is_Published) {
      return NextResponse.json({ success: false, error: 'Gallery not published' }, { status: 404 });
    }

    const { data: config } = await supabase
      .from('AppConfig')
      .select('Custom_Domain, Company_Name, Email_Settings')
      .eq('user_id', gallery.User_ID)
      .single();

    let parsedEmailSettings: Record<string, any> = {};
    try {
      parsedEmailSettings = JSON.parse(config?.Email_Settings || '{}') || {};
    } catch {
      parsedEmailSettings = {};
    }
    const rawProtection =
      parsedEmailSettings?._gallery_protection?.[String(gallery.Gallery_ID)] || {};
    const protection = {
      watermarkEnabled: Boolean(rawProtection.watermarkEnabled),
      watermarkText:
        typeof rawProtection.watermarkText === 'string' && rawProtection.watermarkText.trim()
          ? rawProtection.watermarkText.trim()
          : config?.Company_Name || 'PROOF',
      expiresAt: typeof rawProtection.expiresAt === 'string' ? rawProtection.expiresAt : '',
      hasDownloadPin: Boolean(
        typeof rawProtection.downloadPin === 'string' && rawProtection.downloadPin.trim().length > 0
      ),
      ...(isPublic
        ? {}
        : {
            downloadPin:
              typeof rawProtection.downloadPin === 'string' ? rawProtection.downloadPin : '',
          }),
    };

    // Server-side password verification for public requests — never leak Password or media when locked
    if (isPublic && gallery.Password && String(gallery.Password).trim().length > 0) {
      const providedPassword = request.headers.get('x-gallery-password') ?? '';
      if (providedPassword !== gallery.Password) {
        return NextResponse.json({
          success: true,
          locked: true,
          invalidPassword: Boolean(providedPassword),
          data: {
            Gallery_ID: gallery.Gallery_ID,
            Title: gallery.Title,
            Client_Name: gallery.Client_Name,
            Event_Date: gallery.Event_Date,
            Cover_Image: gallery.Cover_Image,
            Slug: gallery.Slug,
            Gallery_Type: gallery.Gallery_Type,
            Is_Published: gallery.Is_Published,
            hasPassword: true,
            albums: [],
            media: [],
          },
          customDomain: config?.Custom_Domain,
          companyName: config?.Company_Name,
        });
      }
    }

    // Fetch albums
    const { data: albums, error: albumsError } = await supabase
      .from('Gallery_Albums')
      .select('*')
      .eq('Gallery_ID', gallery.Gallery_ID)
      .order('Sort_Order', { ascending: true })
      .order('Album_ID', { ascending: true });

    if (albumsError) throw albumsError;

    // Fetch media
    const { data: media, error: mediaError } = await supabase
      .from('Gallery_Media')
      .select('*')
      .eq('Gallery_ID', gallery.Gallery_ID)
      .order('Sort_Order', { ascending: true })
      .order('Created_At', { ascending: true });

    if (mediaError) throw mediaError;

    const safeGallery = isPublic
      ? { ...gallery, Password: null, hasPassword: Boolean(gallery.Password) }
      : gallery;

    return NextResponse.json({ 
      success: true, 
      locked: false,
      data: { ...safeGallery, protection, albums: albums || [], media: media || [] },
      customDomain: config?.Custom_Domain,
      companyName: config?.Company_Name
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      User_ID: _ignoredUserId,
      Gallery_ID: _ignoredGalleryId,
      protection: protectionUpdate,
      ...safeUpdates
    } = body;
    
    const { data, error } = await supabase
      .from('Galleries')
      .update(safeUpdates)
      .eq('Gallery_ID', id)
      .eq('User_ID', user.id) // Ensure ownership
      .select()
      .single();

    if (error) throw error;

    let savedProtection: any = undefined;
    if (protectionUpdate && typeof protectionUpdate === 'object') {
      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Email_Settings, Company_Name')
        .eq('user_id', user.id)
        .single();
      let settingsObj: Record<string, any> = {};
      try {
        settingsObj = JSON.parse(cfg?.Email_Settings || '{}') || {};
      } catch {
        settingsObj = {};
      }
      const nextMap = {
        ...(settingsObj._gallery_protection && typeof settingsObj._gallery_protection === 'object'
          ? settingsObj._gallery_protection
          : {}),
        [String(data.Gallery_ID)]: {
          watermarkEnabled: Boolean(protectionUpdate.watermarkEnabled),
          watermarkText: String(protectionUpdate.watermarkText || '').trim(),
          downloadPin: String(protectionUpdate.downloadPin || '').replace(/\D/g, '').slice(0, 6),
          expiresAt: String(protectionUpdate.expiresAt || '').trim(),
        },
      };
      settingsObj._gallery_protection = nextMap;
      await supabase
        .from('AppConfig')
        .update({ Email_Settings: JSON.stringify(settingsObj) })
        .eq('user_id', user.id);

      const stored = nextMap[String(data.Gallery_ID)];
      savedProtection = {
        ...stored,
        hasDownloadPin: stored.downloadPin.length > 0,
      };
    }

    return NextResponse.json({
      success: true,
      data: savedProtection ? { ...data, protection: savedProtection } : data,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const supabase = await createServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { error } = await supabase
      .from('Galleries')
      .delete()
      .eq('Gallery_ID', id)
      .eq('User_ID', user.id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

// Public Download PIN Verification
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const pinAttempt = String(body.pin || '').replace(/\D/g, '');

    const supabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const query = supabase.from('Galleries').select('Gallery_ID, User_ID');
    if (isNaN(Number(id))) {
      query.eq('Slug', id);
    } else {
      query.eq('Gallery_ID', id);
    }
    const { data: gallery, error } = await query.single();
    if (error || !gallery) {
      return NextResponse.json({ success: false, error: 'Gallery not found' }, { status: 404 });
    }

    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', gallery.User_ID)
      .single();

    let settingsObj: Record<string, any> = {};
    try {
      settingsObj = JSON.parse(cfg?.Email_Settings || '{}') || {};
    } catch {
      settingsObj = {};
    }

    const expectedPin = String(
      settingsObj?._gallery_protection?.[String(gallery.Gallery_ID)]?.downloadPin || ''
    ).replace(/\D/g, '');

    if (!expectedPin || pinAttempt === expectedPin) {
      return NextResponse.json({ success: true, verified: true });
    }

    return NextResponse.json({ success: true, verified: false, error: 'Incorrect download PIN.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
