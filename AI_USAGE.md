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
- The first setup used Expo SDK 54. My iPhone reported that its Expo Go
  supported SDK 58, so I used Copilot to help update the local project
  and align the Expo and React Native dependencies. I verified the change
  by opening the project on my iPhone and checking the offline banner.
