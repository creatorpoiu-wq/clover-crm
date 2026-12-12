import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../components/ScreenContainer';
import { RootStackParamList } from '../../navigation/types';
import { useStudioData } from '../../store/StudioDataContext';
import { BUSINESS_TYPES, CURRENCIES } from '../../types';
import { colors, radius, spacing, touchTarget, typography } from '../../theme/tokens';

type Props = NativeStackScreenProps<RootStackParamList, 'CompanyInfo'>;

export const CompanyInfoStepScreen: React.FC<Props> = ({ navigation, route }) => {
  const fromWizard = Boolean(route.params?.fromWizard);
  const { onboarding, updateOnboardingState } = useStudioData();
  const profile = onboarding?.profile;

  const [companyName, setCompanyName] = useState(profile?.companyName || '');
  const [businessType, setBusinessType] = useState(
    profile?.businessType || BUSINESS_TYPES[0]
  );
  const [location, setLocation] = useState(profile?.location || '');
  const [timeZone, setTimeZone] = useState(
    profile?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Jamaica'
  );
  const [phone, setPhone] = useState(profile?.phone || '');
  const [contactEmail, setContactEmail] = useState(profile?.contactEmail || '');
  const [currency, setCurrency] = useState(profile?.currency || 'USD');
  const [baseRate, setBaseRate] = useState(profile?.baseRate || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    if (!companyName && profile.companyName) setCompanyName(profile.companyName);
    if (!location && profile.location) setLocation(profile.location);
    if (!phone && profile.phone) setPhone(profile.phone);
    if (!contactEmail && profile.contactEmail) setContactEmail(profile.contactEmail);
    if (profile.currency) setCurrency(profile.currency);
    if (profile.businessType) setBusinessType(profile.businessType);
    if (profile.baseRate) setBaseRate(profile.baseRate);
  }, [profile]);

  const handleSave = async () => {
    if (!companyName.trim()) {
      Alert.alert('Studio name required', 'Enter your studio or company name, or tap Skip for later.');
      return;
    }
    setSaving(true);
    try {
      await updateOnboardingState({
        companyName: companyName.trim(),
        businessType,
        location: location.trim(),
        timeZone: timeZone.trim(),
        phone: phone.trim(),
        contactEmail: contactEmail.trim(),
        currency,
        baseRate: baseRate.trim(),
      });
      if (fromWizard) {
        navigation.navigate('Integrations', { fromWizard: true });
      } else {
        navigation.goBack();
      }
    } catch (err) {
      Alert.alert(
        'Unable to save company info',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    setSaving(true);
    try {
      await updateOnboardingState({ skipStep: 'company_info' });
    } catch {
      // Allow skipping offline seamlessly
    } finally {
      setSaving(false);
      if (fromWizard) {
        navigation.navigate('Integrations', { fromWizard: true });
      } else {
        navigation.goBack();
      }
    }
  };

  return (
    <ScreenContainer keyboardAvoiding>
      <View style={styles.topBar}>
        {!fromWizard ? (
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </TouchableOpacity>
        ) : (
          <View style={styles.stepPill}>
            <Text style={styles.stepPillText}>Step 1 of 2</Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.skipBtn}
          onPress={handleSkip}
          disabled={saving}
          activeOpacity={0.75}
        >
          <Text style={styles.skipText}>Skip for later</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={typography.heroTitle}>Tell us about your studio</Text>
        <Text style={styles.subtitle}>
          Used on client proposals, invoices, and booking pages. You can edit this anytime.
        </Text>

        <Text style={styles.label}>Studio / Company Name</Text>
        <TextInput
          style={styles.input}
          placeholder="C.R Marx Photography"
          placeholderTextColor={colors.subtle}
          value={companyName}
          onChangeText={setCompanyName}
        />

        <Text style={styles.label}>Business Type</Text>
        <View style={styles.chipWrap}>
          {BUSINESS_TYPES.map((type) => (
            <TouchableOpacity
              key={type}
              style={[styles.chip, businessType === type && styles.chipActive]}
              onPress={() => setBusinessType(type)}
            >
              <Text style={[styles.chipText, businessType === type && styles.chipTextActive]}>
                {type}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Studio Location</Text>
        <TextInput
          style={styles.input}
          placeholder="Kingston, Jamaica"
          placeholderTextColor={colors.subtle}
          value={location}
          onChangeText={setLocation}
        />

        <Text style={styles.label}>Time Zone</Text>
        <TextInput
          style={styles.input}
          placeholder="America/Jamaica"
          placeholderTextColor={colors.subtle}
          value={timeZone}
          onChangeText={setTimeZone}
        />

        <Text style={styles.label}>Contact Email</Text>
        <TextInput
          style={styles.input}
          placeholder="hello@yourstudio.com"
          placeholderTextColor={colors.subtle}
          keyboardType="email-address"
          autoCapitalize="none"
          value={contactEmail}
          onChangeText={setContactEmail}
        />

        <Text style={styles.label}>Studio Phone / WhatsApp</Text>
        <TextInput
          style={styles.input}
          placeholder="+1 (876) 555-0199"
          placeholderTextColor={colors.subtle}
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />

        <Text style={styles.label}>Default Booking Currency</Text>
        <View style={styles.chipWrap}>
          {CURRENCIES.map((code) => (
            <TouchableOpacity
              key={code}
              style={[styles.currencyChip, currency === code && styles.chipActive]}
              onPress={() => setCurrency(code)}
            >
              <Text style={[styles.chipText, currency === code && styles.chipTextActive]}>
                {code}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Starting Base Rate (Optional)</Text>
        <TextInput
          style={styles.input}
          placeholder={`e.g. 1800 (${currency})`}
          placeholderTextColor={colors.subtle}
          keyboardType="numeric"
          value={baseRate}
          onChangeText={setBaseRate}
        />

        <TouchableOpacity
          style={[styles.primaryBtn, saving && styles.disabledBtn]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.primaryBtnText}>
              {fromWizard ? 'Save & Continue to Integrations' : 'Save Company Info'}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.mintSoft,
    borderWidth: 1,
    borderColor: colors.mintBorder,
  },
  stepPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mint,
  },
  skipBtn: {
    minHeight: touchTarget.minHeight,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.muted,
  },
  scroll: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl + 16,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.microLabel,
    marginBottom: 6,
    marginTop: spacing.lg,
  },
  input: {
    minHeight: touchTarget.minHeight + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md + 2,
    fontSize: 15,
    color: colors.ink,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  currencyChip: {
    minHeight: 40,
    minWidth: 64,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.mintSoft,
    borderColor: colors.mint,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkSecondary,
  },
  chipTextActive: {
    color: colors.mint,
  },
  primaryBtn: {
    marginTop: spacing.xxl,
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.65,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.white,
  },
});
