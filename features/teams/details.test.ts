import { beforeEach, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import { loadTeam } from './api';
import {
  prefetchFavouriteDetails,
  readTeamSnapshot,
  refreshTeamDetail,
  restoreFavourites,
  restoreTeamDetail,
  teamsReducer,
  toggleFavouriteAndCacheDetails,
} from './state';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));
jest.mock('./api', () => {
  const actual = jest.requireActual<typeof import('./api')>('./api');
  return { ...actual, loadTeam: jest.fn() };
});

const cacheKey = 'discovery:team-detail:v1:133604';
const favouritesKey = 'discovery:saved-teams:v1';
const arsenal = {
  id: '133604',
  title: 'Arsenal',
  summary: 'Emirates Stadium',
  description: 'Arsenal was founded in 1886. The club plays its home matches at Emirates Stadium.',
  founded: 1886,
  location: 'London',
};
const fullArsenal = {
  ...arsenal,
  description: 'Arsenal Football Club has a long history. This complete provider-supplied account includes its early years, notable seasons, and the development of the club.',
  nickname: 'The Gunners',
  stadiumImageUrl: 'https://example.com/arsenal.jpg',
};

const stored = new Map<string, string>();

beforeEach(() => {
  jest.clearAllMocks();
  stored.clear();
  jest.mocked(AsyncStorage.getItem).mockImplementation(async (key) => stored.get(key) ?? null);
  jest.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => { stored.set(key, value); });
  jest.mocked(AsyncStorage.removeItem).mockImplementation(async (key) => { stored.delete(key); });
});

test('persists complete fetched club details by club ID', async () => {
  jest.mocked(loadTeam).mockResolvedValueOnce(fullArsenal);
  const store = configureStore({ reducer: { teams: teamsReducer } });

  await store.dispatch(refreshTeamDetail('133604'));

  expect(JSON.parse(stored.get(cacheKey) ?? 'null')).toMatchObject(fullArsenal);
  expect(store.getState().teams.teamDetails['133604']).toMatchObject(fullArsenal);
});

test('restores full club history from the offline details cache', async () => {
  stored.set(cacheKey, JSON.stringify(fullArsenal));
  const store = configureStore({ reducer: { teams: teamsReducer } });

  await store.dispatch(restoreTeamDetail('133604'));

  expect(store.getState().teams.teamDetails['133604']?.description).toBe(fullArsenal.description);
});

test('details persist across a new Redux store and restore from AsyncStorage', async () => {
  jest.mocked(loadTeam).mockResolvedValueOnce(fullArsenal);
  const firstStore = configureStore({ reducer: { teams: teamsReducer } });
  await firstStore.dispatch(refreshTeamDetail('133604'));

  const restartedStore = configureStore({ reducer: { teams: teamsReducer } });
  await restartedStore.dispatch(restoreTeamDetail('133604'));

  expect(restartedStore.getState().teams.teamDetails['133604']).toMatchObject(fullArsenal);
});

test('a failed detail request preserves the cached full history', async () => {
  stored.set(cacheKey, JSON.stringify(fullArsenal));
  const store = configureStore({ reducer: { teams: teamsReducer } });
  await store.dispatch(restoreTeamDetail('133604'));
  jest.mocked(AsyncStorage.setItem).mockClear();
  jest.mocked(loadTeam).mockRejectedValueOnce(new Error('Offline'));

  await store.dispatch(refreshTeamDetail('133604'));

  expect(stored.get(cacheKey)).toBe(JSON.stringify(fullArsenal));
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
  expect(store.getState().teams.teamDetails['133604']?.description).toBe(fullArsenal.description);
});

test('a short fallback description cannot replace a cached full history', async () => {
  stored.set(cacheKey, JSON.stringify(fullArsenal));
  const store = configureStore({ reducer: { teams: teamsReducer } });
  await store.dispatch(restoreTeamDetail('133604'));
  jest.mocked(loadTeam).mockResolvedValueOnce(arsenal);

  await store.dispatch(refreshTeamDetail('133604'));

  expect(store.getState().teams.teamDetails['133604']?.description).toBe(fullArsenal.description);
  expect(JSON.parse(stored.get(cacheKey) ?? 'null').description).toBe(fullArsenal.description);
});

