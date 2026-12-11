import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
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

export function readTableSnapshot(raw: string | null): TableSnapshot | null {
  if (raw === null) return null;
  const snapshot = JSON.parse(raw);
  if (!Number.isFinite(snapshot?.updatedAt) || snapshot.updatedAt <= 0
    || !Array.isArray(snapshot.rows) || snapshot.rows.length !== 20
    || snapshot.rows.some((row: Standing) => !row || typeof row.id !== 'string' || typeof row.club !== 'string'
      || typeof row.badgeUrl !== 'string' || !Number.isInteger(row.rank) || !Number.isInteger(row.points)
      || !Number.isInteger(row.goalDifference) || !Array.isArray(row.form)
      || row.form.some((result) => !['W', 'D', 'L'].includes(result)))) throw new Error('Invalid saved table');
  return snapshot;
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
