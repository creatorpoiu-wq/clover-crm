import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { normalizeCoverFocus } from '@/lib/gallery-display-utils';

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data, error } = await supabase
      .from('Galleries')
      .select('*')
      .eq('User_ID', user.id)
      .order('Created_At', { ascending: false });

    if (error) throw error;

    const { data: config } = await supabase
      .from('AppConfig')
      .select('Custom_Domain, Email_Settings')
      .eq('user_id', user.id)
      .single();

    let protectionMap: Record<string, any> = {};
    try {
      const parsed = JSON.parse(config?.Email_Settings || '{}');
      if (parsed?._gallery_protection && typeof parsed._gallery_protection === 'object') {
        protectionMap = parsed._gallery_protection;
      }
    } catch {
      protectionMap = {};
    }

    const enriched = (data || []).map((g: any) => ({
      ...g,
      coverFocus: normalizeCoverFocus(protectionMap[String(g.Gallery_ID)]?.coverFocus),
    }));

    return NextResponse.json({ success: true, data: enriched, customDomain: config?.Custom_Domain });
  } catch (err: any) {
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

    const cleanSlug = String(body.Slug || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    if (!body.Title?.trim() || !cleanSlug) {
      return NextResponse.json({ success: false, error: 'Title and valid URL slug are required.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('Galleries')
      .insert({
        User_ID: user.id,
        Title: body.Title.trim(),
        Client_Name: body.Client_Name?.trim() || null,
        Event_Date: body.Event_Date || null,
        Gallery_Type: body.Gallery_Type || 'photos',
        Slug: cleanSlug,
        Is_Published: body.Is_Published || false
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ success: false, error: 'That URL slug is already in use. Please choose another.' }, { status: 409 });
      }
      throw error;
    }

    // Auto-create a default "Highlights" album so the photographer can upload immediately
    await supabase
      .from('Gallery_Albums')
      .insert({
        Gallery_ID: data.Gallery_ID,
        Name: body.Gallery_Type === 'videos' ? 'Films' : 'Highlights',
        Sort_Order: 0
      });

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
