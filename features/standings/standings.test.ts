import { beforeEach, expect, jest, test } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { configureStore } from '@reduxjs/toolkit';
import { clubProfiles } from '../teams/api';
import { readRecentForm, readStandings } from './api';
import * as standingsApi from './api';
import { readTableSnapshot, refreshStandings, restoreStandings, standingsReducer } from './state';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));
beforeEach(() => { jest.clearAllMocks(); });

const header = 'gw,date,time,home,away,ft_home,ft_away,ft_result';
const entries = clubProfiles.map(([, , , espnId], index) => ({
  team: { id: String(espnId) },
  stats: [
    { name: 'rank', value: index + 1 },
    { name: 'points', value: 20 - index },
    { name: 'pointDifferential', value: 10 - index },
  ],
})).reverse();

test('uses the provider rank and matches recent form to the same IDs as favourites', () => {
  const form = readRecentForm([
    header,
    '2,2026-08-29,15:00,Chelsea,Man Utd,1,1,D',
    '1,2026-08-22,15:00,Man Utd,Chelsea,0,2,A',
    '2,2026-08-29,15:00,Chelsea,Man Utd,1,1,D',
    '3,2026-09-05,15:00,Chelsea,Spurs,,,',
  ].join('\n'));
  const table = readStandings(entries, form);
  expect(table.map(({ rank }) => rank)).toEqual(Array.from({ length: 20 }, (_, index) => index + 1));
  expect(table.find(({ id }) => id === '133610')).toMatchObject({ club: 'Chelsea', rank: 6, points: 15, goalDifference: 5, form: ['W', 'D'] });
  expect(table.find(({ id }) => id === '133612')?.form).toEqual(['L', 'D']);
  expect(() => readStandings(entries.slice(1), form)).toThrow('Incomplete league table');
});

test('keeps the restored standings snapshot when a refresh fails', () => {
  const saved = { rows: readStandings(entries, new Map()), updatedAt: 123 };
  const restored = readTableSnapshot(JSON.stringify(saved));
  const state = standingsReducer(undefined, restoreStandings.fulfilled(restored, 'restore', undefined));
  const pending = standingsReducer(state, refreshStandings.pending('refresh', undefined));
  const failed = standingsReducer(pending, refreshStandings.rejected(new Error('Offline'), 'refresh', undefined));
  expect(failed.snapshot).toEqual(saved);
  expect(failed.refreshing).toBe(false);
});

test('rejects malformed or structurally invalid standings snapshots', () => {
  expect(() => readTableSnapshot('{')).toThrow();
  const rows = readStandings(entries, new Map());
  expect(() => readTableSnapshot(JSON.stringify({ rows: rows.slice(0, 19), updatedAt: 123 }))).toThrow(/invalid saved table/i);
  expect(() => readTableSnapshot(JSON.stringify({
    rows: rows.map((row, index) => index === 0 ? { ...row, form: ['X'] } : row),
    updatedAt: 123,
  }))).toThrow(/invalid saved table/i);
});

test('reports an invalid saved standings snapshot without leaving the screen unready', () => {
  const state = standingsReducer(undefined, restoreStandings.rejected(new Error('Invalid saved table'), 'restore', undefined));
  expect(state.ready).toBe(true);
  expect(state.error).toMatch(/saved table/i);
});

test('does not replace the stored standings snapshot when the API fails', async () => {
  const saved = { rows: readStandings(entries, new Map()), updatedAt: 123 };
  const store = configureStore({
    reducer: { standings: standingsReducer },
    preloadedState: { standings: { snapshot: saved, ready: true, refreshing: false, error: '' } },
  });
  jest.spyOn(standingsApi, 'loadStandings').mockRejectedValueOnce(new Error('Offline'));

  const result = await store.dispatch(refreshStandings());

  expect(refreshStandings.rejected.match(result)).toBe(true);
  expect(store.getState().standings.snapshot).toEqual(saved);
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});
