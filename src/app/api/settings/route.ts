export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import {
  DEFAULT_BILLING_DEFAULTS,
  normalizeBillingDefaults,
} from '@/lib/invoice-pricing';
import {
  DEFAULT_CURRENCY_CONFIG,
  normalizeCurrencyConfig,
} from '@/lib/currency';
import { parseEmailSettingsJson } from '@/lib/app-config-meta';

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    
    const { data: config, error } = await supabase
      .from('AppConfig')
      .select('*')
      .eq('user_id', user.id)
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 is "No rows returned"
      throw error;
    }

    if (!config) {
      return NextResponse.json({
        success: true,
        config: {
          enableStripe: false,
          enableAutoPay: false,
          stripePublishableKey: '',
          hasStripeSecretKey: false,
          hasStripeWebhookSecret: false,
          billingDefaults: DEFAULT_BILLING_DEFAULTS,
          currencyConfig: DEFAULT_CURRENCY_CONFIG,
        },
      });
    }

    const emailMeta = parseEmailSettingsJson(config.Email_Settings);
    const stripeMeta =
      emailMeta._stripe_config && typeof emailMeta._stripe_config === 'object'
        ? emailMeta._stripe_config
        : {};
    const billingDefaults = normalizeBillingDefaults(emailMeta._billing_defaults);
    const currencyConfig = normalizeCurrencyConfig(emailMeta._currency_config);

    return NextResponse.json({ 
      success: true, 
      config: {
        companyName: config.Company_Name || '',
        firstName: config.First_Name || '',
        lastName: config.Last_Name || '',
        contactEmail: config.Contact_Email || '',
        website: config.Website || '',
        phone: config.Phone || '',
        timeZone: config.Time_Zone || '',
        dateFormat: config.Date_Format || '',
        hasRefreshToken: !!config.Google_Refresh_Token,
        emailUser: config.Email_User || '',
        hasEmailPass: !!(config.Email_Pass && config.Email_Pass.length > 0),
        businessLogo: config.Business_Logo || '',
        businessAddress: config.Business_Address || '',
        brandColor: config.Brand_Color || '#0f172a',
        twilioSid: config.Twilio_Account_SID || '',
        twilioAuthToken: '',
        hasTwilioAuthToken: !!(config.Twilio_Auth_Token && config.Twilio_Auth_Token.length > 0),
        twilioPhone: config.Twilio_Phone_Number || '',
        businessSlug: config.Business_Slug || '',
        customDomain: config.Custom_Domain || '',
        paypalClientId: config.Paypal_Client_Id || '',
        squareAppId: config.Square_App_Id || '',
        squareLocationId: config.Square_Location_Id || '',
        squareAccessToken: '',
        hasSquareAccessToken: !!(config.Square_Access_Token && config.Square_Access_Token.length > 0),
        enablePaypal: config.Enable_Paypal ?? true,
        enableSquare: config.Enable_Square ?? false,
        enableStripe: Boolean(stripeMeta.enableStripe),
        enableAutoPay: Boolean(stripeMeta.enableAutoPay),
        stripePublishableKey: String(stripeMeta.stripePublishableKey || ''),
        hasStripeSecretKey: Boolean(stripeMeta.stripeSecretKey),
        hasStripeWebhookSecret: Boolean(stripeMeta.stripeWebhookSecret),
        billingDefaults,
        currencyConfig,
      }
    });
  } catch (error: any) {
    console.error('Settings API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await req.json();
    const {
      companyName,
      firstName,
      lastName,
      contactEmail,
      website,
      phone,
      timeZone,
      dateFormat,
      emailUser,
      emailPass,
      businessLogo,
      businessAddress,
      brandColor,
      twilioSid,
      twilioAuthToken,
      twilioPhone,
      businessSlug,
      paypalClientId,
      squareAppId,
      squareLocationId,
      squareAccessToken,
      enablePaypal,
      enableSquare,
      enableStripe,
      enableAutoPay,
      stripePublishableKey,
      stripeSecretKey,
      stripeWebhookSecret,
      billingDefaults,
      currencyConfig,
    } = body;
    
    // Check if the user has an AppConfig row
    const { data: userAuth } = await supabase.auth.getUser();
    if (!userAuth.user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const { data: existing } = await supabase
      .from('AppConfig')
      .select('Config_ID, Email_Settings')
      .eq('user_id', userAuth.user.id)
      .limit(1)
      .single();

    const payload: any = {
      user_id: userAuth.user.id,
    };

    if (companyName !== undefined) payload.Company_Name = companyName;
    if (firstName !== undefined) payload.First_Name = firstName;
    if (lastName !== undefined) payload.Last_Name = lastName;
    if (contactEmail !== undefined) payload.Contact_Email = contactEmail;
    if (website !== undefined) payload.Website = website;
    if (phone !== undefined) payload.Phone = phone;
    if (timeZone !== undefined) payload.Time_Zone = timeZone;
    if (dateFormat !== undefined) payload.Date_Format = dateFormat;
    if (emailUser !== undefined) payload.Email_User = emailUser;
    if (businessLogo !== undefined) payload.Business_Logo = businessLogo;
    if (businessAddress !== undefined) payload.Business_Address = businessAddress;
    if (brandColor !== undefined) payload.Brand_Color = brandColor;
    if (twilioSid !== undefined) payload.Twilio_Account_SID = twilioSid;
    if (twilioPhone !== undefined) payload.Twilio_Phone_Number = twilioPhone;
    if (businessSlug !== undefined) payload.Business_Slug = businessSlug;
    if (paypalClientId !== undefined) payload.Paypal_Client_Id = paypalClientId;
    if (squareAppId !== undefined) payload.Square_App_Id = squareAppId;
    if (squareLocationId !== undefined) payload.Square_Location_Id = squareLocationId;
    if (enablePaypal !== undefined) payload.Enable_Paypal = Boolean(enablePaypal);
    if (enableSquare !== undefined) payload.Enable_Square = Boolean(enableSquare);

    // Only update secrets when explicitly entered (never wipe existing secrets with blank strings)
    if (typeof emailPass === 'string' && emailPass.trim() !== '') {
      payload.Email_Pass = emailPass.trim();
    }
    if (typeof twilioAuthToken === 'string' && twilioAuthToken.trim() !== '') {
      payload.Twilio_Auth_Token = twilioAuthToken.trim();
    }
    if (typeof squareAccessToken === 'string' && squareAccessToken.trim() !== '') {
      payload.Square_Access_Token = squareAccessToken.trim();
    }

    // Safely merge Stripe & Billing Defaults into Email_Settings without wiping other keys
    const hasStripeUpdate =
      enableStripe !== undefined ||
      enableAutoPay !== undefined ||
      stripePublishableKey !== undefined ||
      (typeof stripeSecretKey === 'string' && stripeSecretKey.trim() !== '') ||
      (typeof stripeWebhookSecret === 'string' && stripeWebhookSecret.trim() !== '');
    const hasBillingUpdate = billingDefaults !== undefined;
    const hasCurrencyUpdate = currencyConfig !== undefined;

    if (hasStripeUpdate || hasBillingUpdate || hasCurrencyUpdate) {
      const currentMeta = parseEmailSettingsJson(existing?.Email_Settings);
      const nextMeta: Record<string, any> = { ...currentMeta };

      if (hasStripeUpdate) {
        const prevStripe =
          currentMeta._stripe_config && typeof currentMeta._stripe_config === 'object'
            ? currentMeta._stripe_config
            : {};
        nextMeta._stripe_config = {
          ...prevStripe,
          ...(enableStripe !== undefined ? { enableStripe: Boolean(enableStripe) } : {}),
          ...(enableAutoPay !== undefined ? { enableAutoPay: Boolean(enableAutoPay) } : {}),
          ...(stripePublishableKey !== undefined
            ? { stripePublishableKey: String(stripePublishableKey || '').trim() }
            : {}),
          ...(typeof stripeSecretKey === 'string' && stripeSecretKey.trim() !== ''
            ? { stripeSecretKey: stripeSecretKey.trim() }
            : {}),
          ...(typeof stripeWebhookSecret === 'string' && stripeWebhookSecret.trim() !== ''
            ? { stripeWebhookSecret: stripeWebhookSecret.trim() }
            : {}),
        };
      }

      if (hasBillingUpdate) {
        nextMeta._billing_defaults = normalizeBillingDefaults(billingDefaults);
      }

      if (hasCurrencyUpdate) {
        const normalizedCurrency = normalizeCurrencyConfig(currencyConfig);
        if (
          (normalizedCurrency.manualCadRate || normalizedCurrency.manualGbpRate) &&
          !normalizedCurrency.manualRateDate
        ) {
          normalizedCurrency.manualRateDate = new Date().toISOString().slice(0, 10);
        }
        nextMeta._currency_config = normalizedCurrency;
      }

      payload.Email_Settings = JSON.stringify(nextMeta);
    }

    let error;
    if (existing) {
      ({ error } = await supabase
        .from('AppConfig')
        .update(payload)
        .eq('Config_ID', existing.Config_ID)
        .eq('user_id', userAuth.user.id));
    } else {
      ({ error } = await supabase.from('AppConfig').insert(payload));
    }

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Settings API POST Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
