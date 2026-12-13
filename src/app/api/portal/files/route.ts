import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getGalleryR2Client } from '@/lib/gallery-download-helpers';
import { getPortalPinFromData } from '@/lib/portal-pin';

function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

function parseQuestionnaireObj(raw: any): Record<string, any> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const p = JSON.parse(raw);
      return p && typeof p === 'object' ? p : {};
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? { ...raw } : {};
}

async function authorizeInquiryAccess(
  inquiryId: string | number,
  pin: string | null
): Promise<{
  ok: boolean;
  isStudioOwner: boolean;
  inquiry?: any;
  qObj?: Record<string, any>;
}> {
  const service = getServiceClient();
  const { data: inquiry, error } = await service
    .from('Inquiries')
    .select('Inquiry_ID, Contact_ID, user_id, Service_Type, Questionnaire_Data, Contacts(Name)')
    .eq('Inquiry_ID', inquiryId)
    .maybeSingle();

  if (error || !inquiry) {
    return { ok: false, isStudioOwner: false };
  }

  // Check studio owner session first
  try {
    const serverClient = await createClient();
    const {
      data: { user },
    } = await serverClient.auth.getUser();
    if (user?.id && user.id === inquiry.user_id) {
      return {
        ok: true,
        isStudioOwner: true,
        inquiry,
        qObj: parseQuestionnaireObj(inquiry.Questionnaire_Data),
      };
    }
  } catch {
    // Public caller without session
  }

  const requiredPin = getPortalPinFromData(inquiry.Questionnaire_Data);
  if (!requiredPin || (pin && pin.trim() === requiredPin.trim())) {
    return {
      ok: true,
      isStudioOwner: false,
      inquiry,
      qObj: parseQuestionnaireObj(inquiry.Questionnaire_Data),
    };
  }

  return { ok: false, isStudioOwner: false };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const inquiryId = searchParams.get('inquiryId');
    const pin = searchParams.get('pin');
    if (!inquiryId) {
      return NextResponse.json({ success: false, error: 'Missing inquiryId' }, { status: 400 });
    }

    const auth = await authorizeInquiryAccess(inquiryId, pin);
    if (!auth.ok || !auth.qObj) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const files = Array.isArray(auth.qObj._client_files) ? auth.qObj._client_files : [];
    return NextResponse.json({ success: true, files });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const inquiryId = String(formData.get('inquiryId') || '').trim();
    const pin = formData.get('pin') ? String(formData.get('pin')).trim() : null;
    const category = String(formData.get('category') || 'Moodboard').trim().slice(0, 50);
    const uploadedBy = formData.get('uploadedBy') ? String(formData.get('uploadedBy')).trim() : '';

    if (!file || !inquiryId) {
      return NextResponse.json({ success: false, error: 'Missing file or inquiryId' }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: 'File exceeds 15MB limit.' }, { status: 400 });
    }

    const auth = await authorizeInquiryAccess(inquiryId, pin);
    if (!auth.ok || !auth.inquiry || !auth.qObj) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const r2 = getGalleryR2Client();
    const bucketName = process.env.R2_BUCKET_NAME;
    if (!r2 || !bucketName) {
      return NextResponse.json({ success: false, error: 'Cloud storage not configured.' }, { status: 500 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const safeName = (file.name || `upload-${Date.now()}`)
      .replace(/[/\\]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/__+/g, '_');
    const r2Key = `portal-files/${inquiryId}/${Date.now()}_${safeName}`;

    await r2.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: r2Key,
        Body: bytes,
        ContentType: file.type || 'application/octet-stream',
      })
    );

    const fileUrl = `/api/r2?key=${encodeURIComponent(r2Key)}`;
    const fileEntry = {
      id: `cf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name || safeName,
      category,
      url: fileUrl,
      size: file.size,
      mimeType: file.type || 'application/octet-stream',
      uploadedBy: uploadedBy || (auth.isStudioOwner ? 'Studio' : auth.inquiry.Contacts?.Name || 'Client'),
      uploadedAt: new Date().toISOString(),
    };

    const prevFiles = Array.isArray(auth.qObj._client_files) ? auth.qObj._client_files : [];
    const nextFiles = [...prevFiles, fileEntry];
    const nextQObj = {
      ...auth.qObj,
      _client_files: nextFiles,
    };

    const service = getServiceClient();
    const { error: updateErr } = await service
      .from('Inquiries')
      .update({ Questionnaire_Data: JSON.stringify(nextQObj) })
      .eq('Inquiry_ID', inquiryId);

    if (updateErr) throw updateErr;

    if (!auth.isStudioOwner) {
      try {
        await service.from('Notifications').insert({
          user_id: auth.inquiry.user_id,
          Title: `Client Uploaded ${category}`,
          Message: `${fileEntry.uploadedBy} uploaded "${fileEntry.name}".`,
          Link: auth.inquiry.Contact_ID
            ? `/dashboard/contacts/${auth.inquiry.Contact_ID}`
            : '/dashboard/pipeline',
          Is_Read: false,
        });
      } catch {
        // Non-blocking notification
      }
    }

    return NextResponse.json({ success: true, file: fileEntry, files: nextFiles });
  } catch (err: any) {
    console.error('Portal files POST error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const inquiryId = searchParams.get('inquiryId');
    const fileId = searchParams.get('fileId');
    const pin = searchParams.get('pin');

    if (!inquiryId || !fileId) {
      return NextResponse.json({ success: false, error: 'Missing parameters' }, { status: 400 });
    }

    const auth = await authorizeInquiryAccess(inquiryId, pin);
    if (!auth.ok || !auth.qObj) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const prevFiles = Array.isArray(auth.qObj._client_files) ? auth.qObj._client_files : [];
    const nextFiles = prevFiles.filter((f: any) => f?.id !== fileId);
    const nextQObj = {
      ...auth.qObj,
      _client_files: nextFiles,
    };

    const service = getServiceClient();
    const { error } = await service
      .from('Inquiries')
      .update({ Questionnaire_Data: JSON.stringify(nextQObj) })
      .eq('Inquiry_ID', inquiryId);

    if (error) throw error;
    return NextResponse.json({ success: true, files: nextFiles });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
