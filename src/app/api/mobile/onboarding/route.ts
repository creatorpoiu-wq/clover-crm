export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export interface MobileOnboardingProfile {
  companyName: string;
  firstName: string;
  lastName: string;
  contactEmail: string;
  phone: string;
  website: string;
  timeZone: string;
  businessType: string;
  location: string;
  currency: string;
  baseRate: string;
  integrations: {
    gmailConnected: boolean;
    paymentsConnected: boolean;
    paymentProvider: 'stripe' | 'square' | 'paypal' | null;
    galleryPlatformConnected: boolean;
    galleryPlatform: string | null;
  };
}

export interface SetupChecklistItemState {
  id: 'company_info' | 'connect_gmail' | 'contracts_questionnaires' | 'packages_or_forms';
  title: string;
  subtitle: string;
  completed: boolean;
  skipped: boolean;
  deepLink: 'CompanyInfo' | 'Integrations' | 'ContractsSetup' | 'PackagesSetup';
}

export interface MobileSetupChecklist {
  completedCount: number;
  totalCount: number;
  percent: number;
  wizardCompleted: boolean;
  snoozedUntil: string | null;
  skippedSteps: string[];
  items: SetupChecklistItemState[];
}

function parseJsonSafe(raw?: string | null): Record<string, any> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function buildOnboardingPayload(supabase: any, user: any) {
  const [configRes, packagesRes, formsRes, contractsRes, questionnairesRes] = await Promise.all([
    supabase
      .from('AppConfig')
      .select('*')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle(),
    supabase
      .from('Packages')
      .select('Package_ID', { count: 'exact', head: true })
      .eq('user_id', user.id),
    supabase
      .from('Forms')
      .select('Form_ID', { count: 'exact', head: true })
      .eq('user_id', user.id),
    supabase
      .from('Contract_Templates')
      .select('Template_ID', { count: 'exact', head: true })
      .eq('user_id', user.id),
    supabase
      .from('Questionnaires')
      .select('Questionnaire_ID', { count: 'exact', head: true })
      .eq('user_id', user.id),
  ]);

  const config = configRes.data || null;
  const settingsObj = parseJsonSafe(config?.Email_Settings);
  const mobileMeta = settingsObj._mobile_onboarding || {};

  const companyName = config?.Company_Name || mobileMeta.companyName || '';
  const timeZone = config?.Time_Zone || mobileMeta.timeZone || '';
  const contactEmail = config?.Contact_Email || user.email || '';
  const phone = config?.Phone || '';
  const businessType = mobileMeta.businessType || 'Wedding & Portrait Photography';
  const location = config?.Business_Address || mobileMeta.location || '';
  const currency = mobileMeta.currency || 'USD';
  const baseRate = mobileMeta.baseRate ? String(mobileMeta.baseRate) : '';

  const gmailConnected = Boolean(config?.Google_Refresh_Token || mobileMeta.gmailConnected);
  const squareConnected = Boolean(config?.Enable_Square && config?.Square_App_Id);
  const paypalConnected = Boolean(config?.Enable_Paypal && config?.Paypal_Client_Id);
  const stripeConnected = Boolean(mobileMeta.stripeConnected);
  const paymentsConnected = squareConnected || paypalConnected || stripeConnected;
  const paymentProvider = stripeConnected
    ? 'stripe'
    : squareConnected
      ? 'square'
      : paypalConnected
        ? 'paypal'
        : null;
  const galleryPlatformConnected = Boolean(mobileMeta.galleryPlatformConnected);
  const galleryPlatform = mobileMeta.galleryPlatform || null;

  const skippedSteps: string[] = Array.isArray(mobileMeta.skippedSteps)
    ? mobileMeta.skippedSteps.map(String)
    : [];

  const companyInfoComplete = Boolean(
    companyName.trim().length > 0 &&
      (location.trim().length > 0 || timeZone.trim().length > 0 || phone.trim().length > 0)
  );
  const contractsOrQuestionnairesComplete =
    (contractsRes.count || 0) > 0 || (questionnairesRes.count || 0) > 0;
  const packagesOrFormsComplete = (packagesRes.count || 0) > 0 || (formsRes.count || 0) > 0;

  const items: SetupChecklistItemState[] = [
    {
      id: 'company_info',
      title: 'Complete company info',
      subtitle: 'Studio name, location, currency & contact details',
      completed: companyInfoComplete,
      skipped: skippedSteps.includes('company_info') && !companyInfoComplete,
      deepLink: 'CompanyInfo',
    },
    {
      id: 'connect_gmail',
      title: 'Connect Gmail & Calendar',
      subtitle: 'Sync client inquiries and shoot schedule automatically',
      completed: gmailConnected,
      skipped: skippedSteps.includes('connect_gmail') && !gmailConnected,
      deepLink: 'Integrations',
    },
    {
      id: 'contracts_questionnaires',
      title: 'Set up contract or questionnaire',
      subtitle: 'Prepare default templates for one-tap booking proposals',
      completed: contractsOrQuestionnairesComplete,
      skipped:
        skippedSteps.includes('contracts_questionnaires') && !contractsOrQuestionnairesComplete,
      deepLink: 'ContractsSetup',
    },
    {
      id: 'packages_or_forms',
      title: 'Add packages or inquiry form',
      subtitle: 'Publish pricing tiers and start capturing new leads',
      completed: packagesOrFormsComplete,
      skipped: skippedSteps.includes('packages_or_forms') && !packagesOrFormsComplete,
      deepLink: 'PackagesSetup',
    },
  ];

  const completedCount = items.filter((item) => item.completed).length;
  const totalCount = items.length;
  const percent = Math.round((completedCount / totalCount) * 100);

  const profile: MobileOnboardingProfile = {
    companyName,
    firstName: config?.First_Name || '',
    lastName: config?.Last_Name || '',
    contactEmail,
    phone,
    website: config?.Website || '',
    timeZone,
    businessType,
    location,
    currency,
    baseRate,
    integrations: {
      gmailConnected,
      paymentsConnected,
      paymentProvider,
      galleryPlatformConnected,
      galleryPlatform,
    },
  };

  const setupChecklist: MobileSetupChecklist = {
    completedCount,
    totalCount,
    percent,
    wizardCompleted: Boolean(mobileMeta.wizardCompleted) || completedCount === totalCount,
    snoozedUntil: mobileMeta.snoozedUntil || null,
    skippedSteps,
    items,
  };

  return { profile, setupChecklist };
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await buildOnboardingPayload(supabase, user);
    return NextResponse.json({ success: true, ...payload });
  } catch (error: any) {
    console.error('Mobile Onboarding GET error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return handleUpsert(req);
}

export async function PATCH(req: NextRequest) {
  return handleUpsert(req);
}

async function handleUpsert(req: NextRequest) {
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

    const { data: existing } = await supabase
      .from('AppConfig')
      .select('Config_ID, Email_Settings')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    const settingsObj = parseJsonSafe(existing?.Email_Settings);
    const mobileMeta: Record<string, any> = {
      ...(settingsObj._mobile_onboarding || {}),
    };

    const configUpdate: Record<string, any> = {
      user_id: user.id,
    };

    if (typeof body.companyName === 'string') {
      configUpdate.Company_Name = body.companyName.trim();
      mobileMeta.companyName = body.companyName.trim();
    }
    if (typeof body.firstName === 'string') configUpdate.First_Name = body.firstName.trim();
    if (typeof body.lastName === 'string') configUpdate.Last_Name = body.lastName.trim();
    if (typeof body.contactEmail === 'string') configUpdate.Contact_Email = body.contactEmail.trim();
    if (typeof body.phone === 'string') configUpdate.Phone = body.phone.trim();
    if (typeof body.website === 'string') configUpdate.Website = body.website.trim();
    if (typeof body.timeZone === 'string') {
      configUpdate.Time_Zone = body.timeZone.trim();
      mobileMeta.timeZone = body.timeZone.trim();
    }
    if (typeof body.location === 'string') {
      configUpdate.Business_Address = body.location.trim();
      mobileMeta.location = body.location.trim();
    }

    if (typeof body.businessType === 'string') mobileMeta.businessType = body.businessType.trim();
    if (typeof body.currency === 'string') mobileMeta.currency = body.currency.trim().toUpperCase();
    if (body.baseRate !== undefined) mobileMeta.baseRate = String(body.baseRate || '').trim();
    if (typeof body.wizardCompleted === 'boolean') {
      mobileMeta.wizardCompleted = body.wizardCompleted;
    }
    if (body.snoozedUntil !== undefined) {
      mobileMeta.snoozedUntil = body.snoozedUntil;
    }
    if (Array.isArray(body.skippedSteps)) {
      mobileMeta.skippedSteps = Array.from(new Set(body.skippedSteps.map(String)));
    } else if (typeof body.skipStep === 'string' && body.skipStep.trim()) {
      const current = Array.isArray(mobileMeta.skippedSteps) ? mobileMeta.skippedSteps : [];
      mobileMeta.skippedSteps = Array.from(new Set([...current, body.skipStep.trim()]));
    }

    if (body.integrations && typeof body.integrations === 'object') {
      if (typeof body.integrations.stripeConnected === 'boolean') {
        mobileMeta.stripeConnected = body.integrations.stripeConnected;
      }
      if (typeof body.integrations.galleryPlatformConnected === 'boolean') {
        mobileMeta.galleryPlatformConnected = body.integrations.galleryPlatformConnected;
      }
      if (body.integrations.galleryPlatform !== undefined) {
        mobileMeta.galleryPlatform = body.integrations.galleryPlatform || null;
      }
      if (typeof body.integrations.enableSquare === 'boolean') {
        configUpdate.Enable_Square = body.integrations.enableSquare;
      }
      if (typeof body.integrations.enablePaypal === 'boolean') {
        configUpdate.Enable_Paypal = body.integrations.enablePaypal;
      }
    }

    settingsObj._mobile_onboarding = mobileMeta;
    configUpdate.Email_Settings = JSON.stringify(settingsObj);

    if (existing?.Config_ID) {
      const { error } = await supabase
        .from('AppConfig')
        .update(configUpdate)
        .eq('Config_ID', existing.Config_ID)
        .eq('user_id', user.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('AppConfig').insert(configUpdate);
      if (error) throw error;
    }

    const payload = await buildOnboardingPayload(supabase, user);
    return NextResponse.json({ success: true, ...payload });
  } catch (error: any) {
    console.error('Mobile Onboarding upsert error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
