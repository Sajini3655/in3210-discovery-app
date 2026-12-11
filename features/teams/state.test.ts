import { expect, jest, test } from '@jest/globals';
import { readCatalogSnapshot, refreshCatalog, restoreFavourites, saveFavourite, teamsReducer, toggleTeam } from './state';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

const arsenal = { id: '133604', title: 'Arsenal', summary: 'Emirates Stadium', description: 'Club history' };
const fulham = { id: '133600', title: 'Fulham', summary: 'Craven Cottage', description: 'Club history' };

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

test('preserves the saved list when a write fails', () => {
  const loaded = teamsReducer(undefined, restoreFavourites.fulfilled([arsenal], 'restore', undefined));
  const pending = teamsReducer(loaded, saveFavourite.pending('save', fulham));
  const failed = teamsReducer(pending, saveFavourite.rejected(new Error('Disk error'), 'save', fulham));
  expect(failed.favourites).toEqual([arsenal]);
  expect(failed.saving).toBe(false);
  expect(failed.favouritesError).toMatch(/could not update/i);
});
