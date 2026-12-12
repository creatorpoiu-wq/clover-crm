import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import * as ExpoSplashScreen from 'expo-splash-screen';
import {
  createNavigationContainerRef,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Notifications from 'expo-notifications';
import { Ionicons } from '@expo/vector-icons';
import { QuickActionSheet } from '../components/QuickActionSheet';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { SignUpScreen } from '../screens/auth/SignUpScreen';
import { SplashScreen } from '../screens/auth/SplashScreen';
import { GalleriesScreen } from '../screens/galleries/GalleriesScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { InboxScreen } from '../screens/inbox/InboxScreen';
import { ThreadDetailScreen } from '../screens/inbox/ThreadDetailScreen';
import { ContactsScreen } from '../screens/more/ContactsScreen';
import { FinanceScreen } from '../screens/more/FinanceScreen';
import { MoreScreen } from '../screens/more/MoreScreen';
import { SettingsScreen } from '../screens/more/SettingsScreen';
import { CompanyInfoStepScreen } from '../screens/onboarding/CompanyInfoStepScreen';
import { IntegrationsStepScreen } from '../screens/onboarding/IntegrationsStepScreen';
import { ProjectDetailScreen } from '../screens/projects/ProjectDetailScreen';
import { ProjectsScreen } from '../screens/projects/ProjectsScreen';
import { parseNotificationDeepLink } from '../services/notifications/pushService';
import { useAuth } from '../store/AuthContext';
import { useStudioData } from '../store/StudioDataContext';
import { colors, spacing, touchTarget } from '../theme/tokens';
import { AuthStackParamList, MainTabParamList, RootStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

const CloverNavTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.canvas,
    card: colors.surface,
    text: colors.ink,
    border: colors.border,
    primary: colors.mint,
  },
};

const MainTabsNavigator: React.FC<{ onOpenQuickAction: () => void }> = ({
  onOpenQuickAction,
}) => {
  return (
    <View style={styles.flex}>
      <Tabs.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: colors.mint,
          tabBarInactiveTintColor: colors.subtle,
          tabBarStyle: styles.tabBar,
          tabBarItemStyle: styles.tabItem,
          tabBarLabelStyle: styles.tabLabel,
          tabBarIcon: ({ color, size, focused }) => {
            let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
            if (route.name === 'HomeTab') iconName = focused ? 'home' : 'home-outline';
            else if (route.name === 'InboxTab')
              iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
            else if (route.name === 'ProjectsTab')
              iconName = focused ? 'briefcase' : 'briefcase-outline';
            else if (route.name === 'GalleriesTab')
              iconName = focused ? 'images' : 'images-outline';
            else if (route.name === 'MoreTab')
              iconName = focused ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal-circle-outline';
            return <Ionicons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tabs.Screen name="HomeTab" options={{ title: 'Home' }}>
          {() => <HomeScreen onOpenQuickAction={onOpenQuickAction} />}
        </Tabs.Screen>
        <Tabs.Screen name="InboxTab" component={InboxScreen} options={{ title: 'Inbox' }} />
        <Tabs.Screen name="ProjectsTab" component={ProjectsScreen} options={{ title: 'Projects' }} />
        <Tabs.Screen
          name="GalleriesTab"
          component={GalleriesScreen}
          options={{ title: 'Galleries' }}
        />
        <Tabs.Screen name="MoreTab" component={MoreScreen} options={{ title: 'More' }} />
      </Tabs.Navigator>

      {/* Thumb-friendly floating Quick Action (+) button above the bottom tab bar */}
      <TouchableOpacity
        style={styles.fab}
        onPress={onOpenQuickAction}
        activeOpacity={0.85}
        accessibilityLabel="New studio action"
      >
        <Ionicons name="add" size={26} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
};

export const RootNavigator: React.FC = () => {
  const { user, isHydrating, needsOnboardingWizard } = useAuth();
  const { inquiries } = useStudioData();
  const [quickSheetVisible, setQuickSheetVisible] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);

  // Release native launch screen once our matching #35885B SplashScreen is mounted (zero white flash)
  const handleRootLayout = useCallback(() => {
    void ExpoSplashScreen.hideAsync().catch(() => {});
  }, []);

  // Wire up push notification tap deep-linking into exact screens
  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      if (!navigationRef.isReady()) return;
      const target = parseNotificationDeepLink(
        response.notification.request.content.data as Record<string, unknown> | undefined
      );
      if (target.inquiryId) {
        const match = inquiries.find((i) => i.Inquiry_ID === target.inquiryId);
        if (match) {
          navigationRef.navigate('ThreadDetail', { inquiry: match });
          return;
        }
      }
      if (target.screen === 'Inbox') {
        navigationRef.navigate('MainTabs', { screen: 'InboxTab' });
      } else if (target.screen === 'Projects') {
        navigationRef.navigate('MainTabs', { screen: 'ProjectsTab' });
      } else if (target.screen === 'Galleries') {
        navigationRef.navigate('MainTabs', { screen: 'GalleriesTab' });
      } else {
        navigationRef.navigate('MainTabs', { screen: 'HomeTab' });
      }
    });

    return () => subscription.remove();
  }, [inquiries]);

  return (
    <View style={styles.rootWrap} onLayout={handleRootLayout}>
      {!isHydrating ? (
        <NavigationContainer ref={navigationRef} theme={CloverNavTheme}>
          {!user ? (
            <AuthStack.Navigator
              screenOptions={{ headerShown: false, animation: 'fade' }}
            >
              <AuthStack.Screen name="Login" component={LoginScreen} />
              <AuthStack.Screen name="SignUp" component={SignUpScreen} />
            </AuthStack.Navigator>
          ) : (
            <>
              <RootStack.Navigator
                initialRouteName={needsOnboardingWizard ? 'CompanyInfo' : 'MainTabs'}
                screenOptions={{ headerShown: false }}
              >
                <RootStack.Screen name="MainTabs">
                  {() => (
                    <MainTabsNavigator onOpenQuickAction={() => setQuickSheetVisible(true)} />
                  )}
                </RootStack.Screen>
                <RootStack.Screen
                  name="CompanyInfo"
                  component={CompanyInfoStepScreen}
                  initialParams={{ fromWizard: needsOnboardingWizard }}
                />
                <RootStack.Screen name="Integrations" component={IntegrationsStepScreen} />
                <RootStack.Screen name="ThreadDetail" component={ThreadDetailScreen} />
                <RootStack.Screen name="ProjectDetail" component={ProjectDetailScreen} />
                <RootStack.Screen name="Contacts" component={ContactsScreen} />
                <RootStack.Screen name="Finance" component={FinanceScreen} />
                <RootStack.Screen name="Settings" component={SettingsScreen} />
              </RootStack.Navigator>

              <QuickActionSheet
                visible={quickSheetVisible}
                onClose={() => setQuickSheetVisible(false)}
              />
            </>
          )}
        </NavigationContainer>
      ) : null}

      {splashVisible ? (
        <SplashScreen
          isReady={!isHydrating}
          onFadeComplete={() => setSplashVisible(false)}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  rootWrap: {
    flex: 1,
    backgroundColor: colors.splashBg,
  },
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    minHeight: 62,
    paddingTop: 6,
    paddingBottom: 8,
  },
  tabItem: {
    minHeight: touchTarget.minHeight,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: 84,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
});
