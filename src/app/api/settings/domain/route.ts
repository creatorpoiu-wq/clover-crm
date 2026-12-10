import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';

const VERCEL_API_URL = 'https://api.vercel.com';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { domain } = await req.json();

    if (!domain || !domain.includes('.')) {
      return NextResponse.json({ error: 'Invalid domain name' }, { status: 400 });
    }

    const projectId = process.env.VERCEL_PROJECT_ID;
    const token = process.env.VERCEL_API_TOKEN;

    if (!projectId || !token) {
      return NextResponse.json({ error: 'Vercel API credentials missing in environment variables.' }, { status: 500 });
    }

    // Check if domain is taken globally
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    const adminClient = createAdminClient(supabaseUrl, supabaseKey);

    const { data: existingData } = await adminClient
      .from('AppConfig')
      .select('user_id')
      .eq('Custom_Domain', domain)
      .single();

    if (existingData && existingData.user_id !== user.id) {
      return NextResponse.json({ error: 'Not available or already taken' }, { status: 400 });
    }

    // 1. Add domain to Vercel
    const vercelRes = await fetch(`${VERCEL_API_URL}/v10/projects/${projectId}/domains`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: domain }),
    });

    const vercelData = await vercelRes.json();

    if (!vercelRes.ok && vercelData.error?.code !== 'forbidden' && vercelData.error?.code !== 'domain_already_in_use') {
      return NextResponse.json({ error: vercelData.error?.message || 'Failed to add domain to Vercel' }, { status: vercelRes.status });
    }

    // 2. Save to AppConfig
    const { error: dbError } = await supabase
      .from('AppConfig')
      .update({ Custom_Domain: domain })
      .eq('user_id', user.id);

    if (dbError) {
      return NextResponse.json({ error: 'Failed to save domain in database' }, { status: 500 });
    }

    return NextResponse.json({ success: true, domain: vercelData });
  } catch (error: any) {
    console.error('Domain Add Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const domain = searchParams.get('domain');

    if (!domain) {
      return NextResponse.json({ error: 'Domain is required' }, { status: 400 });
    }

    const { data: ownedConfig } = await supabase
      .from('AppConfig')
      .select('Custom_Domain')
      .eq('user_id', user.id)
      .single();

    if (!ownedConfig || ownedConfig.Custom_Domain !== domain) {
      return NextResponse.json({ error: 'Forbidden: domain does not belong to your account' }, { status: 403 });
    }

    const projectId = process.env.VERCEL_PROJECT_ID;
    const token = process.env.VERCEL_API_TOKEN;

    if (!projectId || !token) {
      return NextResponse.json({ error: 'Vercel configuration missing.' }, { status: 500 });
    }

    const vercelRes = await fetch(`${VERCEL_API_URL}/v9/projects/${projectId}/domains/${encodeURIComponent(domain)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const vercelData = await vercelRes.json();
    
    if (!vercelRes.ok) {
      return NextResponse.json({ error: vercelData.error?.message || 'Failed to fetch domain status' }, { status: vercelRes.status });
    }

    return NextResponse.json({ success: true, status: vercelData });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { domain } = await req.json();

    if (!domain) {
      return NextResponse.json({ error: 'Domain is required' }, { status: 400 });
    }

    const { data: ownedConfig } = await supabase
      .from('AppConfig')
      .select('Custom_Domain')
      .eq('user_id', user.id)
      .single();

    if (!ownedConfig || ownedConfig.Custom_Domain !== domain) {
      return NextResponse.json({ error: 'Forbidden: domain does not belong to your account' }, { status: 403 });
    }

    const projectId = process.env.VERCEL_PROJECT_ID;
    const token = process.env.VERCEL_API_TOKEN;

    if (projectId && token) {
      // Remove from Vercel
      await fetch(`${VERCEL_API_URL}/v9/projects/${projectId}/domains/${encodeURIComponent(domain)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    }

    // Remove from DB
    await supabase
      .from('AppConfig')
      .update({ Custom_Domain: null })
      .eq('user_id', user.id);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
