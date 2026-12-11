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
      .select('Custom_Domain, Company_Name')
      .eq('user_id', gallery.User_ID)
      .single();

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
      data: { ...safeGallery, albums: albums || [], media: media || [] },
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
    const { User_ID: _ignoredUserId, Gallery_ID: _ignoredGalleryId, ...safeUpdates } = body;
    
    const { data, error } = await supabase
      .from('Galleries')
      .update(safeUpdates)
      .eq('Gallery_ID', id)
      .eq('User_ID', user.id) // Ensure ownership
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, data });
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
