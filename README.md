# Forget Me Not

A location-based reminder app that sends you notifications when you arrive at specific places. Never forget to buy something or do a task when you're at the right location!

## Concept

**Forget Me Not** helps you remember tasks at the perfect moment - when you're at the right place. Set a reminder like "Buy BPO" at CVS, and the app will automatically notify you when you arrive at that location.

### Example Use Cases

- 🏪 "Buy milk" when at the grocery store
- 💊 "Pick up prescription" at the pharmacy
- 📬 "Mail package" at the post office
- ⚽ "Return library books" at the library
- 🏋️ "Bring water bottle" at the gym
- 🏢 "Submit expense report" at work

## Features

- **Location-Based Reminders**: Set reminders tied to specific locations
- **Automatic Geofencing**: Get notified when you enter the location radius
- **Voice & Text Input**: Add reminders using voice commands or text
- **Current Location Detection**: Quickly select your current location
- **Fixed 100 m Radius**: Get notified when you arrive within 100 meters of the place
- **Location Groups**: View all reminders organized by location
- **History Tracking**: See completed reminders with timestamps
- **Text-to-Speech**: Listen to your reminders read aloud
- **Background Location Tracking**: Works even when the app is closed
- **Persistent Storage**: All reminders are saved locally

## How It Works

1. **Create a Reminder**: Enter what you need to remember (e.g., "Buy BPO")
2. **Select Location**: Choose the place where you want to be reminded (e.g., "CVS Pharmacy")
3. **Arrive**: The app watches a fixed 100-meter radius around the place
4. **Get Notified**: When you arrive at the location, you'll receive a notification
5. **Mark Complete**: Check off the reminder when done

## Screens

### Reminders Tab
- View all active location-based reminders
- Add new reminders with voice or text input
- See location names and addresses for each reminder
- Tap a reminder to edit it, change its place, hear it or delete it
- Track how many times a reminder has been triggered

### Done Tab
- View completed reminders
- Filter by time period (All, Today, 7 days, 30 days)
- Put a reminder back, or delete them all

### Places Tab
- View active reminders grouped by place
- Quickly access all reminders for a specific place

## Tech Stack

- **React Native** 0.88.1
- **Expo** SDK 58 (dev client build, `expo-dev-client`)
- **Expo Location** - Geolocation and geofencing
- **Expo Notifications** - Local push notifications
- **Expo Task Manager** - Background location tracking
- **React Navigation** - Bottom tabs + native stack navigation
- **AsyncStorage** - Local data persistence
- **Expo Speech** - Text-to-speech functionality
- **Expo Speech Recognition** - Voice input
- **RevenueCat** (`react-native-purchases`) - Premium subscriptions (demo mode until SDK keys are set)
- **NativeWind + Tailwind CSS** - Styling
- **Google Places API (New, v1)** - Business / location search

## Getting Started

### Prerequisites

- Node.js v20.19 or higher (Expo SDK 58 requirement)
- npm
- Expo CLI (via `npx expo`)
- A development build (`expo-dev-client`) — the app uses background location and native modules, so it does not run fully in Expo Go

### Installation

```bash
# Install dependencies
npm ci

# Copy the env template and fill in your keys (see `.env.example`)
cp .env.example .env

# Start the development server
npm start

# Run on specific platform
npm run ios        # iOS simulator
npm run android    # Android emulator
npm run web        # Web browser (limited functionality)
```

### Tests and typecheck

```bash
npm test           # Jest — 10 suites, 68 tests
npm run typecheck  # tsc --noEmit
```

AI coding assistants start at [SKILLS.md](SKILLS.md).
[CONTRIBUTING.md](CONTRIBUTING.md) lists every check a change must pass.

### Permissions Required

The app asks for these when the first reminder is saved, after explaining why:

- **Location (Foreground)**: To detect your current location when adding reminders
- **Location (Background)**: To track location and send notifications when you arrive at reminder locations
- **Notifications**: To send you reminders when you reach a location

## Project Structure

```
forget-me-not/
├── src/
│   ├── components/
│   │   ├── ReminderItem.tsx       # Individual reminder component
│   │   ├── VoiceInput.tsx         # Voice recording button
│   │   ├── LocationPicker.tsx     # Location selection modal
│   │   ├── DialogHost.tsx         # Shows Alert.alert in the browser
│   │   ├── PremiumBadge.tsx       # Premium / lock badges
│   │   ├── ErrorBoundary.tsx      # Crash boundary
│   │   └── ui/                    # Shared themed primitives (Card, buttons, …)
│   ├── screens/
│   │   ├── ReminderListScreen.tsx     # Main reminders view
│   │   ├── ReminderHistoryScreen.tsx  # Completed reminders
│   │   ├── LocationsScreen.tsx        # Location groups view
│   │   ├── SettingsScreen.tsx         # Settings, incl. support + rate links
│   │   ├── PaywallScreen.tsx          # RevenueCat paywall
│   │   ├── TermsScreen.tsx            # Terms of service
│   │   └── PrivacyScreen.tsx          # Privacy policy (in-app copy)
│   ├── services/
│   │   └── placesService.ts       # Google Places API (New, v1) client
│   ├── utils/
│   │   ├── ReminderContext.tsx    # Global state & geofencing
│   │   ├── SubscriptionContext.tsx# RevenueCat subscription state
│   │   ├── ThemeContext.tsx       # Light/dark theme + design tokens
│   │   └── geofencing.ts          # Distance / throttle helpers
│   ├── navigation.ts              # Root stack param list
│   └── types.ts                   # Shared domain types
├── __tests__/                     # Jest suites (10 files, 68 tests)
├── assets/                        # App icons and images
├── App.js                         # Root component (tabs + stack)
├── app.json                       # Expo configuration
├── eas.json                       # EAS build/submit profiles
└── package.json                   # Dependencies
```

