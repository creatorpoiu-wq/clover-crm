export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { getStudioFxRates } from '@/lib/fx-rates-server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';

export async function GET(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'fx-rates',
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
    let userId = searchParams.get('userId') || null;
    const businessSlug = searchParams.get('businessSlug') || searchParams.get('slug') || null;
    const gallerySlug = searchParams.get('gallerySlug') || null;
    const inquiryIdParam = searchParams.get('inquiryId') || null;

    const supabase = getSupabaseAdmin();

    if (!userId && gallerySlug) {
      const { data: gallery } = await supabase
        .from('Galleries')
        .select('User_ID')
        .eq('Slug', gallerySlug)
        .limit(1)
        .maybeSingle();
      if (gallery?.User_ID) userId = gallery.User_ID;
    }

    if (!userId && inquiryIdParam) {
      const cleanId = inquiryIdParam.includes('-')
        ? inquiryIdParam.split('-').pop() || ''
        : inquiryIdParam;
      const numericId = Number(cleanId);
      if (Number.isFinite(numericId) && numericId > 0) {
        const { data: inq } = await supabase
          .from('Inquiries')
          .select('user_id')
          .eq('Inquiry_ID', numericId)
          .limit(1)
          .maybeSingle();
        if (inq?.user_id) userId = inq.user_id;
      }
    }

    if (!userId && businessSlug) {
      const { data: cfgBySlug } = await supabase
        .from('AppConfig')
        .select('user_id')
        .eq('Business_Slug', businessSlug)
        .limit(1)
        .maybeSingle();
      if (cfgBySlug?.user_id) {
        userId = cfgBySlug.user_id;
      } else {
        const { data: pkgBySlug } = await supabase
          .from('Packages')
          .select('user_id')
          .eq('Slug', businessSlug)
          .limit(1)
          .maybeSingle();
        if (pkgBySlug?.user_id) userId = pkgBySlug.user_id;
      }
    }

    if (!userId) {
      try {
        const authSupabase = await createClient();
        const { data } = await authSupabase.auth.getUser();
        if (data?.user?.id) userId = data.user.id;
      } catch {
        // Public unauthenticated caller — fallback to first studio config or defaults
      }
    }

    if (!userId) {
      const { data: defaultCfg } = await supabase
        .from('AppConfig')
        .select('user_id')
        .limit(1)
        .maybeSingle();
      if (defaultCfg?.user_id) userId = defaultCfg.user_id;
    }

    const { fx, config } = await getStudioFxRates(supabase, userId);

    return NextResponse.json({
      success: true,
      fx,
      config,
    });
  } catch (error: unknown) {
    console.error('[FX Rates API Error]:', error);
    return NextResponse.json(
      { success: false, error: 'Unable to fetch FX rates.' },
      { status: 500 }
    );
  }
}
