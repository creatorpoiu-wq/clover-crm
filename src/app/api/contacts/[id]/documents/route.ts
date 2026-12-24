import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/utils/supabase/server';

const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

// ~15 MB base64-encoded (~11 MB binary)
const MAX_BASE64_LENGTH = 15 * 1024 * 1024;

const createDocumentSchema = z.object({
  title: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(60),
  fileType: z.string().trim().min(1).max(100),
  fileData: z.string().min(1).max(MAX_BASE64_LENGTH),
});

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const contactId = Number(id);
  if (!Number.isInteger(contactId) || contactId <= 0) {
    return NextResponse.json({ success: false, error: 'Invalid contact ID.' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: userAuth } = await supabase.auth.getUser();
    if (!userAuth.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const userId = userAuth.user.id;

    const { data, error } = await supabase
      .from('Contact_Documents')
      .select('*')
      .eq('Contact_ID', contactId)
      .eq('user_id', userId)
      .order('Upload_Date', { ascending: false });

    if (error) {
      console.error('[Contact Documents GET] DB error:', error);
      return NextResponse.json(
        { success: false, error: 'Unable to load contact documents.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, documents: data || [] });
  } catch (err: unknown) {
    console.error('[Contact Documents GET] error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to load contact documents.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const contactId = Number(id);
  if (!Number.isInteger(contactId) || contactId <= 0) {
    return NextResponse.json({ success: false, error: 'Invalid contact ID.' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: userAuth } = await supabase.auth.getUser();
    if (!userAuth.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = createDocumentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Invalid document upload payload.' },
        { status: 400 }
      );
    }

    const { title, type, fileType, fileData } = parsed.data;
    const normalizedMime = fileType.toLowerCase().split(';')[0].trim();
    if (!ALLOWED_DOCUMENT_MIMES.has(normalizedMime)) {
      return NextResponse.json(
        { success: false, error: 'Unsupported file type. Please upload a PDF or image.' },
        { status: 400 }
      );
    }

    // Verify the contact belongs to the authenticated user
    const { data: contactRow } = await supabase
      .from('Contacts')
      .select('Contact_ID')
      .eq('Contact_ID', contactId)
      .eq('user_id', userAuth.user.id)
      .maybeSingle();

    if (!contactRow) {
      return NextResponse.json({ success: false, error: 'Contact not found.' }, { status: 404 });
    }

    const { data, error } = await supabase
      .from('Contact_Documents')
      .insert({
        user_id: userAuth.user.id,
        Contact_ID: contactId,
        Title: title,
        Type: type,
        File_Type: normalizedMime,
        File_Data: fileData,
      })
      .select()
      .single();

    if (error) {
      console.error('[Contact Documents POST] DB error:', error);
      return NextResponse.json(
        { success: false, error: 'Unable to save document. Please try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, document: data });
  } catch (err: unknown) {
    console.error('[Contact Documents POST] error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to upload document.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const contactId = Number(id);
  if (!Number.isInteger(contactId) || contactId <= 0) {
    return NextResponse.json({ success: false, error: 'Invalid contact ID.' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const { data: userAuth } = await supabase.auth.getUser();
    if (!userAuth.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const userId = userAuth.user.id;

    const url = new URL(req.url);
    const docId = Number(url.searchParams.get('docId'));
    if (!Number.isInteger(docId) || docId <= 0) {
      return NextResponse.json({ success: false, error: 'Valid Document ID required.' }, { status: 400 });
    }

    const { error } = await supabase
      .from('Contact_Documents')
      .delete()
      .eq('Document_ID', docId)
      .eq('Contact_ID', contactId)
      .eq('user_id', userId);

    if (error) {
      console.error('[Contact Documents DELETE] DB error:', error);
      return NextResponse.json(
        { success: false, error: 'Unable to delete document.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    console.error('[Contact Documents DELETE] error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to delete document.' },
      { status: 500 }
    );
  }
}