## How Geofencing Works

The app uses Expo Location's geofencing capabilities to monitor your location in the background:

1. **Background Tracking**: The app tracks your location even when closed (with permission)
2. **Radius Detection**: Calculates distance to each reminder location using the Haversine formula
3. **Notification Trigger**: Sends a notification when you're within the specified radius
4. **Battery Optimized**: Uses balanced accuracy to minimize battery drain

## Limitations

- **Web Version**: Location tracking and notifications have limited functionality in web browsers
- **Battery Usage**: Background location tracking can impact battery life
- **iOS Background Restrictions**: iOS has strict rules about background location tracking
- **Android Doze Mode**: Android's battery optimization may limit background tracking

## Privacy & Data

- Reminders are stored locally on your device; there is no account and no server of ours
- Searching for a place sends the search text to Google Places, together with your
  position when you have used "Use where I am now"
- Chain reminders send the business name and your position to Google Places to find
  branches nearby
- "Directions" opens Google Maps with the coordinates of the place
- Subscriptions are handled by RevenueCat and the app store
- Location tracking only occurs for active reminders
- You can disable location permissions at any time

## Future Enhancements

- [ ] Smart location suggestions based on history
- [ ] Recurring reminders for frequent locations
- [ ] Categories and tags for reminders
- [ ] Map view showing all reminder locations
- [ ] Share locations with others
- [ ] Cloud sync across devices
- [ ] Smart notifications (don't alert if recently triggered)
- [ ] Integration with calendar events
- [ ] Popular places database (e.g., major retail chains)
- [ ] Voice recognition for hands-free reminder creation

## Troubleshooting

### Notifications Not Working

1. Check that notification permissions are enabled
2. Ensure background location permission is granted
3. On iOS, make sure "Always Allow" location access is selected
4. Check that the app isn't being killed by battery optimization

### Location Not Updating

1. Verify location permissions are granted
2. Check that location services are enabled on your device
3. Make sure you came within 100 meters of the saved place
4. Ensure the app has background location permission

## Production Release Checklist

The code and build config are release-ready, but these steps need accounts or
store listings only a human can set up:

### Secrets & API keys

- [ ] **Rotate the Google Places API key.** An earlier key was committed to
      this repo's history (`public/index.html`, removed in `cf404ff`). Treat
      it as public: delete or regenerate it in Google Cloud Console, then put
      the new key in `.env` and in EAS env vars.
- [ ] **Restrict the Places key** in Google Cloud Console: API restriction to
      "Places API (New)", application restriction to iOS bundle id
      `com.forgetmenot.app` (the app already sends the required
      identification headers) and, for Android, the package name + release
      signing SHA-1 (also set `EXPO_PUBLIC_ANDROID_CERT_SHA1`). Set a daily
      quota cap as a spend backstop.
- [ ] **Create a RevenueCat project** with products `premium_monthly` /
      `premium_yearly`, an entitlement named `premium`, and a default
      offering containing both packages. Set `EXPO_PUBLIC_REVENUECAT_IOS_KEY`
      and `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` in `.env` and EAS env vars —
      without them the paywall runs in demo mode and cannot charge anyone.
- [ ] For each secret, register it for builds:
      `eas env:create --environment production --name <NAME> --value <VALUE>`

### Store listings

- [x] **Host the privacy policy** (`PRIVACY_POLICY.md`) at a public URL — live at https://muse.ai/s/forget-me-not-privacy-policy-xcxh6xk1vbijxcg/5tXKm0chDeBsFEDN6O9G1y5ihqeFIz-PV9auPT5_Ftw
- [ ] **Google Play**: complete the background-location declaration (include a
      short video of the reminder flow) and the Data Safety form.
- [ ] **App Store**: after the listing exists, put the numeric App Store ID in
      `IOS_APP_STORE_ID` (`src/screens/SettingsScreen.tsx`) so the iOS "Rate
      the App" row appears. Expect review questions about background location;
      the reviewer notes should explain the geofenced-reminder use case.
- [x] **Notification icon (Android)**: white-on-transparent ~96×96 PNG at `assets/notification-icon.png`, wired to the `expo-notifications` plugin `icon` in `app.json`.
- [ ] Verify the support address `support@forgetmenot.app` (or change
      `SUPPORT_EMAIL` in `src/screens/SettingsScreen.tsx`).

### Building & submitting

```bash
eas build --profile production --platform all
eas submit --platform android   # uses ./google-service-account.json (gitignored)
eas submit --platform ios       # prompts for Apple credentials on first run
```

`production` builds auto-increment the Android `versionCode`; bump the
user-facing `version` in `app.json` manually per release.

### Nice-to-have before launch

- [ ] Add a crash-reporting SDK (e.g. `@sentry/react-native`) — crashes are
      currently only visible in local device logs.

## License

MIT

## Acknowledgments

Built with Claude Code

---

**Forget Me Not** - Because your phone knows where you are, so your reminders should too.
