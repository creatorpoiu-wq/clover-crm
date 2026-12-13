import { NextRequest, NextResponse } from 'next/server';
import {
  authenticateStudioApiKey,
  getWidgetServiceClient,
} from '@/lib/studio-api-auth';
import { slugifyName } from '@/lib/slugify';

export async function GET(req: NextRequest) {
  try {
    const auth = await authenticateStudioApiKey(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = getWidgetServiceClient();
    const { data: galleries, error } = await supabase
      .from('Galleries')
      .select('Gallery_ID, Title, Slug, Client_Name, Is_Published, Gallery_Type, Created_At')
      .eq('User_ID', auth.userId)
      .order('Gallery_ID', { ascending: false });

    if (error) throw error;
    return NextResponse.json({ success: true, galleries: galleries || [] });
  } catch (err: any) {
    console.error('Lightroom galleries GET error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await authenticateStudioApiKey(req);
    if (!auth) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { title, clientName, slug } = await req.json();
    const cleanTitle = String(title || '').trim();
    if (!cleanTitle) {
      return NextResponse.json({ success: false, error: 'Missing gallery title' }, { status: 400 });
    }

    const finalSlug = `${slugifyName(slug || cleanTitle)}-${Date.now().toString(36).slice(-4)}`;
    const supabase = getWidgetServiceClient();

    const { data: gallery, error } = await supabase
      .from('Galleries')
      .insert({
        User_ID: auth.userId,
        Title: cleanTitle,
        Slug: finalSlug,
        Client_Name: clientName ? String(clientName).trim() : '',
        Gallery_Type: 'photos',
        Is_Published: false,
      })
      .select('*')
      .single();

    if (error) throw error;
    return NextResponse.json({ success: true, gallery });
  } catch (err: any) {
    console.error('Lightroom galleries POST error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
