import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { checkRateLimit } from '@/lib/rate-limit';

const popupSubmitSchema = z.object({
  popupId: z.string().trim().min(1).max(128),
  name: z.string().trim().max(150).optional().nullable(),
  email: z.string().trim().email().max(254),
});

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const rl = await checkRateLimit(req, {
      key: 'popup-submit',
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
    const parsed = popupSubmitSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Valid popupId and email are required.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { popupId, name, email } = parsed.data;
    const supabase = getSupabaseAdmin();

    // 1. Fetch Popup Details to resolve owning user_id and internal name (never trust client userId)
    const { data: popup } = await supabase
      .from('Marketing_Popups')
      .select('user_id, internal_name, conversion_count')
      .eq('id', popupId)
      .single();

    if (!popup || !popup.user_id) {
      return NextResponse.json({ success: false, error: 'Popup not found' }, { status: 404, headers: CORS_HEADERS });
    }

    const userId = popup.user_id;
    const tagName = `Popup: ${popup.internal_name}`;

    // 2. Find or Create Contact
    const { data: existingContact } = await supabase
      .from('Contacts')
      .select('Contact_ID, Tags')
      .eq('user_id', userId)
      .eq('Email', email)
      .single();

    let contactId;
    
    if (existingContact) {
      contactId = existingContact.Contact_ID;
      
      // Update tags if needed
      let existingTags: string[] = [];
      if (Array.isArray(existingContact.Tags)) {
        existingTags = existingContact.Tags;
      } else if (typeof existingContact.Tags === 'string') {
        existingTags = existingContact.Tags.split(',').map(t => t.trim()).filter(t => t);
      }

      if (!existingTags.includes(tagName)) {
        existingTags.push(tagName);
        await supabase
          .from('Contacts')
          .update({ Tags: existingTags })
          .eq('Contact_ID', contactId);
      }
    } else {
      // Create new contact
      const { data: newContact, error: createError } = await supabase
        .from('Contacts')
        .insert({
          user_id: userId,
          Name: name || 'Unknown',
          Email: email,
          Tags: [tagName]
        })
        .select('Contact_ID')
        .single();

      if (createError || !newContact) {
        throw new Error('Failed to create contact');
      }
      contactId = newContact.Contact_ID;
    }

    // 3. Record in Newsletter_Subscribers if table exists (best effort)
    try {
      const normalizedEmail = String(email).trim().toLowerCase();
      const { data: existingSub } = await supabase
        .from('Newsletter_Subscribers')
        .select('id')
        .eq('user_id', userId)
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (!existingSub) {
        await supabase.from('Newsletter_Subscribers').insert({
          user_id: userId,
          email: normalizedEmail,
          name: name || null,
          source: tagName,
          status: 'Subscribed',
        });
      }
    } catch {
      // Ignore if Newsletter_Subscribers table/columns differ
    }

    // 4. Increment Conversion Count
    await supabase
      .from('Marketing_Popups')
      .update({ conversion_count: (popup.conversion_count || 0) + 1 })
      .eq('id', popupId);

    return NextResponse.json({ success: true }, { headers: CORS_HEADERS });

  } catch (err: any) {
    console.error("Popup submit error:", err);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500, headers: CORS_HEADERS });
  }
}
