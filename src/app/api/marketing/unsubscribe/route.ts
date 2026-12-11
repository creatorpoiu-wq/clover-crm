export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createServiceClient(url, key);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const email = (searchParams.get('email') || '').trim().toLowerCase();
  const userId = (searchParams.get('u') || '').trim();

  if (!email || !email.includes('@')) {
    return new NextResponse(
      `<!doctype html><html><body style="font-family:sans-serif;max-width:480px;margin:80px auto;text-align:center;color:#334155;">
        <h2>Invalid Unsubscribe Link</h2>
        <p>We could not identify your email address from this link.</p>
      </body></html>`,
      { status: 400, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }

  let studioName = 'our studio';
  try {
    const supabase = getServiceClient();
    if (userId) {
      const { data: cfg } = await supabase
        .from('AppConfig')
        .select('Company_Name')
        .eq('user_id', userId)
        .single();
      if (cfg?.Company_Name) studioName = cfg.Company_Name;

      // Update existing subscriber record or insert an unsubscribed opt-out record
      const { data: existing } = await supabase
        .from('Newsletter_Subscribers')
        .select('id')
        .eq('user_id', userId)
        .ilike('email', email)
        .limit(1);

      if (existing && existing.length > 0) {
        await supabase
          .from('Newsletter_Subscribers')
          .update({ status: 'unsubscribed' })
          .eq('id', existing[0].id);
      } else {
        await supabase.from('Newsletter_Subscribers').insert({
          user_id: userId,
          email,
          status: 'unsubscribed',
          source: 'Unsubscribe Link',
        });
      }
    }
  } catch (err) {
    console.error('Unsubscribe processing error:', err);
  }

  return new NextResponse(
    `<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Unsubscribed — ${escapeHtml(studioName)}</title>
      </head>
      <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#faf9f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:24px;">
        <div style="max-width:440px;width:100%;background:#ffffff;border:1px solid #e6e3dc;border-radius:16px;padding:36px 28px;text-align:center;box-shadow:0 6px 24px rgba(0,0,0,0.04);">
          <div style="width:44px;height:44px;border-radius:999px;background:#eef4f0;color:#2f533e;display:inline-flex;align-items:center;justify-content:center;font-size:20px;margin-bottom:14px;">&#10003;</div>
          <h1 style="margin:0 0 8px;font-size:20px;color:#1c1d22;">You&apos;ve been unsubscribed</h1>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#6b6e76;">
            <strong>${escapeHtml(email)}</strong> has been removed from future marketing campaigns from <strong>${escapeHtml(studioName)}</strong>.
          </p>
          <p style="margin:0;font-size:12px;color:#94a3b8;">
            Note: Important project, gallery, or booking emails for active shoots are not affected.
          </p>
        </div>
      </body>
    </html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}
