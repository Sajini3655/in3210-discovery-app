# Discovery App

IN3210 Assignment 2 starter for index 234204R.

## Run locally

From this folder, run:

```powershell
npm install
npm run typecheck
npm start
```

Use a device or emulator with an Expo client compatible with SDK 54.

## Current scope

Index 234204R maps to Sports and the offline-first twist. Discover loads
Premier League clubs from TheSportsDB's public V1 API. Tap a club to open its
details, or use the heart button to save it to Favourites.

The last successful list and independent snapshots of saved clubs are kept
in AsyncStorage. Expo Network drives the offline banner and triggers a
catalog refresh when connectivity returns. Club initials stand in for
remote badges when offline.

To check offline behaviour on a device, load Discover online and save a
club. Turn on airplane mode, restart the app, and check the banner, the
cached list, and the saved club's details. Restore connectivity and check
that the banner disappears and Discover refreshes.

Authentication, typed navigation, Redux Toolkit, and the assignment's
lint and test checks are still to be added.
