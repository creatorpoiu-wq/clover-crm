import crypto from 'crypto';

/**
 * Generates a cryptographically random 6-digit numeric PIN (100000 - 999999).
 */
export function generatePortalPin(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Extracts the stored portal PIN from an Inquiry's Questionnaire_Data JSON.
 */
export function getPortalPinFromData(questionnaireData: any): string | null {
  if (!questionnaireData || typeof questionnaireData !== 'object') return null;
  const raw = questionnaireData._portalPin;
  if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
  if (typeof raw === 'number') return String(raw);
  return null;
}

/**
 * Merges a portal PIN into Questionnaire_Data without clobbering existing fields.
 */
export function mergePortalPin(questionnaireData: any, pin: string): Record<string, any> {
  const base =
    questionnaireData && typeof questionnaireData === 'object' && !Array.isArray(questionnaireData)
      ? { ...questionnaireData }
      : {};
  return { ...base, _portalPin: pin };
}

/**
 * Removes internal metadata keys (like _portalPin) before exposing Questionnaire_Data to clients.
 */
export function stripInternalQuestionnaireKeys(questionnaireData: any): Record<string, any> | null {
  if (!questionnaireData || typeof questionnaireData !== 'object' || Array.isArray(questionnaireData)) {
    return questionnaireData ?? null;
  }
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(questionnaireData)) {
    if (key.startsWith('_')) continue;
    cleaned[key] = value;
  }
  return cleaned;
}

/**
 * Constant-time PIN verification to prevent timing leaks.
 */
export function verifyPortalPin(providedPin: string | null | undefined, expectedPin: string | null | undefined): boolean {
  if (!providedPin || !expectedPin) return false;
  const a = Buffer.from(String(providedPin).trim());
  const b = Buffer.from(String(expectedPin).trim());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Ensures an Inquiry has a unique 6-digit portal PIN stored in Questionnaire_Data._portalPin.
 * Returns the existing PIN if already set, or generates, persists, and returns a new one.
 */
export async function ensurePortalPin(supabase: any, inquiryId: number): Promise<string> {
  const { data: inquiry } = await supabase
    .from('Inquiries')
    .select('Questionnaire_Data')
    .eq('Inquiry_ID', inquiryId)
    .single();

  const existingPin = getPortalPinFromData(inquiry?.Questionnaire_Data);
  if (existingPin) return existingPin;

  const newPin = generatePortalPin();
  const updatedData = mergePortalPin(inquiry?.Questionnaire_Data, newPin);

  await supabase
    .from('Inquiries')
    .update({ Questionnaire_Data: updatedData })
    .eq('Inquiry_ID', inquiryId);

  return newPin;
}
