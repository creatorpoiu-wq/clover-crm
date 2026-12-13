export interface AppConfigEmailMetaResult {
  rawConfig: any;
  settingsObj: Record<string, any>;
}

export function parseEmailSettingsJson(raw?: string | null): Record<string, any> {
  if (!raw || typeof raw !== 'string') return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Safely reads `AppConfig.Email_Settings` JSON and merges a single top-level key
 * (or patch updater function) without overwriting unrelated keys.
 */
export async function mergeAppConfigEmailMeta(
  supabase: any,
  userId: string,
  updater: (current: Record<string, any>) => Record<string, any>
): Promise<Record<string, any>> {
  const { data: cfg } = await supabase
    .from('AppConfig')
    .select('Config_ID, Email_Settings')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();

  const current = parseEmailSettingsJson(cfg?.Email_Settings);
  const next = updater({ ...current });

  if (cfg?.Config_ID) {
    await supabase
      .from('AppConfig')
      .update({ Email_Settings: JSON.stringify(next) })
      .eq('Config_ID', cfg.Config_ID)
      .eq('user_id', userId);
  } else {
    await supabase.from('AppConfig').insert({
      user_id: userId,
      Email_Settings: JSON.stringify(next),
    });
  }

  return next;
}
