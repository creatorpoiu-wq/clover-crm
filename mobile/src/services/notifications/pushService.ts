import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { cloverApi } from '../api/cloverApi';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export interface PushDeepLinkTarget {
  screen: 'Inbox' | 'Projects' | 'Galleries' | 'Home' | 'Settings';
  inquiryId?: number;
}

export async function registerForPushNotificationsAsync(): Promise<{
  token: string | null;
  status: 'granted' | 'denied' | 'simulator';
}> {
  if (!Device.isDevice) {
    return { token: null, status: 'simulator' };
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('clover-studio-alerts', {
      name: 'Studio Alerts & Inquiries',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 150, 200],
      lightColor: '#0F766E',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return { token: null, status: 'denied' };
  }

  const projectId =
    (process.env.EXPO_PUBLIC_EAS_PROJECT_ID || '').trim() ||
    Constants.expoConfig?.extra?.eas?.projectId;

  const tokenData = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined
  );
  const expoPushToken = tokenData.data;

  await cloverApi.registerPushToken({
    expoPushToken,
    platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'unknown',
    deviceName: Device.modelName || undefined,
  });

  return { token: expoPushToken, status: 'granted' };
}

/**
 * Maps an incoming push notification payload (new inquiry, signed contract, shoot reminder)
 * to a typed native screen target.
 */
export function parseNotificationDeepLink(
  data?: Record<string, unknown>
): PushDeepLinkTarget {
  const type = String(data?.type || '').toLowerCase();
  const inquiryId = data?.inquiryId ? Number(data.inquiryId) : undefined;

  if (type === 'inquiry' || type === 'message' || type === 'email' || inquiryId) {
    return { screen: 'Inbox', inquiryId };
  }
  if (type === 'contract' || type === 'proposal' || type === 'booking') {
    return { screen: 'Projects', inquiryId };
  }
  if (type === 'gallery') {
    return { screen: 'Galleries' };
  }
  return { screen: 'Home' };
}