test('recovers from a corrupted detail cache without rejecting restoration', async () => {
  stored.set(cacheKey, '{');
  const store = configureStore({ reducer: { teams: teamsReducer } });

  await expect(store.dispatch(restoreTeamDetail('133604'))).resolves.toMatchObject({ payload: { detail: null } });

  expect(stored.has(cacheKey)).toBe(false);
  expect(store.getState().teams.teamDetails['133604']).toBeUndefined();
});

test('rejects a cached club profile stored under the wrong club ID', async () => {
  stored.set(cacheKey, JSON.stringify({ ...fullArsenal, id: '133600', title: 'Fulham' }));
  const store = configureStore({ reducer: { teams: teamsReducer } });

  await store.dispatch(restoreTeamDetail('133604'));

  expect(store.getState().teams.teamDetails['133604']).toBeUndefined();
  expect(stored.has(cacheKey)).toBe(false);
  expect(AsyncStorage.removeItem).toHaveBeenCalledWith(cacheKey);
});

test('updates a saved favourite with successfully fetched full club details', async () => {
  const initial = teamsReducer(undefined, restoreFavourites.fulfilled([arsenal], 'restore'));
  const store = configureStore({ reducer: { teams: teamsReducer }, preloadedState: { teams: initial } });
  jest.mocked(loadTeam).mockResolvedValueOnce(fullArsenal);

  await store.dispatch(refreshTeamDetail('133604'));

  expect(readTeamSnapshot(stored.get(favouritesKey) ?? null)[0]).toMatchObject(fullArsenal);
  expect(store.getState().teams.favourites[0]).toMatchObject(fullArsenal);
});

test('automatically caches complete details when adding a favourite online', async () => {
  const initial = teamsReducer(undefined, restoreFavourites.fulfilled([], 'restore'));
  const store = configureStore({ reducer: { teams: teamsReducer }, preloadedState: { teams: initial } });
  jest.mocked(loadTeam).mockResolvedValueOnce(fullArsenal);

  await store.dispatch(toggleFavouriteAndCacheDetails({ team: arsenal, online: true }));
  await store.dispatch(prefetchFavouriteDetails(['133604']));

  expect(loadTeam).toHaveBeenCalledWith('133604', expect.any(AbortSignal));
  expect(JSON.parse(stored.get(cacheKey) ?? 'null')).toMatchObject(fullArsenal);
  expect(store.getState().teams.favourites[0]).toMatchObject(fullArsenal);
});

test('saving a favourite offline does not request network details', async () => {
  const initial = teamsReducer(undefined, restoreFavourites.fulfilled([], 'restore'));
  const store = configureStore({ reducer: { teams: teamsReducer }, preloadedState: { teams: initial } });

  await store.dispatch(toggleFavouriteAndCacheDetails({ team: arsenal, online: false }));

  expect(loadTeam).not.toHaveBeenCalled();
  expect(store.getState().teams.favourites).toEqual([arsenal]);
  expect(stored.has(cacheKey)).toBe(false);
});

test('fetches missing favourite details after reconnection', async () => {
  const initial = teamsReducer(undefined, restoreFavourites.fulfilled([arsenal], 'restore'));
  const store = configureStore({ reducer: { teams: teamsReducer }, preloadedState: { teams: initial } });
  jest.mocked(loadTeam).mockResolvedValueOnce(fullArsenal);

  await store.dispatch(prefetchFavouriteDetails());

  expect(loadTeam).toHaveBeenCalledTimes(1);
  expect(JSON.parse(stored.get(cacheKey) ?? 'null')).toMatchObject(fullArsenal);
});

test('does not issue duplicate requests for the same favourite', async () => {
  const initial = teamsReducer(undefined, restoreFavourites.fulfilled([arsenal], 'restore'));
  const store = configureStore({ reducer: { teams: teamsReducer }, preloadedState: { teams: initial } });
  jest.mocked(loadTeam).mockResolvedValue(fullArsenal);

  await Promise.all([
    store.dispatch(prefetchFavouriteDetails(['133604'])),
    store.dispatch(prefetchFavouriteDetails(['133604'])),
  ]);

  expect(loadTeam).toHaveBeenCalledTimes(1);
  expect(JSON.parse(stored.get(cacheKey) ?? 'null')).toMatchObject(fullArsenal);
});
