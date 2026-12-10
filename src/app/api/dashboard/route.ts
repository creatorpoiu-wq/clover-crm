export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

function parseEventDate(rawDate: string): Date | null {
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]) - 1;
    const day = Number(dateOnlyMatch[3]);
    const parsed = new Date(year, month, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const parsed = new Date(rawDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function GET() {
  try {
    const supabase = await createClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { data: allInquiries, error: allInqError } = await supabase
      .from('Inquiries')
      .select('Pipeline_Stage, Event_Date, Estimated_Value')
      .eq('user_id', user.id);

    if (allInqError) throw allInqError;

    const inquiries = allInquiries || [];
    const activeInquiries = inquiries.filter(
      (inq) => inq.Pipeline_Stage !== 'Lost/Archived'
    );

    const stageCountsMap: Record<string, number> = {};
    inquiries.forEach((inq) => {
      const stage = inq.Pipeline_Stage || 'Unknown';
      stageCountsMap[stage] = (stageCountsMap[stage] || 0) + 1;
    });

    const stageCounts = Object.keys(stageCountsMap).map((stage) => ({
      stage,
      count: stageCountsMap[stage],
    }));

    const { count: activeRemindersCount, error: remError } = await supabase
      .from('Reminders')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('Is_Completed', 0);

    if (remError) throw remError;

    const activeCount = activeInquiries.length;
    const totalValue = activeInquiries.reduce(
      (sum: number, item: any) => sum + (Number(item.Estimated_Value) || 0),
      0
    );

    const now = new Date();
    let minDate = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    let maxDate = new Date(now.getFullYear(), now.getMonth(), 1);

    activeInquiries.forEach((inq) => {
      if (inq.Event_Date) {
        const d = parseEventDate(inq.Event_Date);
        if (d) {
          const dMonth = new Date(d.getFullYear(), d.getMonth(), 1);
          if (dMonth < minDate) minDate = dMonth;
          if (dMonth > maxDate) maxDate = dMonth;
        }
      }
    });

    const monthlyData: any[] = [];
    const curr = new Date(minDate);
    while (curr <= maxDate) {
      monthlyData.push({
        month: curr.toLocaleString('default', { month: 'short' }),
        year: curr.getFullYear(),
        revenue: 0,
        leads: 0,
        monthIndex: curr.getMonth(),
      });
      curr.setMonth(curr.getMonth() + 1);
    }

    activeInquiries.forEach((inq) => {
      if (inq.Event_Date) {
        const ed = parseEventDate(inq.Event_Date);
        if (ed) {
          const match = monthlyData.find(
            (m) => m.monthIndex === ed.getMonth() && m.year === ed.getFullYear()
          );
          if (match) {
            match.revenue += Number(inq.Estimated_Value) || 0;
            match.leads += 1;
          }
        }
      }
    });

    const hasRevenue = monthlyData.some((m) => m.revenue > 0);

    return NextResponse.json({
      success: true,
      activeCount,
      totalValue,
      activeRemindersCount: activeRemindersCount || 0,
      stageCounts,
      monthlyData: hasRevenue ? monthlyData : [],
    });
  } catch (error: any) {
    console.error('Dashboard API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
