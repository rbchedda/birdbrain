# Release checklist: App Store submission, target **Mon Dec 21, 2026**

Owner: RBChedda. Tick these off in order. Anything that creates an Expo or Apple resource is done by a human, on purpose.

## Now → Nov 20: accounts and identifiers
- [ ] Apple Developer Program membership active (Organization if publishing as a company).
- [ ] **Confirm the bundle id.** `app.config.ts` uses the placeholder `com.rbchedda.birdbrain` (override: `BIRDBRAIN_IOS_BUNDLE_ID`). It can't change after the first App Store Connect record.
- [ ] `eas init` to link or create the EAS project (adds `extra.eas.projectId` to the app config). Commit that id.
- [ ] Create the App Store Connect app record (name "BirdBrain", primary language, bundle id, SKU).
- [ ] `eas credentials`: distribution certificate and provisioning profile (let EAS manage them).
- [ ] `EXPO_TOKEN` goes only in CI secrets and local env. Never commit it.

- [ ] **Android package.** `android.package` reuses the same placeholder (`com.rbchedda.birdbrain`, same override). Fine for now; confirm before the first Play Console listing, since it can't change after that either.
- [ ] **Hosted Supabase Auth redirect URLs.** In the Supabase dashboard → Authentication → URL Configuration, add `birdbrain://**` and `exp://**` to Redirect URLs (they're empty on the hosted project; the dev token lacks `auth_config_write`, so this is a manual step). Needed for magic-link / OAuth returns in TestFlight builds.

## Feature flags (set per profile in `eas.json` → `build.<profile>.env`; production leaves `EXPO_PUBLIC_PURCHASES_PROVIDER` unset → Unavailable until RevenueCat, and a test enforces it never says mock)
- **v1 launches free (RBChedda, Nov 17 2026):** leave `EXPO_PUBLIC_FLAG_PAYWALL` unset in every EAS profile. With it off every feature is free, no paywall/pass copy shows, and no purchase provider is created. The RevenueCat items below are for a later paid release.
- [ ] `EXPO_PUBLIC_PURCHASES_PROVIDER=revenuecat` for production once RevenueCat exists (BLOCKED: no account). Set `EXPO_PUBLIC_REVENUECAT_IOS_KEY` (public SDK key) as an EAS env var.
- [ ] RevenueCat: products `weekend_pass` (non-renewing) and `season_pass_yearly` (auto-renew + intro offer) created in App Store Connect and attached to the `pro` entitlement. Paid Apps agreement, tax and banking done.
- [ ] `EXPO_PUBLIC_FLAG_APPLE_SIGN_IN=1` only after the Apple sign-in capability is on for the bundle id **and** the Supabase Apple provider is configured. If any third-party sign-in ships, Guideline 4.8 requires Apple sign-in too.
- [ ] Supabase: production URL and anon/publishable key only. **The service_role key never goes in the app.** `noServiceRole.test.ts` enforces this.

## Dec 1 → Dec 14: TestFlight
- [ ] `npm test`, `cd app && npm run typecheck`, `npx expo export --platform all` are green on `dev`.
- [ ] `eas build --profile preview --platform ios`, then install on internal testers' devices.
- [ ] `eas build --profile production --platform ios`. The build number auto-increments (`appVersionSource: remote` + `autoIncrement`).
- [ ] `eas submit --profile production --platform ios`, then TestFlight internal group, then external group (beta review).
- [ ] Tester invites and the unlisted invite page draft: see `docs/tester-distribution.md`. On iOS the `preview` profile is an ad hoc (UDID-registered) build; TestFlight needs the `production` (store) profile.
- [ ] Device pass:
  - [ ] sign up / sign in / "Not now" guest flow
  - [ ] first saved hunt is held and saves after sign-in
  - [ ] map and terrain
  - [ ] location prompt text
  - [ ] photo and camera prompt text (both say "Photos are shared as uploaded"; no microphone prompt; no location prompt from photos)
  - [ ] post photo: camera + library, preview/remove, shows on the card for the author right away and for others only after the delay
  - [ ] diary photos: add/remove up to 6 on new and edit, saved offline then uploaded on reconnect, shown on the entry and after a reinstall restore
  - [ ] HEIC from the library arrives as JPEG; a large photo stays under 10 MB
  - [ ] purchase, restore and sandbox renewals
  - [ ] delete account
  - [ ] offline Hunt Log

## Dec 14 → Dec 21: store listing and submission
- [ ] Screenshots (6.9" and 6.5" iPhone; v1 is iPhone only, `supportsTablet: false`), app icon 1024², subtitle, keywords, description, support URL.
- [ ] Privacy Policy, Terms, support URL and support inbox live and set as EAS env vars (`docs/launch/publish-checklist.md`). Privacy "nutrition label": location (app functionality, not tracking), account info, user content (posts/diary) **including "Photos or Videos"** (User Content → Photos or Videos: app functionality, linked to the user, not used for tracking; v1 posts and diary entries carry photos). No purchases while the v1 paywall is hidden.
- [ ] Age rating questionnaire (hunting: realistic violence "none"; check the weapons references answer).
- [ ] Export compliance: `usesNonExemptEncryption: false` is set (HTTPS only).
- [ ] Review notes: a demo account. v1 has no in-app purchases (paywall flag off), so there is no paywall to describe.
- [ ] Account deletion is reachable in-app (Guideline 5.1.1(v)).
- [ ] Subscription disclosure on the paywall (3.1.2): already covered by tests (paid release only; hidden in v1).
- [ ] Submit for review by **Dec 21**. Apple's holiday slowdown is usually about Dec 22–27, so submit early.

## Permission strings

- Location (When In Use only) via the `expo-location` plugin in app.json: "BirdBrain shows where you are on the map so you can see which land you're on."
- Photos (v1) via the `expo-image-picker` plugin in app.json:
  - `NSPhotoLibraryUsageDescription`: "BirdBrain uses your photo library so you can add a picture to a post or your private hunt diary. Photos are shared as uploaded, so crop out anything you don't want seen."
  - `NSCameraUsageDescription`: "BirdBrain uses the camera so you can take a picture for a post or your private hunt diary. Photos are shared as uploaded, so crop out anything you don't want seen."
  - `microphonePermission: false` (no `NSMicrophoneUsageDescription`, Android `RECORD_AUDIO` removed). Photos never request location.
  - **expo-image-picker is a native module: it needs a new EAS build.** An OTA update (`eas update`) to an older binary won't have it. It is in Expo Go, so dev in Expo Go still works.
- Don't add `NSLocationAlwaysAndWhenInUseUsageDescription` or `NSPhotoLibraryAddUsageDescription` unless a feature really needs background location or saving to the library.

## Not possible from the Linux dev box
- iOS builds (`eas build --local` for iOS) need macOS + Xcode. Use EAS cloud builds (a human starts them) or a Mac.
