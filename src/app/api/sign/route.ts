import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';
import {
  areAllRequiredClientsSigned,
  computeContractSigningStatus,
  normalizeSignersMeta,
  type SignerRole,
} from '@/lib/contract-signing';
import {
  computeContractHashSha256,
  extractRequestAuditInfo,
} from '@/lib/contract-signing-server';

// The sign page is PUBLIC — clients access it without a login session.
// We use the service role key to bypass RLS for reading/writing the contract.
function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createServiceClient(url, key);
}

// GET /api/sign?token=xxx  — load contract for signing page
export async function GET(req: NextRequest) {
  try {
    const supabase = getServiceClient();
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');
    const requestedRole = searchParams.get('signer') as SignerRole | null;
    if (!token) return NextResponse.json({ success: false, error: 'Missing token' }, { status: 400 });

    const { data: contract, error } = await supabase
      .from('Contracts')
      .select(`
        Contract_ID,
        Contract_Text,
        Contract_Title,
        Status,
        Sent_Date,
        Signed_Date,
        Type,
        Sign_Token,
        Provider_Signature,
        Client_Signature,
        Signers,
        user_id,
        Inquiries!inner (
          Contact_ID,
          Service_Type,
          Contacts!inner ( Name, Email )
        )
      `)
      .eq('Sign_Token', token)
      .single();

    if (error || !contract) {
      return NextResponse.json({ success: false, error: 'Contract not found or link expired.' }, { status: 404 });
    }

    // Fetch the studio branding for the contract owner
    const { data: config } = await supabase
      .from('AppConfig')
      .select('Company_Name, Business_Logo, Business_Address')
      .eq('user_id', contract.user_id)
      .single();

    const companyName = config?.Company_Name || 'Clover';
    const contactName = (contract as any).Inquiries?.Contacts?.Name || null;
    const contactEmail = (contract as any).Inquiries?.Contacts?.Email || null;

    const signersMeta = normalizeSignersMeta(contract.Signers, {
      clientName: contactName,
      clientEmail: contactEmail,
      clientSignature: contract.Client_Signature,
      providerName: companyName,
      providerSignature: contract.Provider_Signature,
      signedDate: contract.Signed_Date,
      status: contract.Status,
    });

    if (!signersMeta.documentHashSha256 && contract.Contract_Text) {
      signersMeta.documentHashSha256 = computeContractHashSha256(contract.Contract_Text);
    }

    let suggestedRole: SignerRole = 'client_1';
    if (requestedRole === 'client_2' && signersMeta.requireDualClientSigners && signersMeta.client2) {
      suggestedRole = 'client_2';
    } else if (
      signersMeta.client1.status === 'signed' &&
      signersMeta.requireDualClientSigners &&
      signersMeta.client2 &&
      signersMeta.client2.status !== 'signed'
    ) {
      suggestedRole = 'client_2';
    }

    const mappedContract = {
      ...contract,
      Contact_Name: contactName,
      Contact_Email: contactEmail,
      Service_Type: (contract as any).Inquiries?.Service_Type,
      signersMeta,
    };

    if (contract.Status === 'Signed') {
      return NextResponse.json({
        success: true,
        alreadySigned: true,
        contract: mappedContract,
        signersMeta,
        suggestedRole,
        companyName,
        businessLogo: config?.Business_Logo || null,
        businessAddress: config?.Business_Address || null,
      });
    }

    return NextResponse.json({
      success: true,
      contract: mappedContract,
      signersMeta,
      suggestedRole,
      companyName,
      businessLogo: config?.Business_Logo || null,
      businessAddress: config?.Business_Address || null,
    });
  } catch (error: any) {
    console.error('Sign GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST /api/sign — submit client signature (Partner 1 or Partner 2)
export async function POST(req: NextRequest) {
  try {
    const supabase = getServiceClient();
    const {
      token,
      signatureDataUrl,
      contractHtml,
      signerRole,
      signerName,
      signerEmail,
      initials,
    } = await req.json();
    if (!token || !signatureDataUrl) {
      return NextResponse.json({ success: false, error: 'Missing token or signature.' }, { status: 400 });
    }

    const activeRole: 'client_1' | 'client_2' =
      signerRole === 'client_2' ? 'client_2' : 'client_1';

    const { data: contract, error: findError } = await supabase
      .from('Contracts')
      .select(`
        Contract_ID,
        Contract_Title,
        Contract_Text,
        Status,
        Signed_Date,
        Provider_Signature,
        Client_Signature,
        Signers,
        Inquiry_ID,
        user_id,
        Inquiries (
          Contact_ID,
          Contacts ( Name, Email )
        )
      `)
      .eq('Sign_Token', token)
      .single();

    if (findError || !contract) {
      return NextResponse.json({ success: false, error: 'Invalid or expired signing link.' }, { status: 404 });
    }
    if (contract.Status === 'Signed') {
      return NextResponse.json({ success: false, error: 'Contract has already been signed.' }, { status: 409 });
    }

    const { data: config } = await supabase
      .from('AppConfig')
      .select('Company_Name, Email_User, Email_Pass')
      .eq('user_id', contract.user_id)
      .single();

    const contactName = (contract as any).Inquiries?.Contacts?.Name || null;
    const contactEmail = (contract as any).Inquiries?.Contacts?.Email || null;
    const companyName = config?.Company_Name || 'Clover';

    const meta = normalizeSignersMeta(contract.Signers, {
      clientName: contactName,
      clientEmail: contactEmail,
      clientSignature: contract.Client_Signature,
      providerName: companyName,
      providerSignature: contract.Provider_Signature,
      signedDate: contract.Signed_Date,
      status: contract.Status,
    });

    if (activeRole === 'client_2') {
      if (!meta.requireDualClientSigners || !meta.client2) {
        return NextResponse.json({ success: false, error: 'This contract does not have a Partner 2 signer configured.' }, { status: 400 });
      }
      if (meta.client2.status === 'signed') {
        return NextResponse.json({ success: false, error: 'Partner 2 has already signed this contract.' }, { status: 409 });
      }
    } else if (meta.client1.status === 'signed') {
      return NextResponse.json({ success: false, error: 'Primary Client has already signed this contract.' }, { status: 409 });
    }

    const { ipAddress, userAgent } = extractRequestAuditInfo(req);
    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];
    const effectiveHtml = contractHtml || contract.Contract_Text || '';
    const documentHashSha256 = computeContractHashSha256(effectiveHtml);

    if (!meta.documentHashSha256) {
      meta.documentHashSha256 = documentHashSha256;
    }

    const targetRecord = activeRole === 'client_2' ? meta.client2! : meta.client1;
    const resolvedName = (signerName && String(signerName).trim()) || targetRecord.name || (activeRole === 'client_2' ? 'Partner 2' : contactName || 'Client');
    const resolvedEmail = (signerEmail && String(signerEmail).trim()) || targetRecord.email || null;

    const updatedRecord = {
      ...targetRecord,
      name: resolvedName,
      email: resolvedEmail,
      status: 'signed' as const,
      signatureDataUrl,
      initials: initials ? String(initials).trim().slice(0, 8) : targetRecord.initials || null,
      signedAt: nowIso,
      ipAddress,
      userAgent,
    };

    if (activeRole === 'client_2') {
      meta.client2 = updatedRecord;
    } else {
      meta.client1 = updatedRecord;
    }

    meta.auditEvents.push({
      event: 'signed',
      actor: resolvedName,
      role: updatedRecord.roleLabel,
      timestamp: nowIso,
      ipAddress,
      userAgent,
      documentHashSha256,
    });

    const newStatus = computeContractSigningStatus(meta);
    const allClientsDone = areAllRequiredClientsSigned(meta);

    if (newStatus === 'Signed') {
      meta.auditEvents.push({
        event: 'completed',
        actor: 'Clover Audit Trail',
        role: 'System',
        timestamp: nowIso,
        documentHashSha256,
        note: 'All required signatures recorded',
      });
    }

    const updateData: any = {
      Status: newStatus,
      Client_Signature: meta.client1.signatureDataUrl || signatureDataUrl,
      Signers: JSON.stringify(meta),
    };
    if (newStatus === 'Signed' || !contract.Signed_Date) {
      updateData.Signed_Date = today;
    }
    if (contractHtml) {
      updateData.Contract_Text = contractHtml;
    }

    const { error: updateError } = await supabase
      .from('Contracts')
      .update(updateData)
      .eq('Contract_ID', contract.Contract_ID);

    if (updateError) throw updateError;

    // Create CRM Notification
    const contactId = (contract as any).Inquiries?.Contact_ID;
    try {
      await supabase.from('Notifications').insert({
        user_id: contract.user_id,
        Title:
          newStatus === 'Signed'
            ? `Contract Signed: ${contract.Contract_Title || 'Agreement'}`
            : `Partial Signature Recorded: ${contract.Contract_Title || 'Agreement'}`,
        Message: `${resolvedName} (${updatedRecord.roleLabel}) signed${
          newStatus === 'Partially Signed' ? ' — awaiting remaining signer' : ''
        }.`,
        Link: contactId ? `/dashboard/contacts/${contactId}` : '/dashboard/finance',
        Is_Read: false,
      });
    } catch {
      // Non-blocking notification insert
    }

    // Advance Pipeline Stage & fire automations only once all required client signers have signed
    if (allClientsDone && contract.Inquiry_ID) {
      await supabase
        .from('Inquiries')
        .update({ Pipeline_Stage: 'Contract Signed' })
        .eq('Inquiry_ID', contract.Inquiry_ID);
    }

    // --- AUTOMATIONS TRIGGER ---
    if (allClientsDone) {
      try {
        const userId = contract.user_id;

        const { data: automations } = await supabase
          .from('Automations')
          .select('Action, Template_ID')
          .eq('user_id', userId)
          .eq('Trigger_Event', 'contract_signed')
          .eq('Is_Active', true);

        if (automations && automations.length > 0 && contactId) {
          const emailAuto = automations.find((a) => a.Action === 'send_email');
          if (emailAuto && emailAuto.Template_ID) {
            const [{ data: tpl }, { data: contactRow }] = await Promise.all([
              supabase.from('EmailTemplates').select('Subject, Body').eq('Template_ID', emailAuto.Template_ID).eq('user_id', userId).single(),
              supabase.from('Contacts').select('Name, Email').eq('Contact_ID', contactId).eq('user_id', userId).single(),
            ]);

            if (tpl && contactRow && config?.Email_User && config?.Email_Pass) {
              const nodemailer = require('nodemailer');
              const transporter = nodemailer.createTransport({ service: 'gmail', auth: { user: config.Email_User, pass: config.Email_Pass } });
              const clientName = contactRow.Name.split(' ')[0];
              const todayString = new Date().toLocaleDateString();
              const parsedBody = tpl.Body
                .replace(/\[Client Name\]|\{Client Name\}/gi, contactRow.Name)
                .replace(/\[Name\]|\{Name\}/gi, clientName)
                .replace(/\[Company\]|\{Company\}/gi, companyName)
                .replace(/\[Company Name\]|\{Company Name\}/gi, companyName)
                .replace(/\[Date\]|\{Date\}/gi, todayString)
                .replace(/\[Today's Date\]|\{Today's Date\}/gi, todayString)
                .replace(/\n/g, '<br/>');
              const parsedSubject = tpl.Subject
                .replace(/\[Client Name\]|\{Client Name\}/gi, contactRow.Name)
                .replace(/\[Name\]|\{Name\}/gi, clientName)
                .replace(/\[Company\]|\{Company\}/gi, companyName)
                .replace(/\[Company Name\]|\{Company Name\}/gi, companyName)
                .replace(/\[Date\]|\{Date\}/gi, todayString)
                .replace(/\[Today's Date\]|\{Today's Date\}/gi, todayString);

              await transporter.sendMail({
                from: `"${companyName}" <${config.Email_User}>`,
                to: contactRow.Email,
                subject: parsedSubject,
                html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #333;">
                         <div style="font-size: 16px; line-height: 1.6;">${parsedBody}</div>
                         <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;" />
                         <p style="font-size: 12px; color: #9ca3af; text-align: center;">Sent securely via ${companyName} CRM</p>
                       </div>`,
              });
            }
          }
        }
      } catch (autoErr) {
        console.error('Automation execution failed:', autoErr);
      }
    }
    // ---------------------------

    return NextResponse.json({
      success: true,
      status: newStatus,
      signedDate: today,
      signersMeta: meta,
      documentHashSha256,
    });
  } catch (error: any) {
    console.error('Sign POST error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
