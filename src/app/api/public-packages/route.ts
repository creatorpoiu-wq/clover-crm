export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';
import { getStudioFxRates } from '@/lib/fx-rates-server';
import {
  DEFAULT_JMD_RATE,
  DEFAULT_PACKAGE_ADDONS,
  getEditorialCollectionDescription,
  parsePackageInclusions,
  toEditorialTitleCase,
  type CuratedCollection,
  type PackageAddon,
} from '@/utils/packagePricing';

export async function GET(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'public-packages',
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
    const studioSlug = (searchParams.get('studioSlug') || '').trim();
    const userIdParam = (searchParams.get('userId') || '').trim();

    const supabase = getSupabaseAdmin();

    let cfg: Record<string, unknown> | null = null;

    if (studioSlug) {
      const { data } = await supabase
        .from('AppConfig')
        .select(
          'user_id, Company_Name, Business_Logo, Contact_Email, Phone, Website, Business_Address, Brand_Color, Business_Slug, Email_Settings'
        )
        .ilike('Business_Slug', studioSlug)
        .limit(1)
        .maybeSingle();
      cfg = data;
    }

    if (!cfg && userIdParam) {
      const { data } = await supabase
        .from('AppConfig')
        .select(
          'user_id, Company_Name, Business_Logo, Contact_Email, Phone, Website, Business_Address, Brand_Color, Business_Slug, Email_Settings'
        )
        .eq('user_id', userIdParam)
        .limit(1)
        .maybeSingle();
      cfg = data;
    }

    if (!cfg && !studioSlug) {
      const { data } = await supabase
        .from('AppConfig')
        .select(
          'user_id, Company_Name, Business_Logo, Contact_Email, Phone, Website, Business_Address, Brand_Color, Business_Slug, Email_Settings'
        )
        .order('Config_ID', { ascending: true })
        .limit(1)
        .maybeSingle();
      cfg = data;
    }

    if (!cfg?.user_id) {
      return NextResponse.json(
        { success: false, error: 'Studio not found.' },
        { status: 404 }
      );
    }

    const userId = String(cfg.user_id);
    const emailMeta = parseEmailSettingsJson(
      typeof cfg.Email_Settings === 'string' ? cfg.Email_Settings : null
    );
    const packageMeta =
      emailMeta._package_meta && typeof emailMeta._package_meta === 'object'
        ? emailMeta._package_meta
        : {};

    const [{ data: rawPackages }, { data: bookingSettings }, { fx, config: currencyConfig }] =
      await Promise.all([
        supabase
          .from('Packages')
          .select('Package_ID, Session_ID, Name, Duration, Items, Description, Price, Sessions(Service_Type, Session_Type)')
          .eq('user_id', userId)
          .order('Price', { ascending: true }),
        supabase
          .from('Booking_Settings')
          .select('Addons, Retainer_Type, Retainer_Amount')
          .eq('user_id', userId)
          .limit(1)
          .maybeSingle(),
        getStudioFxRates(supabase, userId),
      ]);

    const collections: CuratedCollection[] = (rawPackages || []).map((pkg: Record<string, unknown>) => {
      const rawSess = pkg.Sessions;
      const sess = (Array.isArray(rawSess) ? rawSess[0] : rawSess) as
        | { Session_Type?: string; Service_Type?: string }
        | null
        | undefined;
      const metaEntry = (packageMeta[String(pkg.Package_ID)] || {}) as { heroImageUrl?: unknown };
      const normalizedName = toEditorialTitleCase(String(pkg.Name || 'Collection'));
      return {
        id: Number(pkg.Package_ID),
        name: normalizedName,
        duration: String(pkg.Duration || '').trim(),
        description: getEditorialCollectionDescription(
          normalizedName,
          String(pkg.Description || '')
        ),
        priceUsd: Number(pkg.Price) || 0,
        inclusions: parsePackageInclusions(pkg.Items as string | string[] | null | undefined),
        heroImageUrl:
          typeof metaEntry.heroImageUrl === 'string' && metaEntry.heroImageUrl.trim()
            ? metaEntry.heroImageUrl.trim()
            : null,
        sessionType: sess?.Session_Type ? toEditorialTitleCase(sess.Session_Type) : null,
        serviceType: sess?.Service_Type || null,
      };
    });

    // Load studio's configured Booking_Settings.Addons if present, otherwise curated defaults
    const savedAddons: PackageAddon[] = Array.isArray(bookingSettings?.Addons)
      ? (bookingSettings.Addons as Array<Record<string, unknown>>)
          .filter((a) => Boolean(a && a.name))
          .map((a, idx) => ({
            id: String(a.id || `addon-${idx}`),
            name: String(a.name),
            description: String(a.desc || a.description || ''),
            priceUsd: Math.max(0, Number(a.price) || 0),
          }))
      : [];

    const addons: PackageAddon[] = savedAddons.length > 0 ? savedAddons : DEFAULT_PACKAGE_ADDONS;

    const retainerPct =
      bookingSettings?.Retainer_Type === 'percent' &&
      Number.isFinite(Number(bookingSettings?.Retainer_Amount))
        ? Math.max(0, Math.min(100, Number(bookingSettings.Retainer_Amount)))
        : 50;

    return NextResponse.json({
      success: true,
      studio: {
        userId,
        companyName: cfg.Company_Name || 'C.R Marx Photography',
        logoUrl: cfg.Business_Logo || null,
        contactEmail: cfg.Contact_Email || 'thecrmarx@gmail.com',
        phone: cfg.Phone || '1-876-797-3117',
        website: cfg.Website || null,
        businessAddress: cfg.Business_Address || null,
        brandColor: cfg.Brand_Color || '#1B4D3E',
        businessSlug: cfg.Business_Slug || '',
      },
      collections,
      addons,
      retainerPct,
      currency: {
        enabled: currencyConfig.enabled,
        rates: {
          USD: 1,
          CAD: fx.rates.CAD,
          GBP: fx.rates.GBP,
          JMD: DEFAULT_JMD_RATE,
        },
        source: fx.source,
        asOfDate: fx.asOfDate,
      },
    });
  } catch (err: unknown) {
    console.error('[Public Packages GET] error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to load packages.' },
      { status: 500 }
    );
  }
}
