import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { fetchMediaBytes } from '@/lib/gallery-download-helpers';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

async function generateMonogramIcon(letter: string, size: number, accentHex: string): Promise<Buffer> {
  const safeLetter = (letter || 'C').charAt(0).toUpperCase().replace(/[^A-Z0-9]/g, 'C');
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="${accentHex}" />
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Georgia, serif" font-weight="600" font-size="${Math.round(size * 0.48)}">${safeLetter}</text>
    </svg>
  `;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const rawSize = Number(new URL(req.url).searchParams.get('size') || 192);
    const size = rawSize >= 512 ? 512 : 192;

    const supabase = getServiceClient();
    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Title, Cover_Url, Accent_Color')
      .eq('Slug', slug)
      .maybeSingle();

    const accent = gallery?.Accent_Color || '#1c1d22';
    const coverUrl = gallery?.Cover_Url || '';

    if (coverUrl) {
      try {
        const fetched = await fetchMediaBytes(coverUrl);
        if (fetched?.buffer) {
          const iconBuf = await sharp(fetched.buffer)
            .rotate()
            .resize(size, size, { fit: 'cover', position: 'centre' })
            .png()
            .toBuffer();
          return new NextResponse(new Uint8Array(iconBuf), {
            status: 200,
            headers: {
              'Content-Type': 'image/png',
              'Cache-Control': 'public, max-age=3600',
            },
          });
        }
      } catch {
        // Fallback to monogram icon below
      }
    }

    const fallback = await generateMonogramIcon(gallery?.Title || slug, size, accent);
    return new NextResponse(new Uint8Array(fallback), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Icon generation error' }, { status: 500 });
  }
}
