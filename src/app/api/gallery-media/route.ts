import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    
    // Security check: ensure user owns the gallery
    const { data: gallery } = await supabase
      .from('Galleries')
      .select('User_ID')
      .eq('Gallery_ID', body.Gallery_ID)
      .single();

    if (!gallery || gallery.User_ID !== user.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('Gallery_Media')
      .insert({
        Gallery_ID: body.Gallery_ID,
        Album_ID: body.Album_ID || null,
        Media_Type: body.Media_Type || 'photo',
        Url: body.Url,
        Thumbnail_Url: body.Thumbnail_Url || body.Url,
        File_Name: body.File_Name || 'media',
        Caption: body.Caption || null,
        Sort_Order: body.Sort_Order || 0
      })
      .select()
      .single();

    if (error) throw error;

    // Update counts
    const { count: photoCount } = await supabase.from('Gallery_Media').select('*', { count: 'exact', head: true }).eq('Gallery_ID', body.Gallery_ID).eq('Media_Type', 'photo');
    const { count: videoCount } = await supabase.from('Gallery_Media').select('*', { count: 'exact', head: true }).eq('Gallery_ID', body.Gallery_ID).eq('Media_Type', 'video');
    
    await supabase.from('Galleries').update({ 
      Photo_Count: photoCount || 0, 
      Video_Count: videoCount || 0 
    }).eq('Gallery_ID', body.Gallery_ID);

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { Media_ID, Gallery_ID: _ignoredGalleryId, ...updates } = body;

    // Verify parent gallery ownership
    const { data: existingMedia } = await supabase
      .from('Gallery_Media')
      .select('Gallery_ID, Galleries!inner(User_ID)')
      .eq('Media_ID', Media_ID)
      .eq('Galleries.User_ID', user.id)
      .single();

    if (!existingMedia) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const { data, error } = await supabase
      .from('Gallery_Media')
      .update(updates)
      .eq('Media_ID', Media_ID)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { galleryId, mediaIds, albumId } = body as {
      galleryId?: number;
      mediaIds?: number[];
      albumId?: number | null;
    };

    if (!galleryId || !Array.isArray(mediaIds) || mediaIds.length === 0) {
      return NextResponse.json({ success: false, error: 'Missing galleryId or mediaIds' }, { status: 400 });
    }

    const { data: gallery } = await supabase
      .from('Galleries')
      .select('User_ID')
      .eq('Gallery_ID', galleryId)
      .single();

    if (!gallery || gallery.User_ID !== user.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const { error } = await supabase
      .from('Gallery_Media')
      .update({ Album_ID: albumId ?? null })
      .in('Media_ID', mediaIds)
      .eq('Gallery_ID', galleryId);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const url = new URL(request.url);
    const idParam = url.searchParams.get('id');
    const idsParam = url.searchParams.get('ids');

    const targetIds = idsParam
      ? idsParam.split(',').map(v => Number(v.trim())).filter(n => Number.isFinite(n) && n > 0)
      : idParam
      ? [Number(idParam)].filter(n => Number.isFinite(n) && n > 0)
      : [];

    if (targetIds.length === 0) {
      return NextResponse.json({ success: false, error: 'Missing media id(s)' }, { status: 400 });
    }

    const { data: mediaItems } = await supabase
      .from('Gallery_Media')
      .select('Media_ID, Gallery_ID, Galleries!inner(User_ID)')
      .in('Media_ID', targetIds)
      .eq('Galleries.User_ID', user.id);

    if (!mediaItems || mediaItems.length === 0) {
      return NextResponse.json({ success: false, error: 'Media not found or unauthorized' }, { status: 404 });
    }

    const authorizedIds = mediaItems.map(m => m.Media_ID);
    const affectedGalleryIds = Array.from(new Set(mediaItems.map(m => m.Gallery_ID)));

    const { error } = await supabase
      .from('Gallery_Media')
      .delete()
      .in('Media_ID', authorizedIds);

    if (error) throw error;

    // Update counts for every affected gallery
    for (const gId of affectedGalleryIds) {
      const { count: photoCount } = await supabase.from('Gallery_Media').select('*', { count: 'exact', head: true }).eq('Gallery_ID', gId).eq('Media_Type', 'photo');
      const { count: videoCount } = await supabase.from('Gallery_Media').select('*', { count: 'exact', head: true }).eq('Gallery_ID', gId).eq('Media_Type', 'video');

      await supabase.from('Galleries').update({
        Photo_Count: photoCount || 0,
        Video_Count: videoCount || 0
      }).eq('Gallery_ID', gId);
    }

    return NextResponse.json({ success: true, deletedCount: authorizedIds.length });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
