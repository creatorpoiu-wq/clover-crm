export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { generateWidgetTokenForUser } from '@/lib/widget-auth';

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', user.id)
      .single();

    let settingsObj: Record<string, any> = {};
    try {
      settingsObj = JSON.parse(cfg?.Email_Settings || '{}') || {};
    } catch {
      settingsObj = {};
    }

    const meta = settingsObj?._widget_token;
    return NextResponse.json({
      success: true,
      hasToken: Boolean(meta?.hash),
      hint: meta?.hint || null,
      createdAt: meta?.createdAt || null,
    });
  } catch (error: any) {
    console.error('Widget Token GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { token, secretHash, hint } = generateWidgetTokenForUser(user.id);
    const createdAt = new Date().toISOString();

    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', user.id)
      .single();

    let settingsObj: Record<string, any> = {};
    try {
      settingsObj = JSON.parse(cfg?.Email_Settings || '{}') || {};
    } catch {
      settingsObj = {};
    }

    settingsObj._widget_token = {
      hash: secretHash,
      hint,
      createdAt,
    };

    const { error } = await supabase
      .from('AppConfig')
      .update({ Email_Settings: JSON.stringify(settingsObj) })
      .eq('user_id', user.id);

    if (error) throw error;

    return NextResponse.json({
      success: true,
      token,
      hint,
      createdAt,
    });
  } catch (error: any) {
    console.error('Widget Token POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data: cfg } = await supabase
      .from('AppConfig')
      .select('Email_Settings')
      .eq('user_id', user.id)
      .single();

    let settingsObj: Record<string, any> = {};
    try {
      settingsObj = JSON.parse(cfg?.Email_Settings || '{}') || {};
    } catch {
      settingsObj = {};
    }

    delete settingsObj._widget_token;

    const { error } = await supabase
      .from('AppConfig')
      .update({ Email_Settings: JSON.stringify(settingsObj) })
      .eq('user_id', user.id);

    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Widget Token DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
