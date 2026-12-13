import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = getServiceClient();

    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Title, Slug, Accent_Color, User_ID')
      .eq('Slug', slug)
      .maybeSingle();

    let companyName = 'Clover Gallery';
    if (gallery?.User_ID) {
      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Company_Name')
        .eq('user_id', gallery.User_ID)
        .maybeSingle();
      if (cfg?.Company_Name) companyName = cfg.Company_Name;
    }

    const title = gallery?.Title || 'Photo Gallery';
    const shortName = title.length > 14 ? title.slice(0, 14).trim() : title;
    const themeColor = gallery?.Accent_Color || '#0f766e';

    const manifest = {
      name: `${title} — ${companyName}`,
      short_name: shortName,
      description: `Private client photo gallery curated by ${companyName}.`,
      start_url: `/gallery/${slug}`,
      scope: `/gallery/${slug}`,
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#faf9f6',
      theme_color: themeColor,
      icons: [
        {
          src: `/api/gallery-manifest/${encodeURIComponent(slug)}/icon?size=192`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: `/api/gallery-manifest/${encodeURIComponent(slug)}/icon?size=512`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ],
    };

    return new NextResponse(JSON.stringify(manifest), {
      status: 200,
      headers: {
        'Content-Type': 'application/manifest+json; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Manifest error' }, { status: 500 });
  }
}
