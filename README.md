# Discovery App

IN3210 Assignment 2 starter for index 234204R.

## Run locally

From this folder, run:

```powershell
npm install
npm run typecheck
npm run lint
npm test
npm start
```

This branch uses Expo SDK 58. Use Node.js 22.13 or later and
an Expo Go build that supports SDK 58.

### iPhone with Expo Go

Sign in to the same Expo account in Expo Go on your iPhone and in the
CLI on your PC. Connect both devices to the same Wi-Fi, then run:

```powershell
npx expo login
npm run iphone
```

Scan the development server's QR with the iPhone Camera app and select
the Expo Go prompt. The `main` branch targets SDK 54 for existing test setups.

## Current scope

Index 234204R maps to Sports and the offline-first twist. Discover loads
Premier League clubs from TheSportsDB's public V1 API. Tap a club to open its
details, or use the heart button to save it to Favourites.

The last successful list and independent snapshots of saved clubs are kept
in AsyncStorage. Expo Network drives the offline banner and triggers a
catalog refresh when connectivity returns. A Feather shield stands in
for remote badges when offline.

To check offline behaviour on a device, load Discover online and save a
club. Turn on airplane mode, restart the app, and check the banner, the
cached list, and the saved club's details. Restore connectivity and check
that the banner disappears and Discover refreshes.

Select **Fill in demo credentials** on the sign-in screen to try the
DummyJSON demo account. Registration uses DummyJSON's simulated user
endpoint. The service does not keep newly registered accounts, so use a
pre-existing demo account for sign-in.

Expo SecureStore keeps the mobile session in Keychain or Keystore. Browser
sessions live in memory and require sign-in again after a reload. To open
the browser preview locally, run `npm run web`.

## Architecture

- `App.tsx` provides the typed React Navigation stack and bottom tabs.
- `features/auth` holds the sign-in and registration screen and session storage.
- `features/teams` contains API requests, team screens, and Redux state and thunks.
- `store.ts` exposes the typed Redux hooks. `theme.ts` defines colours, typography and spacing.

## Key decisions

- Redux Toolkit thunks coordinate API and AsyncStorage calls. The reducer keeps the last successful list visible when a refresh fails and applies favourite changes only after storage succeeds.
- The details route receives a team ID. It requests current details and uses the cached club or saved snapshot while offline.
- Favourites are stored independently of the last catalog response so a club remains saved when it falls out of that list.

The Jest tests cover ID-based removal and preservation of catalog and
favourites data when a network or storage operation fails.
