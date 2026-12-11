import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { loadTeams, type Team } from './api';
import { retainKnownScores } from './matches';

const cacheKey = 'discovery:teams:v1';
const favouritesKey = 'discovery:saved-teams:v1';

async function readTeams(key: string): Promise<Team[]> {
  const raw = await AsyncStorage.getItem(key);
  if (raw === null) return [];
  return validateTeams(JSON.parse(raw));
}

function validateTeams(value: unknown): Team[] {
  if (!Array.isArray(value) || value.some((team) => typeof team?.id !== 'string'
    || typeof team.title !== 'string' || typeof team.summary !== 'string'
    || typeof team.description !== 'string')) {
    throw new Error('Invalid saved clubs');
  }
  return value;
}

export function readCatalogSnapshot(raw: string | null): { catalog: Team[]; updatedAt: number | null } {
  const value = raw === null ? [] : JSON.parse(raw);
  if (Array.isArray(value)) return { catalog: validateTeams(value), updatedAt: null };
  const updatedAt = value?.updatedAt;
  return {
    catalog: validateTeams(value?.catalog),
    updatedAt: typeof updatedAt === 'number' && Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : null,
  };
}

export function toggleTeam(teams: Team[], team: Team): Team[] {
  return teams.some((saved) => saved.id === team.id)
    ? teams.filter((saved) => saved.id !== team.id)
    : [...teams, team];
}

type TeamsState = {
  catalog: Team[];
  favourites: Team[];
  cacheReady: boolean;
  favouritesReady: boolean;
  refreshing: boolean;
  saving: boolean;
  catalogError: string;
  updatedAt: number | null;
  favouritesError: string;
  refreshId?: string;
};

const initialState: TeamsState = {
  catalog: [],
  favourites: [],
  cacheReady: false,
  favouritesReady: false,
  refreshing: false,
  saving: false,
  catalogError: '',
  updatedAt: null,
  favouritesError: '',
};

type ThunkConfig = { state: { teams: TeamsState } };

export const restoreCatalog = createAsyncThunk('teams/restoreCatalog', async () =>
  readCatalogSnapshot(await AsyncStorage.getItem(cacheKey)));
export const restoreFavourites = createAsyncThunk('teams/restoreFavourites', () => readTeams(favouritesKey));

export const refreshCatalog = createAsyncThunk('teams/refresh', async (_, { signal, getState }) => {
  const loaded = await loadTeams(signal);
  const previous = new Map((getState() as ThunkConfig['state']).teams.catalog.map((team) => [team.id, team]));
  const catalog: Team[] = loaded.map((team) => ({
    ...team,
    matches: team.matches && retainKnownScores(team.matches, previous.get(team.id)?.matches),
  }));
  const updatedAt = Date.now();
  let cacheError = '';
  if (!signal.aborted) {
    try {
      await AsyncStorage.setItem(cacheKey, JSON.stringify({ catalog, updatedAt }));
    } catch {
      cacheError = 'Clubs loaded, but the offline cache could not be updated.';
    }
  }
  return { catalog, cacheError, updatedAt };
});

export const saveFavourite = createAsyncThunk<Team[], Team, ThunkConfig>(
  'teams/saveFavourite',
  async (team, { getState }) => {
    const next = toggleTeam(getState().teams.favourites, team);
    await AsyncStorage.setItem(favouritesKey, JSON.stringify(next));
    return next;
  },
  { condition: (_, { getState }) => getState().teams.favouritesReady && !getState().teams.saving },
);

export const teamsReducer = createSlice({
  name: 'teams',
  initialState,
  reducers: {},
  extraReducers: (builder) => builder
    .addCase(restoreCatalog.fulfilled, (state, action) => {
      state.cacheReady = true;
      state.catalog = action.payload.catalog;
      state.updatedAt = action.payload.updatedAt;
    })
    .addCase(restoreCatalog.rejected, (state) => { state.cacheReady = true; })
    .addCase(restoreFavourites.pending, (state) => { state.favouritesError = ''; })
    .addCase(restoreFavourites.fulfilled, (state, action) => {
      state.favouritesReady = true;
      state.favourites = action.payload;
    })
    .addCase(restoreFavourites.rejected, (state) => {
      state.favouritesError = 'Could not load your favourites.';
    })
    .addCase(refreshCatalog.pending, (state, action) => {
      state.refreshId = action.meta.requestId;
      state.refreshing = true;
      state.catalogError = '';
    })
    .addCase(refreshCatalog.fulfilled, (state, action) => {
      if (state.refreshId !== action.meta.requestId) return;
      state.refreshing = false;
      state.catalog = action.payload.catalog;
      state.catalogError = action.payload.cacheError;
      state.updatedAt = action.payload.updatedAt;
    })
    .addCase(refreshCatalog.rejected, (state, action) => {
      if (state.refreshId !== action.meta.requestId) return;
      state.refreshing = false;
      if (!action.meta.aborted) state.catalogError = 'Could not refresh clubs. Try again.';
    })
    .addCase(saveFavourite.pending, (state) => {
      state.saving = true;
      state.favouritesError = '';
    })
    .addCase(saveFavourite.fulfilled, (state, action) => {
      state.saving = false;
      state.favourites = action.payload;
    })
    .addCase(saveFavourite.rejected, (state) => {
      state.saving = false;
      state.favouritesError = 'Could not update your favourites. Try again.';
    }),
}).reducer;
