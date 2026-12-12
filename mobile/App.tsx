import React from 'react';
import * as ExpoSplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AuthProvider } from './src/store/AuthContext';
import { StudioDataProvider } from './src/store/StudioDataContext';

// Keep native mint-green launch screen visible until our matching React SplashScreen mounts
void ExpoSplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StudioDataProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </StudioDataProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
