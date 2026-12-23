export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';
import { checkGalleryDownloadAllowance } from '@/lib/gallery-download-helpers';

const querySchema = z.object({
  slug: z.string().trim().min(1).max(200),
  email: z.string().trim().max(254).optional().default(''),
});

export async function GET(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'gallery-allowance',
      limit: 120,
      windowSeconds: 300,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests.' },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(req.url);
    const parsed = querySchema.safeParse({
      slug: searchParams.get('slug') || '',
      email: searchParams.get('email') || '',
    });

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Missing gallery slug.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Gallery_ID, User_ID, Is_Published')
      .eq('Slug', parsed.data.slug)
      .maybeSingle();

    if (!gallery || !gallery.Is_Published) {
      return NextResponse.json(
        { success: false, error: 'Gallery not found.' },
        { status: 404 }
      );
    }

    const allowance = await checkGalleryDownloadAllowance({
      supabase,
      userId: gallery.User_ID,
      galleryId: gallery.Gallery_ID,
      email: parsed.data.email || null,
      requestedMediaIds: [],
    });

    return NextResponse.json({
      success: true,
      allowance,
    });
  } catch (err: unknown) {
    console.error('[Gallery Allowance GET] error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to check download allowance.' },
      { status: 500 }
    );
  }
}
