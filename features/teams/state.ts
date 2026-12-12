import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { getCanonicalTeamProfile, hasCompleteTeamDetails, loadTeam, loadTeams, mergeFetchedTeamDetails, mergeTeamProfile, type Team } from './api';
import { retainKnownScores, type ClubMatch } from './matches';

const cacheKey = 'discovery:teams:v1';
const favouritesKey = 'discovery:saved-teams:v1';
const detailCacheKey = (id: string) => `discovery:team-detail:v1:${id}`;
const maxConcurrentDetailRequests = 2;
let activeDetailRequests = 0;
const queuedDetailRequests: (() => void)[] = [];

async function withDetailRequestSlot<T>(signal: AbortSignal, request: () => Promise<T>): Promise<T> {
  if (activeDetailRequests >= maxConcurrentDetailRequests) {
    await new Promise<void>((resolve) => queuedDetailRequests.push(resolve));
  }
  activeDetailRequests += 1;
  try {
    if (signal.aborted) throw new Error('Club details request was cancelled.');
    return await request();
  } finally {
    activeDetailRequests -= 1;
    queuedDetailRequests.shift()?.();
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isClubMatch(value: unknown): value is ClubMatch {
  if (!isRecord(value) || typeof value.opponent !== 'string' || !value.opponent.trim()
    || typeof value.home !== 'boolean' || typeof value.date !== 'string') return false;
  const parsedDate = new Date(`${value.date}T00:00:00Z`);
  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== value.date) return false;
  if (value.time !== undefined && (typeof value.time !== 'string'
    || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.time))) return false;
  return value.score === undefined || (Array.isArray(value.score) && value.score.length === 2
    && value.score.every((goals) => Number.isInteger(goals) && goals >= 0));
}

function isTeam(value: unknown): value is Team {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id.trim()
    || typeof value.title !== 'string' || !value.title.trim()
    || typeof value.summary !== 'string' || typeof value.description !== 'string') return false;
  const optionalStrings = ['badgeUrl', 'stadiumImageUrl', 'teamBannerUrl', 'accentColor', 'location', 'nickname'];
  if (optionalStrings.some((key) => value[key] !== undefined && typeof value[key] !== 'string')) return false;
  return value.founded === undefined || (Number.isInteger(value.founded)
    && Number(value.founded) >= 1800 && Number(value.founded) <= new Date().getFullYear());
}

function validateTeams(value: unknown): Team[] {
  if (!Array.isArray(value) || !value.every(isTeam)) {
    throw new Error('Invalid saved clubs');
  }
  const teams = value.map((team) => {
    const saved = Array.isArray(team.matches)
      ? { ...team, matches: team.matches.filter(isClubMatch) }
      : team.matches === undefined ? team : { ...team, matches: [] };
    const canonical = getCanonicalTeamProfile(team.id);
    return canonical ? mergeTeamProfile(canonical, saved) : saved;
  });
  if (new Set(teams.map(({ id }) => id)).size !== teams.length) throw new Error('Invalid saved clubs');
  return teams;
}

export function readTeamSnapshot(raw: string | null): Team[] {
  return validateTeams(raw === null ? [] : JSON.parse(raw));
}

export function readTeamDetailSnapshot(raw: string | null, id: string): Team | null {
  if (raw === null) return null;
  const value: unknown = JSON.parse(raw);
  if (!isTeam(value) || value.id !== id) throw new Error('Invalid saved club details');
  return validateTeams([value])[0];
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
  teamDetails: Record<string, Team>;
  teamDetailsLoading: Record<string, boolean>;
  teamDetailErrors: Record<string, string>;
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
  teamDetails: {},
  teamDetailsLoading: {},
  teamDetailErrors: {},
};

type ThunkConfig = { state: { teams: TeamsState } };

export const restoreCatalog = createAsyncThunk('teams/restoreCatalog', async () =>
  readCatalogSnapshot(await AsyncStorage.getItem(cacheKey)));
export const restoreFavourites = createAsyncThunk('teams/restoreFavourites', async () =>
  readTeamSnapshot(await AsyncStorage.getItem(favouritesKey)));
export const restoreTeamDetail = createAsyncThunk('teams/restoreTeamDetail', async (id: string) => {
  const key = detailCacheKey(id);
  const raw = await AsyncStorage.getItem(key);
  try {
    return { id, detail: readTeamDetailSnapshot(raw, id), error: '' };
  } catch {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // The invalid snapshot is ignored even if storage cannot remove it.
    }
    return { id, detail: null, error: 'Saved club details were invalid; showing available club information.' };
  }
});

