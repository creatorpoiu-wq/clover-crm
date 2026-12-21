import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';

const newsletterSchema = z.object({
  userId: z.string().trim().min(1).max(128),
  email: z.string().trim().email().max(254),
  firstName: z.string().trim().max(100).optional().nullable(),
  lastName: z.string().trim().max(100).optional().nullable(),
});

// CORS headers — allow any external website to POST to this endpoint
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// Handle preflight requests sent by browsers before a cross-origin POST
export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'newsletter-submit',
      limit: 15,
      windowSeconds: 900,
    });
    if (!rl.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please try again later.' },
        { status: 429, headers: CORS_HEADERS }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = newsletterSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Valid email and userId are required.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { userId, email, firstName, lastName } = parsed.data;
    const supabase = getSupabaseAdmin();

    // Upsert subscriber — safe if the email already exists for this user
    const { error } = await supabase
      .from('Newsletter_Subscribers')
      .upsert(
        {
          user_id: userId,
          email: email.toLowerCase().trim(),
          first_name: firstName || null,
          last_name: lastName || null,
          source: 'website',
          status: 'active',
        },
        { onConflict: 'user_id,email' }
      );

    if (error) throw error;
    return NextResponse.json({ success: true }, { headers: CORS_HEADERS });
  } catch (err: any) {
    console.error('Newsletter widget submit error:', err);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
