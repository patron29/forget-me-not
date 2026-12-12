# Security rules — todo-voice-app (Forget Me Not)

Client-only mobile app: no backend, no database, no server sessions. The
controls below are the repo's real ones; there are no rate limits,
redirect allowlists, webhooks, cron jobs, or security headers to audit
here — do not invent them.

## Data access and privilege split

- Storage is AsyncStorage on-device only (`reminders` key + subscription
  status key). No data leaves the device except Places API queries and
  RevenueCat billing calls.
- There is no auth system and no admin path. The only privilege split is
  free vs. premium via RevenueCat entitlement `premium`
  (`src/utils/SubscriptionContext.tsx`, `FREE_TIER_LIMITS`).
- Location data and reminders stay local (README Privacy & Data); gating
  is by OS permission (foreground/background location, notifications,
  microphone), declared in `app.json`.

## No secrets in the repo

- Never commit secrets or real `.env` values. Local secret file `.env`
  is gitignored; `.env.example` carries names only with placeholder values.
- Known env names (from `.env.example`): `EXPO_PUBLIC_GOOGLE_PLACES_API_KEY`,
  `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`,
  `EXPO_PUBLIC_ANDROID_CERT_SHA1` (optional, commented out).
- New env var: add the name (only) to `.env.example` and document it in
  `README.md` and `SKILLS.md` in the same change. For builds, register it
  via `eas env:create --environment production --name <NAME> --value <VALUE>`.
- `EXPO_PUBLIC_*` keys ship in the client bundle — treat them as public.
  The Places key MUST be app-restricted in Google Cloud Console: API
  restriction to "Places API (New)", application restriction to iOS bundle
  id `com.forgetmenot.app` and the Android package + release SHA-1, plus a
  daily quota cap as a spend backstop (README checklist).
- History warning: an earlier Places key was committed to this repo's
  history (`public/index.html`, removed in `cf404ff`). Treat it as public:
  rotate, don't reuse.
- `google-service-account.json` (EAS submit) is gitignored — never commit it.

## Billing integrity

- Products `premium_monthly` / `premium_yearly`, entitlement `premium`,
  default offering with both packages (README checklist). Without keys
  the paywall runs in demo mode and cannot charge anyone.
- Do not trust client-side premium flags for anything beyond UI gating;
  entitlement checks go through `react-native-purchases`.

## Permissions and store review

- Do not weaken the permission/background-location flows in
  `src/utils/ReminderContext.tsx` or the `app.json` declarations
  (`NSLocationAlwaysAndWhenInUseUsageDescription`, `UIBackgroundModes`
  location, Android `ACCESS_BACKGROUND_LOCATION` + foreground-service
  permissions). Store review depends on them.
- Google Play needs a background-location declaration (with demo video)
  and a Data Safety form; both stores need the privacy policy hosted at
  a public URL (`PRIVACY_POLICY.md`).

## PII care

- Reminders and locations are user PII on-device. Never log secrets,
  tokens, full reminder text with coordinates, or precise location
  traces. Log IDs and scopes, never PII blobs.
- No crash-reporting SDK is installed; if one is added, verify PII
  scrubbing before launch (README nice-to-have).
