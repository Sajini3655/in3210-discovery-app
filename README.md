# Discovery App

IN3210 Assignment 2 for index 234204R.

The Touchline sign-in screen uses a [CC0 football photograph](https://commons.wikimedia.org/wiki/File:Adidas_soccer_ball_on_a_grass_pitch_(Unsplash).jpg)
by Peter Glaser. The Discover background uses a [CC0 night match photo](https://commons.wikimedia.org/wiki/File:Soccer_at_night_(Unsplash).jpg)
by Abigail Keenan. Both images are bundled with the app.

Use the appearance icon beside the sign-in heading or in the signed-in header
to choose Light, Dark, or System. The choice is saved on the device.

## Run locally

From this folder, run:

```powershell
npm install
npm run typecheck
npm run lint
npm test
npm start
```

Use Node.js 22.13 or later and Expo Go for SDK 58. For a physical iPhone,
sign in to the same Expo account in Expo Go and in the CLI with
`npx expo login` before starting the server. Keep your computer and phone
on the same Wi-Fi network and scan the terminal QR code.

## Current scope

Index 234204R maps to Sports and the offline-first twist. Discover derives
all 20 clubs from the free [OpenFootball 2026–27 Premier League fixture feed](https://github.com/openfootball/football.json/blob/master/2026-27/en.1.json).
The in-app club facts support stadium and location search and founding-year
sorting, including offline. Opening a club fetches its fuller profile from
TheSportsDB. The heart button saves the club to Favourites.

The Matchday tab brings the whole league schedule into one date selector.
It opens on today or the next matchday, displays kickoff times or full-time
scores, and can filter to matches involving saved clubs. From a club profile,
**Fixtures & results** opens Matchday on that club's schedule. **Show all
clubs** clears the filter.

The app uses OpenFootball fixtures and checks TheSportsDB for newer results
and kickoff changes in nearby matchdays. It saves fixtures and scores with the
catalogue for offline viewing after the first successful refresh. Kickoff
times are shown in UK time.

The Table tab uses [ESPN standings](https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings)
for all 20 clubs' positions, points and goal difference. Last-five form
comes from the [Open Matchday results feed](https://github.com/oladeeayo/open-matchday)
and reads left to right, oldest to newest. Favourites are highlighted using
the locally saved club IDs. After a successful sync the table is saved for
offline use and shows the snapshot timestamp.

The last successful list, its refresh time, and independent snapshots of saved
clubs are kept in AsyncStorage. Matchday shows when the schedule was saved
while offline. Expo Network drives the offline banner and triggers a
catalogue refresh when connectivity returns. A Feather shield stands in
for remote badges when offline.

To check offline behaviour on a device, load Discover and Table online and
save a club. Turn on airplane mode and reopen the app. Check the banner,
the saved club's details, the Matchday schedule and the highlighted league
table row. Reconnect to refresh the data.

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

The Jest tests cover search and sort, ID-based removal, and preservation
of catalogue and favourites data when a network or storage operation
fails.

## Screenshots

These screenshots show the original browser preview at a phone-sized viewport.
The Offline screenshot uses a simulated offline signal in the browser.

| Sign in | Discover | Club details |
| --- | --- | --- |
| <img src="docs/screenshots/sign-in.jpg" alt="Sign-in form" width="230"> | <img src="docs/screenshots/discover.jpg" alt="Premier League club catalogue" width="230"> | <img src="docs/screenshots/details.jpg" alt="Arsenal club details" width="230"> |

| Favourites | Offline |
| --- | --- |
| <img src="docs/screenshots/favourites.jpg" alt="Arsenal saved in Favourites" width="230"> | <img src="docs/screenshots/offline.jpg" alt="Offline banner above the saved club catalogue" width="230"> |
