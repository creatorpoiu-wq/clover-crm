import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';

// Use service role to bypass RLS since this is a public endpoint
function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createServiceClient(url, key);
}

function toSafeIsoDate(raw: unknown): string | null {
  if (!raw) return null;
  const str = String(raw).trim();
  if (!str) return null;
  // Already YYYY-MM-DD — avoid UTC shift
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split('T')[0];
}

export async function GET(req: NextRequest) {
  try {
    const supabase = getServiceClient();
    const { searchParams } = new URL(req.url);
    let userId = searchParams.get('userId');

    if (!userId) {
      const standardSupabase = await createClient();
      const { data: { user } } = await standardSupabase.auth.getUser();
      if (user) {
        userId = user.id;
      }
    }

    if (!userId) {
      return NextResponse.json({ success: false, error: 'Missing userId' }, { status: 400 });
    }

    // 1. Fetch Inquiries with an Event_Date
    const { data: inquiries, error: inquiriesError } = await supabase
      .from('Inquiries')
      .select('Event_Date')
      .eq('user_id', userId)
      .not('Event_Date', 'is', null)
      .neq('Event_Date', '');

    if (inquiriesError) throw inquiriesError;

    // 2. Fetch Meetings with a Start_Time
    const { data: meetings, error: meetingsError } = await supabase
      .from('Meetings')
      .select('Start_Time')
      .eq('user_id', userId)
      .not('Start_Time', 'is', null);

    if (meetingsError) throw meetingsError;

    const blockedDatesSet = new Set<string>();

    // Add Inquiry Dates (safely ignore non-date strings like "TBD")
    inquiries?.forEach(inquiry => {
      const dateStr = toSafeIsoDate(inquiry.Event_Date);
      if (dateStr) blockedDatesSet.add(dateStr);
    });

    // Add Meeting Dates
    meetings?.forEach(meeting => {
      const dateStr = toSafeIsoDate(meeting.Start_Time);
      if (dateStr) blockedDatesSet.add(dateStr);
    });

    // 3. Fetch explicit Blocked Dates
    const { data: rawBlocked, error: blockedError } = await supabase
      .from('Blocked_Dates')
      .select('Date')
      .eq('user_id', userId);

    if (blockedError && blockedError.code !== '42P01') {
      console.error('Error fetching Blocked_Dates:', blockedError);
    } else if (rawBlocked) {
      rawBlocked.forEach(block => {
        if (block.Date) blockedDatesSet.add(block.Date);
      });
    }

    const blockedDates = Array.from(blockedDatesSet);

    return NextResponse.json({ success: true, blockedDates });
  } catch (error: any) {
    console.error('Availability API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
