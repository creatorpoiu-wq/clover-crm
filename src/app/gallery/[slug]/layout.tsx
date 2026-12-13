import type { Metadata } from 'next';
import { createClient as createServiceClient } from '@supabase/supabase-js';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  let title = 'Client Gallery';
  try {
    const supabase = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { data } = await supabase
      .from('Galleries')
      .select('Title')
      .eq('Slug', slug)
      .maybeSingle();
    if (data?.Title) title = data.Title;
  } catch {
    // Default title
  }

  return {
    title: `${title} · Client Gallery`,
    manifest: `/api/gallery-manifest/${encodeURIComponent(slug)}`,
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title,
    },
    icons: {
      icon: `/api/gallery-manifest/${encodeURIComponent(slug)}/icon?size=192`,
      apple: `/api/gallery-manifest/${encodeURIComponent(slug)}/icon?size=512`,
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
