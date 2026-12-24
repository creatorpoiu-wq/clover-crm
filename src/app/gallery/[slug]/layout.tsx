import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getSupabaseAdmin } from '@/lib/supabase-admin';

function resolveAbsoluteImageUrl(rawUrl: string | null | undefined, origin: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${origin.replace(/\/+$/, '')}${trimmed}`;
  return trimmed;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') || hdrs.get('host') || '';
  const proto = hdrs.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https');
  const origin = host
    ? `${proto}://${host}`
    : (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_BASE_URL || 'https://studio.crmarx.com').replace(/\/+$/, '');

  let galleryTitle = 'Photo Gallery';
  let companyName = '';
  let coverImage: string | null = null;

  try {
    const supabase = getSupabaseAdmin();
    const { data: gallery } = await supabase
      .from('Galleries')
      .select('Gallery_ID, User_ID, Title, Client_Name, Cover_Image')
      .eq('Slug', slug)
      .maybeSingle();

    if (gallery) {
      galleryTitle = gallery.Title || gallery.Client_Name || 'Photo Gallery';
      coverImage = resolveAbsoluteImageUrl(gallery.Cover_Image, origin);

      if (gallery.User_ID) {
        const { data: cfg } = await supabase
          .from('AppConfig')
          .select('Company_Name, Business_Logo')
          .eq('user_id', gallery.User_ID)
          .maybeSingle();
        if (cfg?.Company_Name) companyName = cfg.Company_Name;
        if (!coverImage && cfg?.Business_Logo) {
          coverImage = resolveAbsoluteImageUrl(cfg.Business_Logo, origin);
        }
      }

      if (!coverImage) {
        const { data: firstPhoto } = await supabase
          .from('Gallery_Media')
          .select('Thumbnail_Url, Url')
          .eq('Gallery_ID', gallery.Gallery_ID)
          .eq('Media_Type', 'photo')
          .order('Sort_Order', { ascending: true })
          .limit(1)
          .maybeSingle();
        coverImage = resolveAbsoluteImageUrl(firstPhoto?.Thumbnail_Url || firstPhoto?.Url, origin);
      }
    }
  } catch {
    // Fall back to clean white-label defaults
  }

  const pageTitle = companyName ? `${galleryTitle} | ${companyName}` : galleryTitle;
  const description = companyName
    ? `View and download photos from ${galleryTitle} by ${companyName}.`
    : `View and download photos from ${galleryTitle}.`;
  const galleryUrl = `${origin}/gallery/${encodeURIComponent(slug)}`;

  return {
    title: pageTitle,
    description,
    manifest: `/api/gallery-manifest/${encodeURIComponent(slug)}`,
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: galleryTitle,
    },
    icons: {
      icon: `/api/gallery-manifest/${encodeURIComponent(slug)}/icon?size=192`,
      apple: `/api/gallery-manifest/${encodeURIComponent(slug)}/icon?size=512`,
    },
    openGraph: {
      title: pageTitle,
      description,
      url: galleryUrl,
      siteName: companyName || 'Photo Gallery',
      type: 'website',
      ...(coverImage ? { images: [{ url: coverImage, alt: galleryTitle }] } : {}),
    },
    twitter: {
      card: coverImage ? 'summary_large_image' : 'summary',
      title: pageTitle,
      description,
      ...(coverImage ? { images: [coverImage] } : {}),
    },
  };
}

export default function GallerySlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