export const refreshTeamDetail = createAsyncThunk(
  'teams/refreshTeamDetail',
  async (id: string, { signal, getState }) => {
    const fresh = await withDetailRequestSlot(signal, () => loadTeam(id, signal));
    if (!fresh) throw new Error('Club details were not found.');
    if (signal.aborted) throw new Error('Club details request was cancelled.');

    const key = detailCacheKey(id);
    const state = (getState() as ThunkConfig['state']).teams;
    let previous: Team | undefined = state.teamDetails[id];
    let cacheError = '';
    let mayWriteDetail = true;
    if (!previous) {
      let raw: string | null;
      try {
        raw = await AsyncStorage.getItem(key);
      } catch {
        raw = null;
        mayWriteDetail = false;
        cacheError = 'Club details loaded, but saved details could not be read.';
      }
      if (mayWriteDetail) {
        try {
          previous = readTeamDetailSnapshot(raw, id) ?? undefined;
        } catch {
          try {
            await AsyncStorage.removeItem(key);
          } catch {
            // A fresh successful response can still replace a corrupt snapshot.
          }
        }
      }
    }

    const base = previous ?? getCanonicalTeamProfile(id) ?? fresh;
    const detail = mergeFetchedTeamDetails(base, fresh);
    if (mayWriteDetail) {
      try {
        await AsyncStorage.setItem(key, JSON.stringify(detail));
      } catch {
        cacheError = 'Club details loaded, but could not be saved for offline use.';
      }
    }

    let favouriteSnapshot: Team[] | null = null;
    const favourites = state.favouritesReady
      ? state.favourites
      : await readFavouriteSnapshotForDetails();
    if (favourites.some((team) => team.id === id)) {
      favouriteSnapshot = favourites.map((team) => team.id === id
        ? mergeFetchedTeamDetails(team, detail) : team);
      try {
        await AsyncStorage.setItem(favouritesKey, JSON.stringify(favouriteSnapshot));
      } catch {
        cacheError ||= 'Club details were loaded, but the saved favourite could not be updated.';
      }
    }
    return { id, detail, cacheError, favouriteSnapshot };
  },
  { condition: (id, { getState }) => !(getState() as ThunkConfig['state']).teams.teamDetailsLoading[id] },
);

async function readFavouriteSnapshotForDetails(): Promise<Team[]> {
  try {
    return readTeamSnapshot(await AsyncStorage.getItem(favouritesKey));
  } catch {
    return [];
  }
}

export const prefetchFavouriteDetails = createAsyncThunk<void, string[] | undefined, ThunkConfig>(
  'teams/prefetchFavouriteDetails',
  async (requestedIds, { dispatch, getState }) => {
    const state = getState().teams;
    const ids = [...new Set(requestedIds ?? state.favourites.map(({ id }) => id))];
    const missing: string[] = [];

    for (const id of ids) {
      let cached = getState().teams.teamDetails[id];
      if (!cached || !hasCompleteTeamDetails(cached)) {
        const restored = await dispatch(restoreTeamDetail(id));
        if (restoreTeamDetail.fulfilled.match(restored)) cached = restored.payload.detail ?? cached;
      }

      const favourite = getState().teams.favourites.find((team) => team.id === id);
      if (!cached || !hasCompleteTeamDetails(cached)) {
        if (!favourite || !hasCompleteTeamDetails(favourite)) missing.push(id);
      }
    }

    await Promise.all(missing.map((id) => dispatch(refreshTeamDetail(id))));
  },
);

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

export const toggleFavouriteAndCacheDetails = createAsyncThunk<
  void,
  { team: Team; online: boolean },
  ThunkConfig
>(
  'teams/toggleFavouriteAndCacheDetails',
  async ({ team, online }, { dispatch, getState }) => {
    const adding = !getState().teams.favourites.some((favourite) => favourite.id === team.id);
    const result = await dispatch(saveFavourite(team));
    if (adding && online && saveFavourite.fulfilled.match(result)) {
      void dispatch(prefetchFavouriteDetails([team.id]));
    }
  },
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
    .addCase(restoreCatalog.rejected, (state, action) => {
      state.cacheReady = true;
      state.catalogError = action.error.message || 'Could not load saved clubs.';
    })
    .addCase(restoreFavourites.pending, (state) => {
      state.favouritesReady = false;
      state.favouritesError = '';
    })
    .addCase(restoreFavourites.fulfilled, (state, action) => {
      state.favouritesReady = true;
      state.favourites = action.payload;
    })
    .addCase(restoreFavourites.rejected, (state) => {
      state.favouritesReady = true;
      state.favouritesError = 'Could not load your favourites.';
    })
    .addCase(restoreTeamDetail.fulfilled, (state, { payload }) => {
      if (payload.detail && (!state.teamDetails[payload.id]
        || (!hasCompleteTeamDetails(state.teamDetails[payload.id]) && hasCompleteTeamDetails(payload.detail)))) {
        state.teamDetails[payload.id] = payload.detail;
      }
      if (payload.error) state.teamDetailErrors[payload.id] = payload.error;
    })
    .addCase(restoreTeamDetail.rejected, (state, { meta }) => {
      state.teamDetailErrors[meta.arg] = 'Could not load saved club details.';
    })
    .addCase(refreshTeamDetail.pending, (state, { meta }) => {
      state.teamDetailsLoading[meta.arg] = true;
      state.teamDetailErrors[meta.arg] = '';
    })
    .addCase(refreshTeamDetail.fulfilled, (state, { payload }) => {
      state.teamDetailsLoading[payload.id] = false;
      state.teamDetailErrors[payload.id] = payload.cacheError;
      state.teamDetails[payload.id] = payload.detail;
      if (payload.favouriteSnapshot) state.favourites = payload.favouriteSnapshot;
    })
    .addCase(refreshTeamDetail.rejected, (state, { meta }) => {
      state.teamDetailsLoading[meta.arg] = false;
      if (!meta.aborted && !meta.condition) state.teamDetailErrors[meta.arg] = 'Could not refresh club details.';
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
