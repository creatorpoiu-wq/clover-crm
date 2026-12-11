export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

type PeriodKey = 'all' | 'this_month' | 'this_quarter' | 'this_year';

function getPeriodStart(period: PeriodKey): Date | null {
  const now = new Date();
  if (period === 'this_month') {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  if (period === 'this_quarter') {
    const qMonth = Math.floor(now.getMonth() / 3) * 3;
    return new Date(now.getFullYear(), qMonth, 1);
  }
  if (period === 'this_year') {
    return new Date(now.getFullYear(), 0, 1);
  }
  return null;
}

function parseDateSafe(val?: string | null): Date | null {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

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
    const rawPeriod = (searchParams.get('period') || 'all') as PeriodKey;
    const period: PeriodKey = ['all', 'this_month', 'this_quarter', 'this_year'].includes(rawPeriod)
      ? rawPeriod
      : 'all';
    const periodStart = getPeriodStart(period);

    const [
      { data: allInquiries, error: inqError },
      { data: allInvoices },
      { data: allExpenses },
      { data: packages },
      { data: invoiceItems },
    ] = await Promise.all([
      supabase
        .from('Inquiries')
        .select(`
          Inquiry_ID,
          Pipeline_Stage,
          Estimated_Value,
          Service_Type,
          Event_Date,
          Created_At,
          Contacts!inner ( Name, Email, Phone, Lead_Source )
        `)
        .eq('user_id', user.id)
        .order('Inquiry_ID', { ascending: false }),
      supabase
        .from('Invoices')
        .select('Invoice_ID, Inquiry_ID, Issue_Date, Due_Date, Status, Total_Amount')
        .eq('user_id', user.id),
      supabase
        .from('Expenses')
        .select('Expense_ID, Category, Amount, Expense_Date, Description')
        .eq('user_id', user.id),
      supabase.from('Packages').select('*').eq('user_id', user.id),
      supabase.from('Invoice_Items').select('Description').eq('user_id', user.id),
    ]);

    if (inqError) throw inqError;

    const inRange = (dateStr?: string | null) => {
      if (!periodStart) return true;
      const d = parseDateSafe(dateStr);
      if (!d) return false;
      return d >= periodStart;
    };

    const filteredInquiries = (allInquiries || []).filter((inq: any) =>
      inRange(inq.Created_At || inq.Event_Date)
    );
    const filteredInvoices = (allInvoices || []).filter((inv: any) =>
      inRange(inv.Issue_Date || inv.Due_Date)
    );
    const filteredExpenses = (allExpenses || []).filter((exp: any) =>
      inRange(exp.Expense_Date)
    );

    const isBookedStage = (stage?: string) => {
      const s = (stage || '').toLowerCase();
      return s.includes('booked') || s.includes('signed') || s.includes('active') || s.includes('completed');
    };

    // 1. Pipeline Value by Stage
    const stageMap: Record<string, { value: number; count: number }> = {};
    filteredInquiries.forEach((inq: any) => {
      const stage = inq.Pipeline_Stage || 'New Inquiry';
      if (!stageMap[stage]) stageMap[stage] = { value: 0, count: 0 };
      stageMap[stage].value += Number(inq.Estimated_Value || 0);
      stageMap[stage].count += 1;
    });
    const valueByStage = Object.entries(stageMap)
      .map(([label, { value, count }]) => ({ label, value, count }))
      .sort((a, b) => b.value - a.value);

    // 2. Source Breakdown & Lead Source ROI
    const sourceRoiMap: Record<
      string,
      { inquiries: number; booked: number; bookedRevenue: number }
    > = {};
    filteredInquiries.forEach((inq: any) => {
      const src = (inq.Contacts?.Lead_Source || 'Direct / Unknown').trim() || 'Direct / Unknown';
      if (!sourceRoiMap[src]) {
        sourceRoiMap[src] = { inquiries: 0, booked: 0, bookedRevenue: 0 };
      }
      sourceRoiMap[src].inquiries += 1;
      if (isBookedStage(inq.Pipeline_Stage)) {
        sourceRoiMap[src].booked += 1;
        sourceRoiMap[src].bookedRevenue += Number(inq.Estimated_Value || 0);
      }
    });
    const leadSourceRoi = Object.entries(sourceRoiMap)
      .map(([source, stats]) => ({
        source,
        inquiries: stats.inquiries,
        booked: stats.booked,
        conversionPct:
          stats.inquiries > 0 ? Math.round((stats.booked / stats.inquiries) * 100) : 0,
        bookedRevenue: Math.round(stats.bookedRevenue * 100) / 100,
      }))
      .sort((a, b) => b.bookedRevenue - a.bookedRevenue || b.inquiries - a.inquiries);

    const sourceBreakdown = leadSourceRoi.map((s) => ({
      label: s.source,
      count: s.inquiries,
    }));

    // 3. Service Breakdown
    const serviceMap: Record<string, { count: number; value: number }> = {};
    filteredInquiries.forEach((inq: any) => {
      const svc = inq.Service_Type || 'General Photography';
      if (!serviceMap[svc]) serviceMap[svc] = { count: 0, value: 0 };
      serviceMap[svc].count += 1;
      serviceMap[svc].value += Number(inq.Estimated_Value || 0);
    });
    const serviceBreakdown = Object.entries(serviceMap)
      .map(([label, { count, value }]) => ({ label, count, value }))
      .sort((a, b) => b.count - a.count);

    // 4. Financial P&L (Collected Revenue vs. Expenses)
    const collectedRevenue = filteredInvoices
      .filter((i: any) => ['Paid', 'Deposit Paid'].includes(i.Status))
      .reduce((sum: number, i: any) => sum + Number(i.Total_Amount || 0), 0);
    const pendingRevenue = filteredInvoices
      .filter((i: any) => !['Paid', 'Deposit Paid', 'Cancelled', 'Draft'].includes(i.Status))
      .reduce((sum: number, i: any) => sum + Number(i.Total_Amount || 0), 0);
    const totalExpenses = filteredExpenses.reduce(
      (sum: number, e: any) => sum + Number(e.Amount || 0),
      0
    );
    const netProfit = collectedRevenue - totalExpenses;
    const profitMarginPct =
      collectedRevenue > 0 ? Math.round((netProfit / collectedRevenue) * 100) : 0;

    // 5. Monthly Revenue vs Expenses Trend (last 6 months)
    const now = new Date();
    const monthlyKeys: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthlyKeys.push(monthKey(d));
    }
    const monthlyMap: Record<string, { revenue: number; expenses: number }> = {};
    monthlyKeys.forEach((k) => {
      monthlyMap[k] = { revenue: 0, expenses: 0 };
    });

    (allInvoices || []).forEach((inv: any) => {
      if (!['Paid', 'Deposit Paid'].includes(inv.Status)) return;
      const d = parseDateSafe(inv.Issue_Date || inv.Due_Date);
      if (!d) return;
      const k = monthKey(d);
      if (monthlyMap[k]) monthlyMap[k].revenue += Number(inv.Total_Amount || 0);
    });
    (allExpenses || []).forEach((exp: any) => {
      const d = parseDateSafe(exp.Expense_Date);
      if (!d) return;
      const k = monthKey(d);
      if (monthlyMap[k]) monthlyMap[k].expenses += Number(exp.Amount || 0);
    });

    const monthlyTrend = monthlyKeys.map((k) => ({
      month: monthLabel(k),
      revenue: Math.round(monthlyMap[k].revenue * 100) / 100,
      expenses: Math.round(monthlyMap[k].expenses * 100) / 100,
    }));

    // 6. Overall stats + Booking Lead Time + Average Deal Size
    const total = filteredInquiries.length;
    const bookedInquiries = filteredInquiries.filter((i: any) => isBookedStage(i.Pipeline_Stage));
    const booked = bookedInquiries.length;
    const lost = filteredInquiries.filter((i: any) =>
      String(i.Pipeline_Stage || '').toLowerCase().includes('lost')
    ).length;
    const totalValue = filteredInquiries.reduce(
      (sum: number, i: any) => sum + Number(i.Estimated_Value || 0),
      0
    );
    const bookedValues = bookedInquiries
      .map((i: any) => Number(i.Estimated_Value || 0))
      .filter((v: number) => v > 0);
    const avgDealSize =
      bookedValues.length > 0
        ? Math.round(bookedValues.reduce((a: number, b: number) => a + b, 0) / bookedValues.length)
        : 0;

    const leadDaysSamples: number[] = [];
    filteredInquiries.forEach((inq: any) => {
      const ev = parseDateSafe(inq.Event_Date);
      const created = parseDateSafe(inq.Created_At);
      if (ev && created && ev > created) {
        const diffDays = Math.round((ev.getTime() - created.getTime()) / (1000 * 3600 * 24));
        if (diffDays >= 0 && diffDays <= 1000) leadDaysSamples.push(diffDays);
      }
    });
    const avgBookingLeadDays =
      leadDaysSamples.length > 0
        ? Math.round(leadDaysSamples.reduce((a, b) => a + b, 0) / leadDaysSamples.length)
        : null;

    const overallStats = {
      total,
      booked,
      lost,
      totalValue,
      collectedRevenue,
      pendingRevenue,
      totalExpenses,
      netProfit,
      profitMarginPct,
      avgDealSize,
      avgBookingLeadDays,
    };

    // 7. Package Popularity
    const packagePopularity = (packages || [])
      .map((pkg: any) => {
        const pkgName = pkg.Name || pkg.Title || 'Package';
        const count = (invoiceItems || []).filter(
          (item: any) => item.Description && item.Description.toLowerCase().includes(pkgName.toLowerCase())
        ).length;
        return { label: pkgName, count };
      })
      .sort((a: any, b: any) => b.count - a.count);

    // 8. Raw data for CSV export
    const rawData = filteredInquiries.map((inq: any) => ({
      Inquiry_ID: inq.Inquiry_ID,
      Contact_Name: inq.Contacts?.Name,
      Email: inq.Contacts?.Email,
      Phone: inq.Contacts?.Phone,
      Lead_Source: inq.Contacts?.Lead_Source,
      Service_Type: inq.Service_Type,
      Event_Date: inq.Event_Date,
      Pipeline_Stage: inq.Pipeline_Stage,
      Estimated_Value: inq.Estimated_Value,
    }));

    return NextResponse.json({
      success: true,
      period,
      valueByStage,
      sourceBreakdown,
      leadSourceRoi,
      serviceBreakdown,
      packagePopularity,
      monthlyTrend,
      overallStats,
      rawData,
    });
  } catch (error: any) {
    console.error('Reports API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
