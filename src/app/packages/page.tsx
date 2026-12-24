import type { Metadata } from 'next';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import CollectionsPackagesClient from '@/components/packages-public/CollectionsPackagesClient';

export async function generateMetadata(): Promise<Metadata> {
  let companyName = 'Photography Studio';
  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('AppConfig')
      .select('Company_Name')
      .order('Config_ID', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (data?.Company_Name) companyName = data.Company_Name;
  } catch {
    // default white-label title
  }

  const title = `Collections & Custom Packages | ${companyName}`;
  const description = `Explore curated collections, build your own custom package, and download an instant quote from ${companyName}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      siteName: companyName,
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  };
}

export default function PublicPackagesPage() {
  return <CollectionsPackagesClient />;
}
