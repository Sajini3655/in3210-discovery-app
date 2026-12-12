import { beforeEach, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import { loadTeams } from './api';
import { readCatalogSnapshot, readTeamSnapshot, refreshCatalog, restoreCatalog, restoreFavourites, saveFavourite, teamsReducer, toggleTeam } from './state';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));
jest.mock('./api', () => {
  const actual = jest.requireActual<typeof import('./api')>('./api');
  return { ...actual, loadTeams: jest.fn() };
});

beforeEach(() => { jest.clearAllMocks(); });

const arsenal = { id: '133604', title: 'Arsenal', summary: 'Emirates Stadium', description: 'Club history', founded: 1886, location: 'London' };
const fulham = { id: '133600', title: 'Fulham', summary: 'Craven Cottage', description: 'Club history', founded: 1879, location: 'London' };

test('removes a favourite by ID even if the club snapshot has changed', () => {
  expect(toggleTeam([arsenal, fulham], { ...arsenal, summary: 'Updated' })).toEqual([fulham]);
});

test('keeps the last loaded catalog when a refresh fails', () => {
  const first = teamsReducer(undefined, refreshCatalog.pending('first', undefined));
  const loaded = teamsReducer(first, refreshCatalog.fulfilled({ catalog: [arsenal], cacheError: '', updatedAt: 123 }, 'first', undefined));
  const pending = teamsReducer(loaded, refreshCatalog.pending('second', undefined));
  const failed = teamsReducer(pending, refreshCatalog.rejected(new Error('Network error'), 'second', undefined));
  expect(failed.catalog).toEqual([arsenal]);
  expect(failed.updatedAt).toBe(123);
  expect(failed.catalogError).toMatch(/try again/i);
  expect(failed.refreshing).toBe(false);
});

test('reads both the original cache and a timestamped snapshot', () => {
  expect(readCatalogSnapshot(JSON.stringify([arsenal]))).toEqual({ catalog: [arsenal], updatedAt: null });
  expect(readCatalogSnapshot(JSON.stringify({ catalog: [arsenal], updatedAt: 123 })))
    .toEqual({ catalog: [arsenal], updatedAt: 123 });
});

test('rejects malformed JSON and invalid club identities in saved snapshots', () => {
  expect(() => readCatalogSnapshot('{')).toThrow();
  expect(() => readTeamSnapshot('{')).toThrow();
  expect(() => readTeamSnapshot(JSON.stringify([{ ...arsenal, id: 12 }]))).toThrow(/invalid saved clubs/i);
});

test('recovers the catalogue while dropping invalid nested match data', () => {
  const saved = readCatalogSnapshot(JSON.stringify({
    catalog: [{ ...arsenal, matches: { not: 'an array' } }],
    updatedAt: 123,
  }));
  expect(saved.catalog).toHaveLength(1);
  expect(saved.catalog[0].matches).toEqual([]);

  const withInvalidMatch = readTeamSnapshot(JSON.stringify([{
    ...arsenal,
    matches: [
      { opponent: 'Fulham', home: true, date: '2026-12-12', time: '15:00' },
      { opponent: 4, home: true, date: 'not-a-date' },
      { opponent: 'Chelsea', home: false, date: '2026-99-99' },
    ],
  }]));
  expect(withInvalidMatch[0].matches).toEqual([
    { opponent: 'Fulham', home: true, date: '2026-12-12', time: '15:00' },
  ]);
});

test('restores corrected canonical facts from an older saved club snapshot', () => {
  const [restored] = readTeamSnapshot(JSON.stringify([{
    id: '133604',
    title: 'Arsenal',
    summary: 'Emirates Stadium',
    description: 'Club history',
    founded: 1892,
    location: 'London',
  }]));
  expect(restored).toMatchObject({ founded: 1886, summary: 'Emirates Stadium' });
});

test('marks an unreadable catalogue cache ready and reports the recovery state', () => {
  const state = teamsReducer(undefined, restoreCatalog.rejected(new Error('Invalid saved clubs'), 'restore', undefined));
  expect(state.cacheReady).toBe(true);
  expect(state.catalogError).toMatch(/saved clubs/i);
});

test('marks invalid favourites ready and reports a recoverable error', () => {
  const state = teamsReducer(undefined, restoreFavourites.rejected(new Error('Invalid saved clubs'), 'restore'));
  expect(state.favouritesReady).toBe(true);
  expect(state.favourites).toEqual([]);
  expect(state.favouritesError).toMatch(/could not load/i);
});

test('does not overwrite a valid catalogue when the API refresh fails', async () => {
  const cached = teamsReducer(undefined, restoreCatalog.fulfilled({ catalog: [arsenal], updatedAt: 123 }, 'restore', undefined));
  const store = configureStore({ reducer: { teams: teamsReducer }, preloadedState: { teams: cached } });
  jest.mocked(loadTeams).mockRejectedValueOnce(new Error('Offline'));

  const result = await store.dispatch(refreshCatalog());

  expect(refreshCatalog.rejected.match(result)).toBe(true);
  expect(store.getState().teams.catalog).toEqual([arsenal]);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});

test('preserves the saved list when a write fails', () => {
  const loaded = teamsReducer(undefined, restoreFavourites.fulfilled([arsenal], 'restore', undefined));
  const pending = teamsReducer(loaded, saveFavourite.pending('save', fulham));
  const failed = teamsReducer(pending, saveFavourite.rejected(new Error('Disk error'), 'save', fulham));
  expect(failed.favourites).toEqual([arsenal]);
  expect(failed.saving).toBe(false);
  expect(failed.favouritesError).toMatch(/could not update/i);
});
