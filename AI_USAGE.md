# AI usage

Codex helped scaffold the Expo project, compare colour palettes, integrate
TheSportsDB and DummyJSON, and implement the offline catalog, favourites,
navigation, and tests.

## Changes made during review

- I chose Olive Bronze from the generated palette options. The mockup used
  sample homeware, so we changed the app to football clubs after checking
  my index against the assignment brief.
- The initial favourites screen resolved saved IDs against the current
  list. During the offline-first implementation, this changed to storing
  independent club snapshots so a saved club remains available when the
  API list changes or the device is offline.
- The later offline-first review added background detail caching for
  favourites. Adding a favourite online now starts a non-blocking, deduplicated
  club-detail fetch; favourites added offline are retained and backfilled when
  connectivity returns. Startup and reconnection prefetch only incomplete
  favourite profiles, with bounded concurrency and existing fallback protection.
- The first setup used Expo SDK 54. My iPhone reported that its Expo Go
  supported SDK 58, so I used Copilot to help update the local project
  and align the Expo and React Native dependencies. I verified the change
  by opening the project on my iPhone and checking the offline banner.
- Human verification included choosing the sports domain and checking the
  app on an iPhone. I subsequently tested the final implementation on my iPhone, including the
  authentication layout and native-device functionality. Browser screenshots
  and automated tests remain separate from this manual device verification.
