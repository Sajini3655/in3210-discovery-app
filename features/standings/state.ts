import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { clubProfiles } from '../teams/api';
import { loadStandings, type Standing } from './api';

const cacheKey = 'discovery:league-table:2026-27';

type TableSnapshot = { rows: Standing[]; updatedAt: number };
type TableState = {
  snapshot: TableSnapshot | null;
  ready: boolean;
  refreshing: boolean;
  error: string;
  requestId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStanding(value: unknown): value is Standing {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim()
    || typeof value.club !== 'string' || !value.club.trim()
    || typeof value.badgeUrl !== 'string' || !/^https:\/\/\S+$/i.test(value.badgeUrl)
    || !Number.isInteger(value.rank) || Number(value.rank) < 1 || Number(value.rank) > 20
    || !Number.isInteger(value.points) || Number(value.points) < 0
    || !Number.isInteger(value.goalDifference)
    || !Array.isArray(value.form) || value.form.length > 5
    || !value.form.every((result) => result === 'W' || result === 'D' || result === 'L')) return false;
  return true;
}

export function readTableSnapshot(raw: string | null): TableSnapshot | null {
  if (raw === null) return null;
  const snapshot: unknown = JSON.parse(raw);
  if (!isRecord(snapshot) || typeof snapshot.updatedAt !== 'number'
    || !Number.isFinite(snapshot.updatedAt) || snapshot.updatedAt <= 0
    || !Array.isArray(snapshot.rows) || snapshot.rows.length !== 20
    || !snapshot.rows.every(isStanding)) throw new Error('Invalid saved table');
  const rows = snapshot.rows;
  const expectedClubs = new Map<string, string>(clubProfiles.map(([, club, id]) => [id, club]));
  if (rows.some(({ id, club }) => expectedClubs.get(id) !== club)
    || new Set(rows.map(({ id }) => id)).size !== 20
    || new Set(rows.map(({ club }) => club)).size !== 20
    || new Set(rows.map(({ rank }) => rank)).size !== 20) throw new Error('Invalid saved table');
  return { rows, updatedAt: snapshot.updatedAt };
}

export const restoreStandings = createAsyncThunk('standings/restore', async () =>
  readTableSnapshot(await AsyncStorage.getItem(cacheKey)));

export const refreshStandings = createAsyncThunk('standings/refresh', async (_, { signal }) => {
  const rows = await loadStandings(signal);
  const snapshot = { rows, updatedAt: Date.now() };
  let cacheError = '';
  if (!signal.aborted) {
    try {
      await AsyncStorage.setItem(cacheKey, JSON.stringify(snapshot));
    } catch {
      cacheError = 'Table loaded, but it could not be saved for offline use.';
    }
  }
  return { snapshot, cacheError };
});

const initialState: TableState = { snapshot: null, ready: false, refreshing: false, error: '' };

export const standingsReducer = createSlice({
  name: 'standings',
  initialState,
  reducers: {},
  extraReducers: (builder) => builder
    .addCase(restoreStandings.fulfilled, (state, { payload }) => {
      state.snapshot = payload;
      state.ready = true;
    })
    .addCase(restoreStandings.rejected, (state) => {
      state.ready = true;
      state.error = 'Could not load the saved table.';
    })
    .addCase(refreshStandings.pending, (state, { meta }) => {
      state.requestId = meta.requestId;
      state.refreshing = true;
      state.error = '';
    })
    .addCase(refreshStandings.fulfilled, (state, { meta, payload }) => {
      if (state.requestId !== meta.requestId) return;
      state.snapshot = payload.snapshot;
      state.refreshing = false;
      state.error = payload.cacheError;
    })
    .addCase(refreshStandings.rejected, (state, { meta }) => {
      if (state.requestId !== meta.requestId) return;
      state.refreshing = false;
      if (!meta.aborted) state.error = 'Could not refresh the league table.';
    }),
}).reducer;
