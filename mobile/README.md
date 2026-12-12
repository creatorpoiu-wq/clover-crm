# Clover Native Mobile App (Expo + React Native + TypeScript)

True native iOS & Android mobile companion for **Clover** connecting directly to Clover's REST backend APIs (no WebView shell) with one-handed thumb ergonomics, skippable progressive onboarding, offline caching, and push notifications.

## Setup & Run Locally

1. Install mobile dependencies:
   ```bash
   cd mobile
   npm install
   ```
2. Configure environment variables (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Fill in `EXPO_PUBLIC_CLOVER_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. Start Expo:
   ```bash
   npm run ios       # iOS Simulator
   npm run android   # Android Emulator
   npm start         # Expo Go / Dev Client QR
   ```

## Architecture
- `src/navigation/` — Typed Auth, Onboarding, 5-Tab Bottom Bar (`Home`, `Inbox`, `Projects`, `Galleries`, `More`), detail modals, and push notification deep-linking.
- `src/screens/` — Auth (`Login`, `SignUp`), Skippable Setup Wizard (`CompanyInfoStep`, `IntegrationsStep`), and core mobile workflows (`Home`, `Inbox` + `ThreadDetail`, `Projects` + `ProjectDetail`, `Galleries`, `More` + `Contacts` + `Finance` + `Settings`).
- `src/components/` — `SetupChecklistCard`, `QuickActionSheet` (`+`), `OfflineBanner`, `StatusBadge`, `ScreenContainer`, `EmptyState`.
- `src/services/api/` — Supabase Auth (`expo-secure-store`), typed HTTP client injecting Bearer tokens, and Clover API service methods.
- `src/services/storage/` — Chunk-safe `expo-secure-store` Keychain/Keystore adapter + `AsyncStorage` offline cache.
- `src/services/notifications/` — Expo Notifications / APNs registration (`/api/mobile/push-token`) and tap deep-linking.
- `src/store/` & `src/hooks/` — `AuthContext`, `StudioDataContext`, and `useSetupChecklist`.
