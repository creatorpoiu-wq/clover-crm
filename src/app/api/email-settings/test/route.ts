export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import nodemailer from 'nodemailer';
import { wrapWithGlobalBranding } from '@/lib/email-renderer';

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
    const { tab = 'proposal', settings, toEmail } = body;

    const { data: config } = await supabase
      .from('AppConfig')
      .select('Email_User, Email_Pass, Company_Name')
      .eq('user_id', user.id)
      .single();

    if (!config?.Email_User || !config?.Email_Pass) {
      return NextResponse.json(
        { success: false, error: 'Gmail / SMTP credentials are not configured in Settings yet.' },
        { status: 400 }
      );
    }

    const recipient = (typeof toEmail === 'string' && toEmail.includes('@'))
      ? toEmail.trim()
      : config.Email_User;
    const companyName = config.Company_Name || 'Your Studio';
    const activeTab = tab === 'global' ? 'proposal' : tab;
    const tabConfig = settings?.[activeTab] || {};
    const globalConfig = settings?.global || {};

    const greeting = String(tabConfig.greeting || 'Hello [Name],').replace(/\[Name\]/g, 'Jordan');
    const bodyText = String(
      tabConfig.body || 'This is a live test preview of your studio email design from Clover CRM.'
    )
      .replace(/\[Name\]/g, 'Jordan')
      .replace(/\[Company\]/g, companyName);
    const ctaText = String(tabConfig.ctaText || 'View Details');
    const footerText = String(tabConfig.footerText || '');
    const accentColor = tabConfig.accentColor || globalConfig.primaryColor || '#0d9488';

    const innerHtml = `
      <div style="padding: 8px 0; color: #374151; line-height: 1.65;">
        <p style="font-weight: 700; font-size: 15px; margin: 0 0 16px;">${greeting}</p>
        <p style="margin: 0 0 28px; color: #4b5563;">${bodyText.replace(/\n/g, '<br/>')}</p>
        <div style="text-align: center; margin: 0 0 28px;">
          <a href="#" style="display: inline-block; background: ${accentColor}; color: #ffffff; text-decoration: none; padding: 13px 28px; border-radius: 8px; font-weight: 700; font-size: 14px;">
            ${ctaText}
          </a>
        </div>
        ${footerText ? `<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" /><p style="font-size:12px;color:#9ca3af;margin:0;text-align:center;">${footerText}</p>` : ''}
      </div>
    `;

    const wrappedHtml = wrapWithGlobalBranding(
      innerHtml,
      companyName,
      globalConfig,
      accentColor,
      tabConfig.headerText || ''
    );

    const subject = `[Test] ${String(tabConfig.subject || 'Email Design Preview')
      .replace(/\[Company\]/g, companyName)
      .replace(/\[Name\]/g, 'Jordan')}`;

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: config.Email_User, pass: config.Email_Pass },
    });

    await transporter.sendMail({
      from: `"${companyName}" <${config.Email_User}>`,
      to: recipient,
      subject,
      html: wrappedHtml,
    });

    return NextResponse.json({
      success: true,
      message: `Test email sent to ${recipient}`,
    });
  } catch (error: any) {
    console.error('Test Email API Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to send test email.' },
      { status: 500 }
    );
  }
}
