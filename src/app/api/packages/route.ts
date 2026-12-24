export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { mergeAppConfigEmailMeta, parseEmailSettingsJson } from '@/lib/app-config-meta';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');

    if (type === 'sessions') {
      const { data: sessions, error } = await supabase
        .from('Sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('Created_At', { ascending: false });
      if (error) throw error;
      return NextResponse.json({ success: true, sessions: sessions || [] });
    }

    if (type === 'packages') {
      const [{ data: packages, error }, { data: cfg }] = await Promise.all([
        supabase
          .from('Packages')
          .select('*, Sessions(*)')
          .eq('user_id', user.id)
          .order('Created_At', { ascending: false }),
        supabase
          .from('AppConfig')
          .select('Email_Settings, Business_Slug')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle(),
      ]);
      if (error) throw error;
      const emailMeta = parseEmailSettingsJson(cfg?.Email_Settings);
      const pkgMeta =
        emailMeta._package_meta && typeof emailMeta._package_meta === 'object'
          ? emailMeta._package_meta
          : {};
      const enriched = (packages || []).map((p: Record<string, unknown>) => {
        const metaEntry = pkgMeta[String(p.Package_ID)] || {};
        return {
          ...p,
          heroImageUrl: typeof metaEntry.heroImageUrl === 'string' ? metaEntry.heroImageUrl : '',
        };
      });
      return NextResponse.json({
        success: true,
        packages: enriched,
        businessSlug: cfg?.Business_Slug || '',
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid type' }, { status: 400 });
  } catch (error: unknown) {
    console.error('Packages API GET error:', error);
    return NextResponse.json({ success: false, error: 'Unable to load packages.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { type } = body;

    if (type === 'session') {
      const { serviceType, sessionType } = body;
      if (!serviceType || !sessionType) {
        return NextResponse.json({ success: false, error: 'Missing fields' }, { status: 400 });
      }

      const { data, error } = await supabase
        .from('Sessions')
        .insert({
          user_id: user.id,
          Service_Type: serviceType,
          Session_Type: sessionType,
        })
        .select()
        .single();

      if (error) throw error;
      return NextResponse.json({ success: true, id: data.Session_ID });
    }

    if (type === 'package') {
      const { sessionId, name, duration, items, description, price, heroImageUrl } = body;
      if (!sessionId || !name) {
        return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
      }

      const itemsJson = typeof items === 'string' ? items : JSON.stringify(items || []);

      const { data, error } = await supabase
        .from('Packages')
        .insert({
          user_id: user.id,
          Session_ID: sessionId,
          Name: name,
          Duration: duration || '',
          Items: itemsJson,
          Description: description || '',
          Price: parseFloat(price) || 0,
        })
        .select()
        .single();

      if (error) throw error;

      if (typeof heroImageUrl === 'string') {
        await mergeAppConfigEmailMeta(supabase, user.id, (curr) => {
          const prevMeta =
            curr._package_meta && typeof curr._package_meta === 'object'
              ? { ...curr._package_meta }
              : {};
          prevMeta[String(data.Package_ID)] = {
            ...(prevMeta[String(data.Package_ID)] || {}),
            heroImageUrl: heroImageUrl.trim(),
          };
          return { ...curr, _package_meta: prevMeta };
        });
      }

      return NextResponse.json({ success: true, id: data.Package_ID });
    }

    return NextResponse.json({ success: false, error: 'Invalid type' }, { status: 400 });
  } catch (error: unknown) {
    console.error('Packages API POST error:', error);
    return NextResponse.json({ success: false, error: 'Unable to create package.' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { type } = body;

    if (type === 'session') {
      const { id, serviceType, sessionType } = body;
      const { error } = await supabase
        .from('Sessions')
        .update({
          Service_Type: serviceType,
          Session_Type: sessionType,
        })
        .eq('Session_ID', id)
        .eq('user_id', user.id);

      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (type === 'package') {
      const { id, sessionId, name, duration, items, description, price, heroImageUrl } = body;
      const itemsJson = typeof items === 'string' ? items : JSON.stringify(items || []);

      const { error } = await supabase
        .from('Packages')
        .update({
          Session_ID: sessionId,
          Name: name,
          Duration: duration || '',
          Items: itemsJson,
          Description: description || '',
          Price: parseFloat(price) || 0,
        })
        .eq('Package_ID', id)
        .eq('user_id', user.id);

      if (error) throw error;

      if (typeof heroImageUrl === 'string') {
        await mergeAppConfigEmailMeta(supabase, user.id, (curr) => {
          const prevMeta =
            curr._package_meta && typeof curr._package_meta === 'object'
              ? { ...curr._package_meta }
              : {};
          prevMeta[String(id)] = {
            ...(prevMeta[String(id)] || {}),
            heroImageUrl: heroImageUrl.trim(),
          };
          return { ...curr, _package_meta: prevMeta };
        });
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Invalid type' }, { status: 400 });
  } catch (error: unknown) {
    console.error('Packages API PUT error:', error);
    return NextResponse.json({ success: false, error: 'Unable to update package.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const id = searchParams.get('id');

    if (!id) return NextResponse.json({ success: false, error: 'Missing ID' }, { status: 400 });

    if (type === 'session') {
      const { error } = await supabase
        .from('Sessions')
        .delete()
        .eq('Session_ID', id)
        .eq('user_id', user.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (type === 'package') {
      const { error } = await supabase
        .from('Packages')
        .delete()
        .eq('Package_ID', id)
        .eq('user_id', user.id);
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, error: 'Invalid type' }, { status: 400 });
  } catch (error: any) {
    console.error('Packages API DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
