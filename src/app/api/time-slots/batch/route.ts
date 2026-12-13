import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { mergeAppConfigEmailMeta } from '@/lib/app-config-meta';

function parseMinutes(hhmm: string): number | null {
  const match = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function formatHHMM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      sessionId,
      dayOfWeek,
      date,
      startTime,
      endTime,
      slotMinutes = 20,
      bufferMinutes = 10,
      marathonTitle,
    } = body;

    if (!sessionId || !startTime || !endTime) {
      return NextResponse.json(
        { success: false, error: 'Missing sessionId, startTime, or endTime' },
        { status: 400 }
      );
    }

    const startMin = parseMinutes(startTime);
    const endMin = parseMinutes(endTime);
    const dur = Math.max(5, Number(slotMinutes) || 20);
    const buf = Math.max(0, Number(bufferMinutes) || 0);

    if (startMin === null || endMin === null || startMin + dur > endMin) {
      return NextResponse.json(
        { success: false, error: 'Invalid time range or slot duration.' },
        { status: 400 }
      );
    }

    let resolvedDay: number;
    if (dayOfWeek !== undefined && dayOfWeek !== null && dayOfWeek !== '') {
      resolvedDay = Number(dayOfWeek);
    } else if (date) {
      resolvedDay = new Date(`${String(date).slice(0, 10)}T12:00:00`).getDay();
    } else {
      return NextResponse.json(
        { success: false, error: 'Provide either a dayOfWeek or date.' },
        { status: 400 }
      );
    }

    const { data: sessionRow } = await supabase
      .from('Sessions')
      .select('Session_ID')
      .eq('Session_ID', sessionId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!sessionRow) {
      return NextResponse.json({ success: false, error: 'Session not found' }, { status: 404 });
    }

    const { data: existingSlots } = await supabase
      .from('Session_Time_Slots')
      .select('Start_Time, End_Time')
      .eq('Session_ID', sessionId)
      .eq('Day_Of_Week', resolvedDay)
      .eq('user_id', user.id);

    const existingSet = new Set(
      (existingSlots || []).map((s: any) => `${s.Start_Time}|${s.End_Time}`)
    );

    const rowsToInsert: {
      user_id: string;
      Session_ID: number;
      Day_Of_Week: number;
      Start_Time: string;
      End_Time: string;
    }[] = [];

    let cursor = startMin;
    while (cursor + dur <= endMin && rowsToInsert.length < 48) {
      const s = formatHHMM(cursor);
      const e = formatHHMM(cursor + dur);
      const key = `${s}|${e}`;
      if (!existingSet.has(key)) {
        existingSet.add(key);
        rowsToInsert.push({
          user_id: user.id,
          Session_ID: Number(sessionId),
          Day_Of_Week: resolvedDay,
          Start_Time: s,
          End_Time: e,
        });
      }
      cursor += dur + buf;
    }

    let inserted: any[] = [];
    if (rowsToInsert.length > 0) {
      const { data, error } = await supabase
        .from('Session_Time_Slots')
        .insert(rowsToInsert)
        .select('*');
      if (error) throw error;
      inserted = data || [];
    }

    if (date || marathonTitle) {
      await mergeAppConfigEmailMeta(supabase, user.id, (curr) => {
        const map =
          curr._mini_marathons && typeof curr._mini_marathons === 'object'
            ? { ...curr._mini_marathons }
            : {};
        map[String(sessionId)] = {
          title: String(marathonTitle || '').trim() || 'Mini-Session Marathon',
          date: date ? String(date).slice(0, 10) : null,
          dayOfWeek: resolvedDay,
          slotMinutes: dur,
          bufferMinutes: buf,
          updatedAt: new Date().toISOString(),
        };
        return { ...curr, _mini_marathons: map };
      });
    }

    return NextResponse.json({
      success: true,
      createdCount: inserted.length,
      slots: inserted,
    });
  } catch (err: any) {
    console.error('Batch time slots error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
