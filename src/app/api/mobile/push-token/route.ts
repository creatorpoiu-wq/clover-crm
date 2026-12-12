export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

interface StoredPushToken {
  token: string;
  platform: 'ios' | 'android' | 'unknown';
  deviceName?: string;
  updatedAt: string;
}

function parseJsonSafe(raw?: string | null): Record<string, any> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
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
    const token = String(body?.expoPushToken || '').trim();
    const platform =
      body?.platform === 'ios' || body?.platform === 'android' ? body.platform : 'unknown';
    const deviceName = body?.deviceName ? String(body.deviceName).slice(0, 80) : undefined;

    if (!token || token.length > 255) {
      return NextResponse.json(
        { success: false, error: 'Valid expoPushToken is required.' },
        { status: 400 }
      );
    }

    const { data: existing } = await supabase
      .from('AppConfig')
      .select('Config_ID, Email_Settings')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    const settingsObj = parseJsonSafe(existing?.Email_Settings);
    const currentTokens: StoredPushToken[] = Array.isArray(settingsObj._mobile_push_tokens)
      ? settingsObj._mobile_push_tokens
      : [];

    const filtered = currentTokens.filter((entry) => entry?.token !== token).slice(0, 9);
    filtered.unshift({
      token,
      platform,
      deviceName,
      updatedAt: new Date().toISOString(),
    });

    settingsObj._mobile_push_tokens = filtered;

    if (existing?.Config_ID) {
      const { error } = await supabase
        .from('AppConfig')
        .update({ Email_Settings: JSON.stringify(settingsObj) })
        .eq('Config_ID', existing.Config_ID)
        .eq('user_id', user.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('AppConfig').insert({
        user_id: user.id,
        Email_Settings: JSON.stringify(settingsObj),
      });
      if (error) throw error;
    }

    return NextResponse.json({ success: true, registeredCount: filtered.length });
  } catch (error: any) {
    console.error('Mobile Push Token POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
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

    const body = await req.json().catch(() => ({}));
    const token = String(body?.expoPushToken || '').trim();

    const { data: existing } = await supabase
      .from('AppConfig')
      .select('Config_ID, Email_Settings')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    if (!existing?.Config_ID) {
      return NextResponse.json({ success: true });
    }

    const settingsObj = parseJsonSafe(existing.Email_Settings);
    const currentTokens: StoredPushToken[] = Array.isArray(settingsObj._mobile_push_tokens)
      ? settingsObj._mobile_push_tokens
      : [];

    settingsObj._mobile_push_tokens = token
      ? currentTokens.filter((entry) => entry?.token !== token)
      : [];

    const { error } = await supabase
      .from('AppConfig')
      .update({ Email_Settings: JSON.stringify(settingsObj) })
      .eq('Config_ID', existing.Config_ID)
      .eq('user_id', user.id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Mobile Push Token DELETE error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
