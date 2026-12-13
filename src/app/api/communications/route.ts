export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const inquiryId = searchParams.get('inquiryId');

    if (!inquiryId) {
      return NextResponse.json({ success: false, error: "Missing inquiryId" }, { status: 400 });
    }

    const [{ data: communications, error }, { data: cfg }] = await Promise.all([
      supabase
        .from('Communications')
        .select('*')
        .eq('Inquiry_ID', inquiryId)
        .eq('user_id', user.id)
        .order('Last_Contact_Date', { ascending: false }),
      supabase
        .from('AppConfig')
        .select('Email_Settings')
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    if (error) throw error;
    const opensMap = parseEmailSettingsJson(cfg?.Email_Settings)._comm_opens || {};
    const enriched = (communications || []).map((c: any) => {
      const openMeta = opensMap[String(c.Comm_ID)];
      return {
        ...c,
        openedAt: openMeta?.firstOpenedAt || null,
        lastOpenedAt: openMeta?.lastOpenedAt || null,
        openCount: Number(openMeta?.openCount || 0),
      };
    });

    return NextResponse.json({ success: true, communications: enriched });
  } catch (error: any) {
    console.error('Communications API GET Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { inquiryId, contactDate, contactBy, message } = await req.json();
    
    if (!inquiryId || !contactDate || !contactBy) {
      return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
    }

    const { data: userAuth } = await supabase.auth.getUser();
    if (!userAuth.user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const { data, error } = await supabase
      .from('Communications')
      .insert({
        user_id: userAuth.user.id,
        Inquiry_ID: inquiryId,
        Last_Contact_Date: contactDate,
        Last_Contact_By: contactBy,
        Message: message || "",
        Proposal_Link: ""
      })
      .select('Comm_ID')
      .single();

    if (error) throw error;
    return NextResponse.json({ success: true, commId: data?.Comm_ID || null });
  } catch (error: any) {
    console.error('Communications API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const id = new URL(req.url).searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'Missing id' }, { status: 400 });

    const { error } = await supabase
      .from('Communications')
      .delete()
      .eq('Comm_ID', id)
      .eq('user_id', user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Communications DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
