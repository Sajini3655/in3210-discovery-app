# Touchline

Touchline is a football discovery app for **IN3210 Mobile Applications
Development, Assignment 2**.

| Assignment detail | Value |
| --- | --- |
| Student index | 234204R |
| Domain | Sports |
| Compulsory twist | Offline-first club catalogue and saved data |
| Selected bonus | Persistent light/dark mode |

The app helps fans discover Premier League clubs, view club details and
fixtures, follow the league table, and keep a personal favourites list.

## Features

- DummyJSON sign-in, client-validated forms, and simulated registration.
- Discover and search 20 Premier League clubs; sort by name or founding year.
- Club details, fixtures and results, standings, and persistent favourites.
- Cached club, fixture, standings, and favourites data with an offline banner.
- Light/dark preference saved across application restarts.
- Mobile sessions stored with Expo SecureStore; browser sessions are memory-only.

## Setup

Use Node.js 22.13 or later with Expo SDK 58. The app uses React Native,
TypeScript, React Navigation, Redux Toolkit, AsyncStorage, and Expo SecureStore.
From the project directory:

```powershell
npm install
npm run typecheck
npm run lint
npm test -- --runInBand
npm start
```

For the browser preview, run `npm run web`. To start the native development
server, run `npm start`. To use Expo Go, sign in with the
same Expo account in the CLI and the app, connect both devices to the same
Wi-Fi network, then scan the terminal QR code.

On the sign-in screen, choose **Demo login** to fill the public DummyJSON demo
account (`emilys` / `emilyspass`). Registration calls DummyJSON's simulated
user-creation endpoint; it does not persist a new account. After registration,
sign in with an existing DummyJSON demo account.

## Architecture

- `App.tsx` owns session restoration, connectivity, typed React Navigation
  stacks, and the bottom-tab navigator.
- `features/auth/` contains the login/registration UI and session handling.
- `features/teams/` contains club APIs, canonical club metadata, fixtures,
  screens, and catalogue/favourites Redux state.
- `features/standings/` contains standings APIs, screen, and cached state.
- `store.ts` defines the Redux Toolkit store and typed hooks.
- `theme.ts` centralizes shared application tokens and the separate cinematic
  authentication palette.

Redux Toolkit and Redux Thunks keep asynchronous API/storage work out of the
screens. Reducers retain the last successful snapshot when a network refresh
fails, and favourite changes are applied only after their storage write
succeeds.

The root stack presents Sign in or the signed-in Club Tabs navigator. Tabs
provide Discover, Favourites, Matchday, and Standings; club profiles are opened
as a stack-level Details route so a profile can also navigate to filtered
fixtures.

## Data sources and offline-first design

