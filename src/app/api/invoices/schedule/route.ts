export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export interface ScheduleMilestoneInput {
  label: string;
  percent: number;
  amount: number;
  dueDate: string;
  sendReminder?: boolean;
  reminderDaysBefore?: number;
}

function subtractDaysIso(dateStr: string, days: number): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return new Date().toISOString().split('T')[0];
  }
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  d.setUTCDate(d.getUTCDate() - days);
  const todayStr = new Date().toISOString().split('T')[0];
  const candidate = d.toISOString().split('T')[0];
  return candidate < todayStr ? todayStr : candidate;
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
    const inquiryId = Number(body.inquiryId);
    const totalAmount = Number(body.totalAmount);
    const milestones: ScheduleMilestoneInput[] = Array.isArray(body.milestones)
      ? body.milestones
      : [];

    if (!inquiryId || !Number.isFinite(totalAmount) || totalAmount <= 0 || milestones.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Please select a project, positive total amount, and at least one payment milestone.' },
        { status: 400 }
      );
    }

    // Verify inquiry ownership
    const { data: inquiry, error: inqError } = await supabase
      .from('Inquiries')
      .select('Inquiry_ID, Service_Type, Event_Date, Questionnaire_Data')
      .eq('Inquiry_ID', inquiryId)
      .eq('user_id', user.id)
      .single();

    if (inqError || !inquiry) {
      return NextResponse.json({ success: false, error: 'Project not found' }, { status: 404 });
    }

    const today = new Date().toISOString().split('T')[0];
    const createdInvoices: Array<{
      invoiceId: number;
      label: string;
      percent: number;
      amount: number;
      dueDate: string;
      reminderId?: number | null;
    }> = [];

    for (const m of milestones) {
      const amount = Math.round(Number(m.amount) * 100) / 100;
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const dueDate = (m.dueDate || today).split('T')[0];
      const label = (m.label || 'Payment Installment').trim();
      const percent = Math.round(Number(m.percent || 0) * 10) / 10;

      const { data: inv, error: invError } = await supabase
        .from('Invoices')
        .insert({
          user_id: user.id,
          Inquiry_ID: inquiryId,
          Issue_Date: today,
          Due_Date: dueDate,
          Status: 'Sent',
          Total_Amount: amount,
        })
        .select('Invoice_ID')
        .single();

      if (invError || !inv) {
        throw invError || new Error('Failed to create milestone invoice');
      }

      await supabase.from('Invoice_Items').insert({
        user_id: user.id,
        Invoice_ID: inv.Invoice_ID,
        Description: `${label}${percent > 0 ? ` (${percent}%)` : ''} — ${inquiry.Service_Type || 'Photography Package'}`,
        Quantity: 1,
        Price: amount,
      });

      let reminderId: number | null = null;
      if (m.sendReminder !== false) {
        const daysBefore = typeof m.reminderDaysBefore === 'number' ? m.reminderDaysBefore : 5;
        const reminderDate = subtractDaysIso(dueDate, Math.max(0, daysBefore));
        const { data: rem } = await supabase
          .from('Reminders')
          .insert({
            user_id: user.id,
            Inquiry_ID: inquiryId,
            Reminder_Type: 'Payment Due',
            Due_Date: reminderDate,
            Channel: 'Email',
            Is_Completed: 0,
            Notes: `Automated payment reminder: ${label} ($${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) due on ${dueDate} (Invoice #${inv.Invoice_ID}).`,
          })
          .select('Reminder_ID')
          .single();
        reminderId = rem?.Reminder_ID ?? null;
      }

      createdInvoices.push({
        invoiceId: inv.Invoice_ID,
        label,
        percent,
        amount,
        dueDate,
        reminderId,
      });
    }

    // Store schedule summary in Questionnaire_Data._payment_schedule while preserving existing keys
    const existingQ =
      inquiry.Questionnaire_Data && typeof inquiry.Questionnaire_Data === 'object'
        ? inquiry.Questionnaire_Data
        : {};

    await supabase
      .from('Inquiries')
      .update({
        Estimated_Value: totalAmount,
        Questionnaire_Data: {
          ...existingQ,
          _payment_schedule: {
            createdAt: new Date().toISOString(),
            totalAmount,
            milestones: createdInvoices,
          },
        },
      })
      .eq('Inquiry_ID', inquiryId)
      .eq('user_id', user.id);

    return NextResponse.json({
      success: true,
      createdCount: createdInvoices.length,
      milestones: createdInvoices,
    });
  } catch (error: any) {
    console.error('Payment Schedule POST error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create payment schedule' },
      { status: 500 }
    );
  }
}
