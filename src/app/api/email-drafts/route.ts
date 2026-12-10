export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const url = new URL(req.url);
    const inquiryId = url.searchParams.get('inquiryId');

    let query = supabase
      .from('Email_Drafts')
      .select('*, Inquiries!inner(Contact_ID, user_id, Contacts(Name, Email)), Agents(Name, Role)')
      .eq('Inquiries.user_id', user.id)
      .eq('Status', 'draft')
      .order('Created_At', { ascending: false });

    if (inquiryId) {
      query = query.eq('Inquiry_ID', inquiryId);
    }

    const { data: rawDrafts, error } = await query;

    if (error) throw error;

    const drafts = (rawDrafts || []).map((d: any) => ({
      ...d,
      Inquiries: d.Inquiries
        ? {
            Contact_ID: d.Inquiries.Contact_ID,
            Contact_Name: d.Inquiries.Contacts?.Name || '',
            Email: d.Inquiries.Contacts?.Email || '',
          }
        : null,
    }));

    return NextResponse.json({ success: true, drafts });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { Draft_ID, Subject, Body, Status } = body;

    // Verify ownership via parent inquiry
    const { data: existing } = await supabase
      .from('Email_Drafts')
      .select('Draft_ID, Inquiries!inner(user_id)')
      .eq('Draft_ID', Draft_ID)
      .eq('Inquiries.user_id', user.id)
      .single();

    if (!existing) return NextResponse.json({ success: false, error: 'Draft not found' }, { status: 404 });

    const updatePayload: any = {};
    if (Subject !== undefined) updatePayload.Subject = Subject;
    if (Body !== undefined) updatePayload.Body = Body;
    if (Status !== undefined) updatePayload.Status = Status;

    const { data, error } = await supabase
      .from('Email_Drafts')
      .update(updatePayload)
      .eq('Draft_ID', Draft_ID)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, draft: data });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    
    if (!id) return NextResponse.json({ success: false, error: 'ID required' }, { status: 400 });

    const { data: existing } = await supabase
      .from('Email_Drafts')
      .select('Draft_ID, Inquiries!inner(user_id)')
      .eq('Draft_ID', id)
      .eq('Inquiries.user_id', user.id)
      .single();

    if (!existing) return NextResponse.json({ success: false, error: 'Draft not found' }, { status: 404 });

    const { error } = await supabase
      .from('Email_Drafts')
      .delete()
      .eq('Draft_ID', id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
