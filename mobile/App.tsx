import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AuthProvider } from './src/store/AuthContext';
import { StudioDataProvider } from './src/store/StudioDataContext';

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
