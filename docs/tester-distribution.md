# Tester distribution plan (draft: nothing built, submitted, published or deployed)

Reworked from PR #45 on current `dev` (SDK 58). v1 decisions (RBChedda, Nov 17 2026): launch **free with the paywall hidden**, **iPhone only**. So this plan covers iPhone testers through TestFlight only; the Android APK route from #45 is dropped for v1.

Scope: a small **friends-and-family pre-beta**, not public recruiting. Goal: one unlisted link, sent directly to invited people, that takes them to the TestFlight public link.

This sits alongside `docs/release.md` (the App Store release checklist) and `docs/launch/publish-checklist.md` (pages Joshua must publish). Those stay the source of truth for dates and accounts; this doc only covers getting builds to testers.

## Which build goes where

| EAS profile | `distribution` | What it produces on iOS | Use for testers? |
|---|---|---|---|
| `development` | `internal` | Dev client for the iOS simulator | No (developers only) |
| `preview` | `internal` | **Ad hoc** build: installs from an EAS install link, but **only on iPhones whose UDID was registered** (`eas device:create`) before the build. Adding a tester means registering the device and building again. | Only for a handful of people you can register yourself |
| `production` | `store` (set explicitly here) | Store build, uploaded with `eas submit`, then distributed through **TestFlight** | **Yes, the tester path** |

Expo's "internal distribution" and TestFlight "internal testing" are different things. TestFlight only accepts store builds, i.e. the `production` profile.

TestFlight has two kinds of testers:
- **Internal testing:** up to 100 people on your App Store Connect team. Available once the build finishes processing, no Beta App Review. Best for the first few testers.
- **External testing / public link:** anyone with the link, no App Store Connect account needed. The first build of each version needs **Beta App Review**. Set a tester limit (e.g. 10–25) on the public link in App Store Connect to keep it small.

Build commands (not run; each needs RBChedda's go-ahead):
- `eas build -p ios --profile production`
- `eas submit -p ios --profile production`
- Optional, ad hoc only: `eas device:create` then `eas build -p ios --profile preview`

Guards and config:
- `production` must never set `EXPO_PUBLIC_FIELDTEST_UNLOCK`. The M2 guard (`cd app && npm run check:eas`) runs before every EAS build (`eas-build-pre-install`).
- Leave `EXPO_PUBLIC_FLAG_PAYWALL` unset so v1 stays free.
- Versions: `version` 1.0.0. Build numbers are owned by EAS (`appVersionSource: remote` + `autoIncrement`), so no local `buildNumber` is set.
- Runtime: top-level `runtimeVersion` is `exposdk:58.0.0` (SDK 58).
- Photos ship in v1, and expo-image-picker is a native module, so the first TestFlight build must be a **new EAS build**, not an OTA update.
- Don't submit a build whose log shows the `[birdbrain] ... TODO_PUBLISH placeholder links` warning (`docs/launch/publish-checklist.md`).

## Invite page (minimal, unlisted, draft)

`docs/invite/index.html` is a static iPhone-only page meant for a static host (e.g. GitHub Pages). **Not deployed.** It has `noindex, nofollow` meta, and `docs/invite/robots.txt` disallows everything. Nothing links to it; the URL is only sent directly to invitees. robots.txt only counts at the site root, so under a subpath (a Pages project site) the meta tag is what keeps it out of search.

Steps on the page: install TestFlight, tap **Join on TestFlight** (`TESTFLIGHT_PUBLIC_LINK` placeholder), then send feedback with a screenshot → **Share Beta Feedback**. The Android section and the user-agent switching from #45 are removed because v1 is iPhone only.

## Checklist: needed from RBChedda

Items already tracked in `docs/release.md` are marked (release.md).

1. [ ] **Apple Developer Program** membership active, and which Apple ID / team to use (release.md)
2. [ ] **Confirm the bundle id** `com.rbchedda.birdbrain` before the App Store Connect record; it can't change afterwards (release.md)
3. [ ] **App Store Connect app record** (name, SKU, primary language, bundle id) (release.md)
4. [ ] **Tester list:** who to invite, and their emails for TestFlight email invites; decide internal (App Store Connect team) vs external/public link
5. [ ] **TestFlight public link tester limit** set to 10–25, if using the public link
6. [ ] **Beta App Review** passed for the first build (needed before external testing / the public link works)
7. [ ] **EAS submit credentials:** App Store Connect API key uploaded to EAS, plus `ascAppId` in `submit.production` (release.md)
8. [ ] **Hosted Supabase Auth redirect URLs** `birdbrain://**` (and `exp://**`) so magic-link sign-in returns to TestFlight builds (release.md; hosted change, needs Joshua's yes)
9. [ ] **Privacy policy URL**, **support URL** and **support inbox** published and set as EAS env vars (TestFlight external testing needs a privacy policy) (`docs/launch/publish-checklist.md`)
10. [ ] **TestFlight test information:** feedback email, beta description, "what to test", review contact, demo sign-in if review needs one
11. [ ] **Approve builds and submission:** a human starts `eas build` / `eas submit`
12. [ ] **Approve where the invite page is hosted**, if it's used at all (the TestFlight public link alone may be enough)
