import type { Metadata } from 'next';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import CollectionsPackagesClient from '@/components/packages-public/CollectionsPackagesClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ studioSlug: string }>;
}): Promise<Metadata> {
  const { studioSlug } = await params;
  let companyName = 'Photography Studio';
  let logoUrl: string | null = null;

  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('AppConfig')
      .select('Company_Name, Business_Logo')
      .ilike('Business_Slug', studioSlug)
      .limit(1)
      .maybeSingle();
    if (data?.Company_Name) companyName = data.Company_Name;
    if (data?.Business_Logo && /^https?:\/\//i.test(data.Business_Logo)) {
      logoUrl = data.Business_Logo;
    }
  } catch {
    // default white-label metadata
  }

  const title = `Collections & Custom Packages | ${companyName}`;
  const description = `Explore curated collections, customize your coverage & add-ons, and save a branded PDF quote from ${companyName}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: companyName,
      type: 'website',
      ...(logoUrl ? { images: [{ url: logoUrl, alt: companyName }] } : {}),
    },
    twitter: {
      card: logoUrl ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(logoUrl ? { images: [logoUrl] } : {}),
    },
  };
}

export default async function StudioPublicPackagesPage({
  params,
}: {
  params: Promise<{ studioSlug: string }>;
}) {
  const { studioSlug } = await params;
  return <CollectionsPackagesClient studioSlug={studioSlug} />;
}
