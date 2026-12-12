import { leagueToday, readClubMatches, type ClubMatch } from './matches';

export type Team = {
  id: string;
  title: string;
  summary: string;
  description: string;
  badgeUrl?: string;
  stadiumImageUrl?: string;
  teamBannerUrl?: string;
  accentColor?: string;
  founded?: number;
  location?: string;
  nickname?: string;
  matches?: ClubMatch[];
};

const baseUrl = 'https://www.thesportsdb.com/api/v1/json/123';
const fixtureUrl = 'https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/en.1.json';

// The fixture feed determines league membership. TheSportsDB IDs keep saved clubs
// compatible, while these profile facts support search and sorting offline.
export const clubProfiles = [
  ['AFC Bournemouth', 'Bournemouth', '134301', 349, 'Vitality Stadium', 'Bournemouth', 1899],
  ['Arsenal FC', 'Arsenal', '133604', 359, 'Emirates Stadium', 'London', 1886],
  ['Aston Villa FC', 'Aston Villa', '133601', 362, 'Villa Park', 'Birmingham', 1874],
  ['Brentford FC', 'Brentford', '134355', 337, 'Gtech Community Stadium', 'London', 1889],
  ['Brighton & Hove Albion FC', 'Brighton & Hove Albion', '133619', 331, 'American Express Stadium', 'Brighton', 1901],
  ['Chelsea FC', 'Chelsea', '133610', 363, 'Stamford Bridge', 'Fulham, London', 1905],
  ['Coventry City FC', 'Coventry City', '133625', 388, 'Coventry Building Society Arena', 'Coventry', 1883],
  ['Crystal Palace FC', 'Crystal Palace', '133632', 384, 'Selhurst Park', 'London', 1905],
  ['Everton FC', 'Everton', '133615', 368, 'Hill Dickinson Stadium', 'Liverpool', 1878],
  ['Fulham FC', 'Fulham', '133600', 370, 'Craven Cottage', 'London', 1879],
  ['Hull City AFC', 'Hull City', '133617', 306, 'MKM Stadium', 'Kingston upon Hull', 1904],
  ['Ipswich Town FC', 'Ipswich Town', '133622', 373, 'Portman Road', 'Ipswich', 1878],
  ['Leeds United FC', 'Leeds United', '133635', 357, 'Elland Road', 'Leeds', 1919],
  ['Liverpool FC', 'Liverpool', '133602', 364, 'Anfield', 'Liverpool', 1892],
  ['Manchester City FC', 'Manchester City', '133613', 382, 'Etihad Stadium', 'Manchester', 1880],
  ['Manchester United FC', 'Manchester United', '133612', 360, 'Old Trafford', 'Manchester', 1878],
  ['Newcastle United FC', 'Newcastle United', '134777', 361, "St James' Park", 'Newcastle upon Tyne', 1892],
  ['Nottingham Forest FC', 'Nottingham Forest', '133720', 393, 'City Ground', 'West Bridgford', 1865],
  ['Sunderland AFC', 'Sunderland', '133603', 366, 'Stadium of Light', 'Sunderland', 1879],
  ['Tottenham Hotspur FC', 'Tottenham Hotspur', '133616', 367, 'Tottenham Hotspur Stadium', 'London', 1882],
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readImageUrl(value: unknown) {
  return typeof value === 'string' && /^https:\/\/\S+$/i.test(value.trim())
    ? value.trim()
    : undefined;
}

function readAccentColor(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const color = value.trim();
  return /^#?[0-9a-f]{6}$/i.test(color) ? `#${color.replace(/^#/, '')}` : undefined;
}

export function parseTeamRecord(value: unknown): Team {
  if (!isRecord(value) || typeof value.idTeam !== 'string' || typeof value.strTeam !== 'string') {
    throw new Error('Invalid team record');
  }
  const year = Number(value.intFormedYear);
  const stadium = typeof value.strStadium === 'string' ? value.strStadium : undefined;
  const league = typeof value.strLeague === 'string' ? value.strLeague : undefined;
  return {
    id: value.idTeam,
    title: value.strTeam,
    summary: stadium || league || 'Football club',
    description: typeof value.strDescriptionEN === 'string' ? value.strDescriptionEN : 'Club history is unavailable.',
    badgeUrl: typeof value.strBadge === 'string' ? value.strBadge : undefined,
    stadiumImageUrl: readImageUrl(value.strStadiumThumb),
    teamBannerUrl: readImageUrl(value.strTeamBanner),
    accentColor: readAccentColor(value.strColour1),
    founded: Number.isInteger(year) && year >= 1800 && year <= new Date().getFullYear() ? year : undefined,
    location: typeof value.strLocation === 'string' ? value.strLocation.trim() || undefined : undefined,
    nickname: typeof value.strKeywords === 'string' ? value.strKeywords.trim() || undefined : undefined,
  };
}

export function mergeTeamProfile(canonical: Team, provider: Team): Team {
  return {
    ...canonical,
    ...provider,
    id: canonical.id,
    title: canonical.title,
    summary: canonical.summary,
    founded: canonical.founded,
    location: canonical.location,
    description: provider.description === 'Club history is unavailable.'
      ? canonical.description : provider.description,
  };
}

export function hasCompleteTeamDetails(team: Team): boolean {
  const description = team.description.trim();
  return description !== ''
    && description !== 'Club history is unavailable.'
    && description !== getCanonicalTeamProfile(team.id)?.description;
}

export function mergeFetchedTeamDetails(previous: Team, fresh: Team): Team {
  const merged = mergeTeamProfile(previous, {
    ...previous,
    ...fresh,
    badgeUrl: fresh.badgeUrl ?? previous.badgeUrl,
    stadiumImageUrl: fresh.stadiumImageUrl ?? previous.stadiumImageUrl,
    teamBannerUrl: fresh.teamBannerUrl ?? previous.teamBannerUrl,
    accentColor: fresh.accentColor ?? previous.accentColor,
    nickname: fresh.nickname ?? previous.nickname,
    matches: fresh.matches ?? previous.matches,
  });
  const isFallback = !hasCompleteTeamDetails(fresh);
  return {
    ...merged,
    description: isFallback ? previous.description : fresh.description,
  };
}

export function getCanonicalTeamProfile(id: string): Team | undefined {
  const profile = clubProfiles.find(([, , profileId]) => profileId === id);
  if (!profile) return undefined;
  const [, title, profileId, , summary, location, founded] = profile;
  return {
    id: profileId,
    title,
    summary,
    description: `${title} was founded in ${founded}. The club plays its home matches at ${summary}.`,
    founded,
    location,
  };
}

async function fetchTeams(path: string, signal: AbortSignal): Promise<Team[]> {
  const response = await fetch(baseUrl + path, { signal });
  if (!response.ok) throw new Error('TheSportsDB request failed');
  const { teams } = await response.json();
  if (teams === null) return [];
  if (!Array.isArray(teams)) throw new Error('Unexpected team response');
  return teams.map(parseTeamRecord);
}

export async function loadTeams(signal: AbortSignal): Promise<Team[]> {
  const response = await fetch(fixtureUrl, { signal });
  if (!response.ok) throw new Error('OpenFootball request failed');
  const { matches } = await response.json();
  if (!Array.isArray(matches)) throw new Error('Unexpected fixture response');

  const names = new Set<string>();
  for (const match of matches) {
    if (typeof match?.team1 !== 'string' || typeof match?.team2 !== 'string') {
      throw new Error('Invalid fixture record');
    }
    names.add(match.team1);
    names.add(match.team2);
  }

  const displayNames = new Map<string, string>(clubProfiles.map(([name, title]) => [name, title]));
  if (names.size !== 20 || [...names].some((name) => !displayNames.has(name))) {
    throw new Error('Incomplete Premier League roster');
  }
  const updatedFixtures = await updateMatchRounds(matches, signal);
  const teams = clubProfiles.filter(([name]) => names.has(name)).map(([name, title, id, badgeId, summary, location, founded]) => ({
    id,
    title,
    summary,
    location,
    founded,
    matches: readClubMatches(updatedFixtures, name, displayNames),
    badgeUrl: `https://a.espncdn.com/i/teamlogos/soccer/500/${badgeId}.png`,
    description: `${title} was founded in ${founded}. The club plays its home matches at ${summary}.`,
  }));
  return teams;
}

type Fixture = {
  team1: string; team2: string; round?: string; date?: string; time?: string; score?: { ft?: unknown };
};

async function updateMatchRounds(fixtures: Fixture[], signal: AbortSignal): Promise<Fixture[]> {
  const today = leagueToday();
  const dated = fixtures.filter((match) => typeof match.date === 'string' && /^Matchday \d+$/.test(match.round ?? ''));
  const newestFirst = [...dated].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const upcoming = [...newestFirst].reverse().find((match) => (match.date ?? '') >= today);
  const recent = [...new Set(newestFirst.filter((match) => (match.date ?? '') <= today).map((match) => match.round))].slice(0, 5);
  const rounds = new Set([...recent, upcoming?.round]);
  rounds.delete(undefined);

  const namesById = new Map<string, string>(clubProfiles.map(([name, , id]) => [id, name]));
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  const timer = setTimeout(abort, 4500);
  try {
    const batches = await Promise.allSettled([...rounds].map(async (round) => {
      const response = await fetch(`${baseUrl}/eventsround.php?id=4328&r=${round?.split(' ')[1]}&s=2026-2027`,
        { signal: controller.signal });
      if (!response.ok) throw new Error('Matchday request failed');
      const { events } = await response.json();
      if (!Array.isArray(events)) return [];
      return events.flatMap((event): Fixture[] => {
        const team1 = namesById.get(event?.idHomeTeam);
        const team2 = namesById.get(event?.idAwayTeam);
        const date = event?.dateEvent;
        if (!team1 || !team2 || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
        const rawScores = [event.intHomeScore, event.intAwayScore];
        const ft = rawScores.every((score) => /^\d+$/.test(String(score))) ? rawScores.map(Number) : undefined;
        return [{ team1, team2, round, date, time: typeof event.strTime === 'string' ? event.strTime.slice(0, 5) : undefined,
          score: ft ? { ft } : undefined }];
      });
    }));
    const key = ({ team1, team2, round }: Fixture) => `${round}|${team1}|${team2}`;
    const updated = new Map(fixtures.map((match) => [key(match), match]));
    for (const batch of batches) {
      if (batch.status !== 'fulfilled') continue;
      for (const match of batch.value) {
        const original = updated.get(key(match));
        updated.set(key(match), { ...match, time: match.time ?? original?.time, score: match.score ?? original?.score });
      }
    }
    return [...updated.values()];
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

export async function loadTeam(id: string, signal: AbortSignal) {
  const teams = await fetchTeams('/lookupteam.php?id=' + encodeURIComponent(id), signal);
  return teams.find((team) => team.id === id) ?? null;
}
