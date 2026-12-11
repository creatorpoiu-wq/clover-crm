export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { createClient as createServiceClient } from '@supabase/supabase-js';

// Service role client — bypasses RLS for public read access
function getServiceClient() {
  return createServiceClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

/**
 * Public booking API - no authentication required.
 * Clients (unauthenticated) use this to load the booking funnel data.
 * Requires the vendor's user_id passed via query string (from the proposal link).
 * Falls back to the first/only user in the system for direct /booking access.
 *
 * GET /api/public-booking?userId=<uuid>&type=settings|packages|questionnaire&templateId=<id>
 */
export async function GET(req: NextRequest) {
  try {
    const supabase = getServiceClient();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get('type');
    const userId = searchParams.get('userId');
    const customDomain = searchParams.get('customDomain');
    const templateId = searchParams.get('templateId');

    let targetUserId = userId;
    if (!targetUserId && customDomain) {
      const { data: appSettings } = await supabase.from('AppConfig').select('user_id').eq('Custom_Domain', customDomain).single();
      if (appSettings) targetUserId = appSettings.user_id;
    }

    // ── Questionnaire Fields (no userId needed) ──────────────────────────────
    if (type === 'fields' && templateId) {
      const { data: fields, error } = await supabase
        .from('Questionnaire_Fields')
        .select('*')
        .eq('Template_ID', templateId)
        .order('Order_Index', { ascending: true });

      if (error) throw error;
      return NextResponse.json({ success: true, fields: fields || [] });
    }

    // ── Contract Fetch (for generated proposals) ───────────────────────────
    if (type === 'contract' && searchParams.get('contractId')) {
      const { data: contract, error } = await supabase
        .from('Contracts')
        .select('*')
        .eq('Contract_ID', searchParams.get('contractId'))
        .single();
        
      if (error) throw error;
      return NextResponse.json({ success: true, contract });
    }

    // ── Contract Template Fetch (for public booking funnels) ───────────────
    if (type === 'contract_template' && searchParams.get('templateId')) {
      const { data: template, error } = await supabase
        .from('Contract_Templates')
        .select('*')
        .eq('Template_ID', searchParams.get('templateId'))
        .single();
        
      if (error) throw error;
      return NextResponse.json({ success: true, template });
    }

    if (type === 'settings') {
      let proposalOverrides = null;
      let proposalPkgId = null;
      let proposalCustomPackage = null;
      const proposalId = searchParams.get('proposalId');
      
      if (proposalId) {
        let propQuery = supabase.from('Proposals').select('*');
        if (/^\d+$/.test(proposalId)) propQuery = propQuery.eq('Proposal_ID', proposalId);
        else propQuery = propQuery.eq('Slug', proposalId);

        const { data: prop } = await propQuery.single();
        if (prop) {
          proposalOverrides = prop;
          if (prop.user_id) targetUserId = prop.user_id;
          if (prop.Package_ID) proposalPkgId = prop.Package_ID;
          if (prop.Custom_Package) proposalCustomPackage = prop.Custom_Package;
        }
      }

      if (!targetUserId) {
        return NextResponse.json({ success: false, error: 'Missing userId or customDomain' }, { status: 400 });
      }

      const [{ data: row }, { data: appConfig }] = await Promise.all([
        supabase.from('Booking_Settings').select('*').eq('user_id', targetUserId).single(),
        supabase.from('AppConfig').select('Paypal_Client_Id, Square_App_Id, Square_Location_Id, Enable_Paypal, Enable_Square').eq('user_id', targetUserId).single(),
      ]);

      const DEFAULTS = {
        Step1_Title: "Let's Get Started",
        Step1_Subtitle: 'Please provide your contact details before we begin the booking process.',
        Step2_Title: 'Tell Us About Your Day',
        Step2_Subtitle: 'Help us prepare the perfect agreement for your event.',
        Step3_Title: 'Review & Sign Your Contract',
        Step3_Subtitle: 'Please fill out any required fields and sign the agreement below.',
        Step4_Title: 'Complete Your Booking',
        Step4_Subtitle: 'Secure your date by submitting the 50% retainer.',
        Confirmation_Title: 'Booking Confirmed!',
        Confirmation_Message: 'Your deposit has been received and your contract is securely signed. We are officially locked in!',
        Welcome_Hero_Headline: 'Welcome to the Experience.',
        Welcome_Hero_Subheadline: 'Thank you for inquiring! We are thrilled to be part of your special journey. This guide outlines our signature style and the simple process to secure your session.',
        Investment_Headline: 'Transparent, all-inclusive pricing.',
        Investment_Description: 'No hidden fees. Select the collection that best suits your vision for the big day.',
        Cover_Image: '',
        Style_Heading: 'Candid. Timeless. Authentic.',
        Style_Description: 'We specialize in capturing raw, authentic moments rather than stiff poses. Our editing style relies on true-to-life colors with a subtle cinematic warmth, ensuring your photos look beautiful decades from now.',
        Style_Photo_Url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=1887&auto=format&fit=crop',
        Style_Bullets: '["Natural light prioritization", "Guided, movement-based posing", "True-to-color editing aesthetic", "Focus on genuine emotion"]',
        Style_Media_Type: 'image',
        Style_Video1_Url: '',
        Style_Video2_Url: '',
        Whats_Next_Heading: 'What happens next?',
        Whats_Next_Sub: 'Booking your wedding is a seamless, 4-step process.',
        Whats_Next_Steps: '[{"title":"Share Your Details","description":"Enter your contact information so we can personalize your booking and client portal."},{"title":"Event Questionnaire","description":"Tell us about your wedding timeline, venue, and key moments so we can prepare your agreement."},{"title":"Sign Digitally","description":"Review and sign your digital contract online in seconds to lock in your coverage terms."},{"title":"Pay Retainer","description":"Submit your retainer securely online. Your wedding date is officially reserved!"}]',
      };

      return NextResponse.json({
        success: true,
        settings: {
          steps: [
            { title: row?.Step1_Title || DEFAULTS.Step1_Title, subtitle: row?.Step1_Subtitle || DEFAULTS.Step1_Subtitle },
            { title: row?.Step2_Title || DEFAULTS.Step2_Title, subtitle: row?.Step2_Subtitle || DEFAULTS.Step2_Subtitle },
            { title: row?.Step3_Title || DEFAULTS.Step3_Title, subtitle: row?.Step3_Subtitle || DEFAULTS.Step3_Subtitle },
            { title: row?.Step4_Title || DEFAULTS.Step4_Title, subtitle: row?.Step4_Subtitle || DEFAULTS.Step4_Subtitle },
          ],
          addons: proposalOverrides?.Addons ? proposalOverrides.Addons : JSON.parse(row?.Addons || '[]'),
          paymentMethods: JSON.parse(row?.Payment_Methods || '[]'),
          confirmationTitle: row?.Confirmation_Title || 'Booking Confirmed!',
          confirmationMessage: row?.Confirmation_Message || DEFAULTS.Confirmation_Message,
          questionnaireTemplateId: proposalOverrides?.Questionnaire_Template_ID || row?.Questionnaire_Template_ID || null,
          contractTemplateId: proposalOverrides?.Contract_Template_ID || row?.Contract_Template_ID || null,
          welcomeHeroHeadline: row?.Welcome_Hero_Headline || DEFAULTS.Welcome_Hero_Headline,
          welcomeHeroSubheadline: row?.Welcome_Hero_Subheadline || 'Thank you for inquiring! We are thrilled to be part of your special journey. This guide outlines our signature style and the simple process to secure your session.',
          coverImage: proposalOverrides?.Cover_Image || row?.Cover_Image || DEFAULTS.Cover_Image,
          styleHeading: row?.Style_Heading || DEFAULTS.Style_Heading,
          styleDescription: row?.Style_Description || DEFAULTS.Style_Description,
          stylePhotoUrl: row?.Style_Photo_Url || DEFAULTS.Style_Photo_Url,
          styleBullets: row?.Style_Bullets ? JSON.parse(row.Style_Bullets) : JSON.parse(DEFAULTS.Style_Bullets),
          styleMediaType: row?.Style_Media_Type || DEFAULTS.Style_Media_Type,
          styleVideo1Url: row?.Style_Video1_Url || DEFAULTS.Style_Video1_Url,
          styleVideo2Url: row?.Style_Video2_Url || DEFAULTS.Style_Video2_Url,
          investmentHeadline: row?.Investment_Headline || 'Transparent, all-inclusive pricing.',
          investmentDescription: row?.Investment_Description || 'No hidden fees. Select the collection that best suits your vision for the big day.',
          whatsNextHeading: row?.Whats_Next_Heading || DEFAULTS.Whats_Next_Heading,
          whatsNextSub: row?.Whats_Next_Sub || DEFAULTS.Whats_Next_Sub,
          whatsNextSteps: row?.Whats_Next_Steps ? JSON.parse(row.Whats_Next_Steps) : JSON.parse(DEFAULTS.Whats_Next_Steps),
          enablePaypal: appConfig?.Enable_Paypal ?? true,
          enableSquare: appConfig?.Enable_Square ?? false,
          squareAppId: appConfig?.Square_App_Id || null,
          squareLocationId: appConfig?.Square_Location_Id || null,
          paypalClientId: appConfig?.Paypal_Client_Id || null,
          retainerAmount: row?.Retainer_Amount != null ? Number(row.Retainer_Amount) : 50,
          retainerType: row?.Retainer_Type || 'percent',
          requireReceiptUpload: row?.Require_Receipt_Upload || false,
        },
        userId: targetUserId,
        proposalPkgId,
        proposalCustomPackage,
      });
    }

    // ── Packages ─────────────────────────────────────────────────────────────
    if (type === 'packages') {
      const { data: packages, error } = await supabase
        .from('Packages')
        .select('*, Sessions(*)')
        .eq('user_id', targetUserId)
        .order('Price', { ascending: true });

      if (error) throw error;
      return NextResponse.json({ success: true, packages: packages || [], userId: targetUserId });
    }

    // ── Inquiry Details ──────────────────────────────────────────────────────
    if (type === 'inquiry_details' && searchParams.get('inquiryId')) {
      const inquiryId = searchParams.get('inquiryId')!;
      let cleanInquiryId = inquiryId;
      if (cleanInquiryId.includes('-')) {
        const parts = cleanInquiryId.split('-');
        cleanInquiryId = parts[parts.length - 1];
      }
      const parsedInquiryId = parseInt(cleanInquiryId);
      const { data: inquiry, error } = await supabase
        .from('Inquiries')
        .select('Inquiry_ID, Contacts ( Name )')
        .eq('Inquiry_ID', isNaN(parsedInquiryId) ? 0 : parsedInquiryId)
        .single();
        
      if (error) throw error;
      
      const contacts = inquiry?.Contacts;
      const contactName = Array.isArray(contacts) ? (contacts[0] as any)?.Name : (contacts as any)?.Name || '';
      return NextResponse.json({ success: true, inquiryDetails: { contactName }, userId: targetUserId });
    }

    // ── Portrait Settings ────────────────────────────────────────────────────
    if (type === 'portrait_settings') {
      function safeJSON(val: any, fallback: any) {
        try { return val ? JSON.parse(val) : fallback; } catch { return fallback; }
      }

      const [{ data: row }, { data: appConfig }] = await Promise.all([
        supabase.from('Portrait_Settings').select('*').eq('user_id', targetUserId).single(),
        supabase.from('AppConfig').select('Company_Name, Brand_Color, Business_Logo, Email_User, Website, Paypal_Client_Id, Square_App_Id, Square_Location_Id, Enable_Paypal, Enable_Square').eq('user_id', targetUserId).single(),
      ]);

      return NextResponse.json({
        success: true,
        settings: {
          // Brand
          companyName:    appConfig?.Company_Name   || 'Portrait Studio',
          brandColor:     appConfig?.Brand_Color    || '#1e293b',
          businessLogo:   appConfig?.Business_Logo  || null,
          emailUser:      appConfig?.Email_User     || null,
          website:        appConfig?.Website        || '',
          // Hero / intro
          heroHeadline:          row?.Hero_Headline            || "Let's plan your perfect session.",
          heroSubheadline:       row?.Hero_Subheadline         || 'Fill out the details below to start the booking process.',
          // Welcome guide hero
          welcomeHeroHeadline:   row?.Welcome_Hero_Headline    || 'Welcome to the Experience.',
          welcomeHeroSubheadline: row?.Welcome_Hero_Subheadline || 'Thank you for inquiring! This guide outlines our signature style, transparent pricing, and the simple three-step process to secure your session.',
          welcomeHeroPhotoUrl:   row?.Welcome_Hero_Photo_URL   || '',
          sessionTypes:    safeJSON(row?.Session_Types,    ['Family Portrait','Maternity','Newborn','Couples/Engagement','Senior Portraits','Headshots/Branding']),
          retainerAmount:  row?.Retainer_Amount  || 100,
          // Custom inquiry questions
          ...(() => {
            const rawQuestions = safeJSON(row?.Custom_Questions, []);
            const settingObj = Array.isArray(rawQuestions) ? rawQuestions.find((q: any) => q && typeof q === 'object' && '_setting_showWelcomePage' in q) : null;
            const showWelcomePage = settingObj ? settingObj._setting_showWelcomePage : true;
            const cleanQuestions = Array.isArray(rawQuestions) ? rawQuestions.filter((q: any) => !(q && typeof q === 'object' && '_setting_showWelcomePage' in q)) : [];
            return { customQuestions: cleanQuestions, showWelcomePage };
          })(),
          // Book funnel step headings
          steps: [
            { title: row?.Step1_Title || 'Choose Your Experience',      subtitle: row?.Step1_Subtitle || 'Select the date and time for your portrait session.' },
            { title: row?.Step2_Title || 'Review & Sign Your Contract', subtitle: row?.Step2_Subtitle || 'Please review and sign the agreement below.' },
            { title: row?.Step3_Title || 'Complete Your Booking',       subtitle: row?.Step3_Subtitle || 'Secure your session by submitting the retainer.' },
          ],
          contractTemplateId:   row?.Contract_Template_ID  || null,
          confirmationTitle:    row?.Confirmation_Title     || 'Booking Confirmed!',
          confirmationMessage:  row?.Confirmation_Message   || 'Your deposit has been received and your session is securely booked. We look forward to working with you!',
          // Signature style section
          styleHeading:     row?.Style_Heading     || 'Candid. Timeless. Authentic.',
          styleDescription: row?.Style_Description || 'We specialize in capturing raw, authentic moments rather than stiff poses. Our editing style relies on true-to-life colors with a subtle cinematic warmth.',
          styleBullets:     safeJSON(row?.Style_Bullets,    ['Natural light prioritization','Guided, movement-based posing','True-to-color editing aesthetic','Focus on genuine emotion']),
          stylePhotoUrl:    row?.Style_Photo_URL   || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=1887&auto=format&fit=crop',
          // Investment packages
          packages: safeJSON(row?.Packages, [
            { name: 'The Mini',     price: 350,  description: 'Perfect for quick updates or headshots.',        features: ['30 Minute Session','15 Edited Images','1 Location'],             featured: false },
            { name: 'The Classic',  price: 650,  description: 'The ideal balance for families and couples.',    features: ['60 Minute Session','50+ Edited Images','Up to 2 Outfits'],      featured: true  },
            { name: 'The Extended', price: 950,  description: 'For editorial or multi-location shoots.',        features: ['2 Hour Session','100+ Edited Images','Multiple Locations'],     featured: false },
          ]),
          // What's Next steps
          whatsNextHeading: row?.Whats_Next_Heading || "What happens next?",
          whatsNextSub:     row?.Whats_Next_Sub     || 'Booking your session is a seamless, 3-step process.',
          whatsNextSteps:   safeJSON(row?.Whats_Next_Steps, [
            { title: 'Pick Your Date',   description: 'View my real-time calendar and select the exact date and time that works for you.' },
            { title: 'Sign Digitally',   description: 'Review and sign your digital contract instantly to secure the legalities.' },
            { title: 'Pay Retainer',     description: 'Submit your non-refundable retainer securely. Your date is officially locked in!' },
          ]),
          // Payment
          paymentMethods:      safeJSON(row?.Payment_Methods, []),
          paymentInstructions: row?.Payment_Instructions || '',
          venmoHandle:         row?.Venmo_Handle         || '',
          paypalLink:          row?.Paypal_Link          || '',
          zelleContact:        row?.Zelle_Contact        || '',
          paypalClientId:      appConfig?.Paypal_Client_Id || null,
          enablePaypal:        appConfig?.Enable_Paypal ?? true,
          enableSquare:        appConfig?.Enable_Square ?? false,
          squareAppId:         appConfig?.Square_App_Id || null,
          squareLocationId:    appConfig?.Square_Location_Id || null,
        },
        userId: targetUserId
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid type' }, { status: 400 });
  } catch (error: any) {
    console.error('Public booking API error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