- [OpenFootball's 2026–27 Premier League fixtures](https://github.com/openfootball/football.json/blob/master/2026-27/en.1.json)
  provide the club roster and base schedule.
- [TheSportsDB](https://www.thesportsdb.com/) supplements match updates and
  club profiles, imagery, and crests.
- [ESPN standings](https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings)
  provide league positions, points, and goal difference. Last-five form is
  derived from the [Open Matchday results feed](https://github.com/oladeeayo/open-matchday).

The app stores the last successful club catalogue and its fixtures, the
standings snapshot, favourites, and fetched full club profiles separately in
AsyncStorage. Full details are cached by club ID when opened or when a club is
saved as a favourite, restored offline, and copied into a saved favourite when
available. Favourites are checked on startup and after connectivity returns;
missing complete profiles are fetched with bounded concurrency, while valid
cached profiles prevent duplicate requests. A favourite added offline is saved
immediately and backfilled automatically after reconnection, even after an
application restart. A missing or fallback description never replaces a
previously cached full history. On startup, valid snapshots are restored before
refresh. Invalid JSON or malformed snapshots are rejected safely; malformed
nested match entries are dropped.
Network failures do not replace saved data. Expo Network shows the offline
banner and requests a refresh when connectivity returns. Physical-device testing was completed by the student, including offline access
and reconnection behavior.

Club IDs, founding years, home grounds, and locations come from the local
`clubProfiles` dataset so search, sorting, and details remain useful offline.
The year and ground corrections for Arsenal, AFC Bournemouth, and Brentford
were checked against their [official Arsenal history](https://www.arsenal.com/feature/how-were-arsenal-fc-formed-aG9nR0s038Nt),
[AFC Bournemouth club history](https://www.afcb.co.uk/club/history/club-history),
and [Brentford stadium information](https://www.brentfordfc.com/en/gtech-community-stadium).
Provider profile text and imagery remain supplemental to those canonical
facts.

Expo SecureStore stores native sessions in the platform Keychain or Keystore.
Tokens are not stored in AsyncStorage. Web sign-in state is held in memory and
is intentionally lost on reload. Session expiry and logout clear the native
session. The light/dark preference is independently persisted in AsyncStorage
and restored before the application screens render.

## Key decisions

1. Persist the catalogue, favourites, and standings as independent snapshots,
   so a failed refresh or changing API roster cannot erase saved offline data.
2. Pass only a club ID to the details route; restore the per-club detail cache
   and use the canonical profile as a fallback, especially offline.
3. Keep registration simulated to match the assignment constraint and use
   SecureStore only for native authentication sessions.
4. Cache full club details separately by club ID; prefetch only incomplete
   favourites on startup/reconnection, with bounded concurrency, instead of
   downloading every club history at launch.

## Screenshots

The following captures are from the browser preview at a 390 × 844 mobile
viewport. The offline capture uses browser-emulated connectivity and is not
native-device evidence.

| Sign in | Discover | Club details |
| --- | --- | --- |
| <img src="docs/screenshots/sign-in.jpg" alt="Touchline sign-in screen" width="230"> | <img src="docs/screenshots/discover.jpg" alt="Premier League club catalogue" width="230"> | <img src="docs/screenshots/details.jpg" alt="Club details" width="230"> |

| Favourites | Offline-first |
| --- | --- |
| <img src="docs/screenshots/favourites.jpg" alt="Saved clubs in Favourites" width="230"> | <img src="docs/screenshots/offline.jpg" alt="Offline banner and cached clubs" width="230"> |

| Matchday | Dark mode | Light mode |
| --- | --- | --- |
| <img src="docs/screenshots/matchday.jpg" alt="Premier League matchday fixtures" width="230"> | <img src="docs/screenshots/dark-mode.jpg" alt="Touchline in dark mode" width="230"> | <img src="docs/screenshots/light-mode.jpg" alt="Touchline in light mode" width="230"> |

| Standings |
| --- |
| <img src="docs/screenshots/standings.jpg" alt="Premier League standings" width="230"> |

## Image sources and licensing

- The authentication tunnel photograph is by [Abigail Keenan](https://unsplash.com/photos/four-people-standing-near-gray-concrete-wall-during-daytie-kGoHnMl01z0)
  and is distributed under the [Unsplash License](https://unsplash.com/license).
- The generic night-match fallback is by Abigail Keenan and is
  [CC0](https://commons.wikimedia.org/wiki/File:Soccer_at_night_(Unsplash).jpg).
- The generic stadium banner is by [Teo Zac](https://unsplash.com/photos/t_FxGsyebD8)
  under the Unsplash License. It is not presented as a club's own stadium.
- The empty-favourites football image is by Peter Glaser and is
  [CC0](https://commons.wikimedia.org/wiki/File:Adidas_soccer_ball_on_a_grass_pitch_(Unsplash).jpg).
- Club hero images and crests may be served remotely by TheSportsDB or ESPN.
  Their availability and redistribution terms can vary; confirm current
  provider and underlying image rights before republishing those assets.

## Tests and validation

Run the TypeScript check, ESLint, Jest suite, and whitespace check with:

```powershell
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo-doctor
npx expo export --platform all --output-dir dist
git diff --check
```

Final validation results for this revision:

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass |
| `npm test -- --runInBand` | Pass — 8 suites, 40 tests |
| `npx expo-doctor` | Pass — 20/20 checks |
| `npx expo export --platform all --output-dir dist` | Pass — web, iOS, and Android bundles |
| `git diff --check` | Pass |

Manual native-device testing was also completed by the student on an iPhone,
including authentication, navigation, favourites persistence, offline-first
behavior, theme persistence, and the final authentication layout.

The Jest suite covers session persistence, catalogue and standings cache
recovery, club metadata and detail persistence, favourite detail prefetch,
fixtures, search, sorting, and offline behavior.

## Known limitations

- Registration is simulated and does not create a durable account.
- Club profiles, fixture updates, and standings require network access for
  their first successful load; cached data is limited to previously saved
  snapshots.
- Browser sessions are memory-only; native session storage uses SecureStore.
- API-backed screens depend on their providers being available for initial
  loads and refreshes.
- The screenshots are browser-preview captures, separate from the completed
  manual native-device testing and submitted demo video.
