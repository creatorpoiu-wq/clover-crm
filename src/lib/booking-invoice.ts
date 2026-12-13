function roundMoney(val: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

export interface BookingInvoiceLineItem {
  description: string;
  quantity: number;
  price: number;
}

export interface BookingInvoiceBuildInput {
  serviceName: string;
  lineItems?: BookingInvoiceLineItem[];
  totalAmount: number;
  depositAmount?: number | null;
  paymentChoice?: string | null;
  issueDate?: string;
  eventDate?: string | null;
  receiptUrl?: string | null;
}

export interface BookingInvoiceSpec {
  status: 'Paid' | 'Sent' | 'Deposit Paid';
  totalAmount: number;
  issueDate: string;
  dueDate: string;
  receiptUrl: string | null;
  items: BookingInvoiceLineItem[];
}

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(base.getTime())) return isoDate;
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().split('T')[0];
}

function safeIsoDateOrFallback(raw?: string | null, fallback?: string): string {
  if (!raw) return fallback || new Date().toISOString().split('T')[0];
  const m = String(raw).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) return d.toISOString().split('T')[0];
  return fallback || new Date().toISOString().split('T')[0];
}

/**
 * Computes the exact paid invoice(s) and optional remaining-balance invoice
 * for a completed proposal or booking submission based on Deposit vs Full choice.
 */
export function buildBookingInvoicesSpec(
  input: BookingInvoiceBuildInput
): BookingInvoiceSpec[] {
  const today = safeIsoDateOrFallback(input.issueDate);
  const serviceName = String(input.serviceName || 'Photography Services').trim();
  const choice: 'full' | 'deposit' =
    String(input.paymentChoice || '').toLowerCase() === 'full' ? 'full' : 'deposit';

  const numericTotal = roundMoney(Math.max(0, Number(input.totalAmount) || 0));
  const numericDeposit = roundMoney(Math.max(0, Number(input.depositAmount) || 0));

  const baseItems: BookingInvoiceLineItem[] =
    input.lineItems && input.lineItems.length > 0
      ? input.lineItems.map((it) => ({
          description: String(it.description || serviceName),
          quantity: Math.max(1, Number(it.quantity) || 1),
          price: roundMoney(Number(it.price) || 0),
        }))
      : [{ description: serviceName, quantity: 1, price: numericTotal }];

  if (choice === 'full' || (numericTotal > 0 && numericDeposit >= numericTotal) || numericTotal <= 0) {
    return [
      {
        status: 'Paid',
        totalAmount: numericTotal,
        issueDate: today,
        dueDate: today,
        receiptUrl: input.receiptUrl || null,
        items: baseItems,
      },
    ];
  }

  if (numericDeposit > 0 && numericDeposit < numericTotal) {
    const remainingBalance = roundMoney(numericTotal - numericDeposit);
    const balanceDueDate = safeIsoDateOrFallback(input.eventDate, addDaysIso(today, 30));
    return [
      {
        status: 'Paid',
        totalAmount: numericDeposit,
        issueDate: today,
        dueDate: today,
        receiptUrl: input.receiptUrl || null,
        items: [
          {
            description: `${serviceName} — Deposit / Retainer Paid`,
            quantity: 1,
            price: numericDeposit,
          },
        ],
      },
      {
        status: 'Sent',
        totalAmount: remainingBalance,
        issueDate: today,
        dueDate: balanceDueDate,
        receiptUrl: null,
        items: [
          ...baseItems,
          {
            description: 'Less: Deposit / Retainer Paid',
            quantity: 1,
            price: -numericDeposit,
          },
        ],
      },
    ];
  }

  return [
    {
      status: 'Deposit Paid',
      totalAmount: numericTotal,
      issueDate: today,
      dueDate: today,
      receiptUrl: input.receiptUrl || null,
      items: baseItems,
    },
  ];
}

export async function createPaidBookingInvoices(
  params: BookingInvoiceBuildInput & {
    supabase: any;
    userId: string;
    inquiryId: number;
  }
): Promise<number[]> {
  const specs = buildBookingInvoicesSpec(params);
  const createdIds: number[] = [];

  for (const spec of specs) {
    const insertPayload: Record<string, any> = {
      user_id: params.userId,
      Inquiry_ID: params.inquiryId,
      Issue_Date: spec.issueDate,
      Due_Date: spec.dueDate,
      Total_Amount: spec.totalAmount,
      Status: spec.status,
    };
    if (spec.receiptUrl) {
      insertPayload.Receipt_Url = spec.receiptUrl;
    }

    const { data: newInv, error: invErr } = await params.supabase
      .from('Invoices')
      .insert(insertPayload)
      .select('Invoice_ID')
      .single();

    if (invErr) {
      console.error('createPaidBookingInvoices insert error:', invErr);
      continue;
    }

    if (newInv?.Invoice_ID) {
      createdIds.push(newInv.Invoice_ID);
      if (spec.items.length > 0) {
        const rows = spec.items.map((it) => ({
          user_id: params.userId,
          Invoice_ID: newInv.Invoice_ID,
          Description: it.description,
          Quantity: it.quantity,
          Price: it.price,
        }));
        const { error: itemErr } = await params.supabase.from('Invoice_Items').insert(rows);
        if (itemErr) {
          console.error('createPaidBookingInvoices items insert error:', itemErr);
        }
      }
    }
  }

  return createdIds;
}
