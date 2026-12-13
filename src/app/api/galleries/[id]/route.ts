import { NextResponse } from 'next/server';
import { createClient as createServerClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { normalizeCoverFocus } from '@/lib/gallery-display-utils';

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
    const coverFocus = normalizeCoverFocus(rawProtection.coverFocus);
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
      maxFreeDownloads: Math.max(0, Number(rawProtection.maxFreeDownloads) || 0),
      allowWebSize: rawProtection.allowWebSize !== false,
      allowHighRes: rawProtection.allowHighRes !== false,
      extraPhotoPrice: Math.max(1, Number(rawProtection.extraPhotoPrice) || 15),
      fullGalleryDigitalPrice: Math.max(5, Number(rawProtection.fullGalleryDigitalPrice) || 149),
      requireGuestEmail: Boolean(rawProtection.requireGuestEmail),
      guestGateHeadline:
        typeof rawProtection.guestGateHeadline === 'string' ? rawProtection.guestGateHeadline : '',
      autoAddGuestsToNewsletter: rawProtection.autoAddGuestsToNewsletter !== false,
      maxProofingSelections: Math.max(0, Number(rawProtection.maxProofingSelections) || 0),
      ...(isPublic
        ? {}
        : {
            downloadPin:
              typeof rawProtection.downloadPin === 'string' ? rawProtection.downloadPin : '',
          }),
    };

    const banner = parsedEmailSettings?._store_settings?.saleBanner;
    const isBannerActive =
      Boolean(banner?.enabled) &&
      (!banner.expiresAt || new Date(banner.expiresAt).getTime() > Date.now());
    const saleBanner = isBannerActive
      ? {
          enabled: true,
          headline: String(banner.headline || 'Early-Bird Print Sale'),
          discountPct: Number(banner.discountPct) || 0,
          couponCode: String(banner.couponCode || '').toUpperCase(),
          expiresAt: String(banner.expiresAt || ''),
        }
      : null;
    const stripeEnabled = Boolean(
      parsedEmailSettings?._stripe_config?.enableStripe &&
        parsedEmailSettings?._stripe_config?.stripeSecretKey
    );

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
            coverFocus,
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
      data: {
        ...safeGallery,
        coverFocus,
        protection,
        saleBanner,
        stripeEnabled,
        albums: albums || [],
        media: media || [],
      },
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
      coverFocus: coverFocusUpdate,
      ...safeUpdates
    } = body;

    let data: any = null;
    if (Object.keys(safeUpdates).length > 0) {
      const { data: updated, error } = await supabase
        .from('Galleries')
        .update(safeUpdates)
        .eq('Gallery_ID', id)
        .eq('User_ID', user.id) // Ensure ownership
        .select()
        .single();

      if (error) throw error;
      data = updated;
    } else {
      const { data: existing, error } = await supabase
        .from('Galleries')
        .select('*')
        .eq('Gallery_ID', id)
        .eq('User_ID', user.id)
        .single();

      if (error) throw error;
      data = existing;
    }

    let savedProtection: any = undefined;
    let savedCoverFocus: any = undefined;
    const hasProtectionUpdate = Boolean(protectionUpdate && typeof protectionUpdate === 'object');
    const hasFocusUpdate = Boolean(coverFocusUpdate && typeof coverFocusUpdate === 'object');

    if (hasProtectionUpdate || hasFocusUpdate) {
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
      const existingGalleryMeta =
        settingsObj._gallery_protection?.[String(data.Gallery_ID)] || {};

      const nextFocus = hasFocusUpdate
        ? normalizeCoverFocus(coverFocusUpdate)
        : normalizeCoverFocus(existingGalleryMeta.coverFocus);

      const nextEntry = {
        watermarkEnabled: hasProtectionUpdate && protectionUpdate.watermarkEnabled !== undefined
          ? Boolean(protectionUpdate.watermarkEnabled)
          : Boolean(existingGalleryMeta.watermarkEnabled),
        watermarkText: hasProtectionUpdate && protectionUpdate.watermarkText !== undefined
          ? String(protectionUpdate.watermarkText || '').trim()
          : String(existingGalleryMeta.watermarkText || '').trim(),
        downloadPin: hasProtectionUpdate && protectionUpdate.downloadPin !== undefined
          ? String(protectionUpdate.downloadPin || '').replace(/\D/g, '').slice(0, 6)
          : String(existingGalleryMeta.downloadPin || '').replace(/\D/g, '').slice(0, 6),
        expiresAt: hasProtectionUpdate && protectionUpdate.expiresAt !== undefined
          ? String(protectionUpdate.expiresAt || '').trim()
          : String(existingGalleryMeta.expiresAt || '').trim(),
        maxFreeDownloads: hasProtectionUpdate && protectionUpdate.maxFreeDownloads !== undefined
          ? Math.max(0, Number(protectionUpdate.maxFreeDownloads) || 0)
          : Math.max(0, Number(existingGalleryMeta.maxFreeDownloads) || 0),
        allowWebSize: hasProtectionUpdate && protectionUpdate.allowWebSize !== undefined
          ? Boolean(protectionUpdate.allowWebSize)
          : existingGalleryMeta.allowWebSize !== false,
        allowHighRes: hasProtectionUpdate && protectionUpdate.allowHighRes !== undefined
          ? Boolean(protectionUpdate.allowHighRes)
          : existingGalleryMeta.allowHighRes !== false,
        extraPhotoPrice: hasProtectionUpdate && protectionUpdate.extraPhotoPrice !== undefined
          ? Math.max(1, Number(protectionUpdate.extraPhotoPrice) || 15)
          : Math.max(1, Number(existingGalleryMeta.extraPhotoPrice) || 15),
        fullGalleryDigitalPrice: hasProtectionUpdate && protectionUpdate.fullGalleryDigitalPrice !== undefined
          ? Math.max(5, Number(protectionUpdate.fullGalleryDigitalPrice) || 149)
          : Math.max(5, Number(existingGalleryMeta.fullGalleryDigitalPrice) || 149),
        requireGuestEmail: hasProtectionUpdate && protectionUpdate.requireGuestEmail !== undefined
          ? Boolean(protectionUpdate.requireGuestEmail)
          : Boolean(existingGalleryMeta.requireGuestEmail),
        guestGateHeadline: hasProtectionUpdate && protectionUpdate.guestGateHeadline !== undefined
          ? String(protectionUpdate.guestGateHeadline || '').trim()
          : String(existingGalleryMeta.guestGateHeadline || '').trim(),
        autoAddGuestsToNewsletter: hasProtectionUpdate && protectionUpdate.autoAddGuestsToNewsletter !== undefined
          ? Boolean(protectionUpdate.autoAddGuestsToNewsletter)
          : existingGalleryMeta.autoAddGuestsToNewsletter !== false,
        maxProofingSelections: hasProtectionUpdate && protectionUpdate.maxProofingSelections !== undefined
          ? Math.max(0, Number(protectionUpdate.maxProofingSelections) || 0)
          : Math.max(0, Number(existingGalleryMeta.maxProofingSelections) || 0),
        coverFocus: nextFocus,
      };

      const nextMap = {
        ...(settingsObj._gallery_protection && typeof settingsObj._gallery_protection === 'object'
          ? settingsObj._gallery_protection
          : {}),
        [String(data.Gallery_ID)]: nextEntry,
      };
      settingsObj._gallery_protection = nextMap;
      await supabase
        .from('AppConfig')
        .update({ Email_Settings: JSON.stringify(settingsObj) })
        .eq('user_id', user.id);

      savedCoverFocus = nextFocus;
      savedProtection = {
        watermarkEnabled: nextEntry.watermarkEnabled,
        watermarkText: nextEntry.watermarkText,
        downloadPin: nextEntry.downloadPin,
        expiresAt: nextEntry.expiresAt,
        hasDownloadPin: nextEntry.downloadPin.length > 0,
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        ...data,
        ...(savedProtection ? { protection: savedProtection } : {}),
        ...(savedCoverFocus ? { coverFocus: savedCoverFocus } : {}),
      },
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
