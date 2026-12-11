import { clubProfiles } from '../teams/api';

export type FormResult = 'W' | 'D' | 'L';

export type Standing = {
  id: string;
  club: string;
  badgeUrl: string;
  rank: number;
  points: number;
  goalDifference: number;
  form: FormResult[];
};

const standingsUrl = 'https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings';
const resultsUrl = 'https://raw.githubusercontent.com/oladeeayo/open-matchday/master/data/ENG_1_premier-league/results_2627.csv';
const resultAliases: Record<string, string> = {
  Brighton: 'Brighton & Hove Albion',
  Coventry: 'Coventry City',
  Hull: 'Hull City',
  Ipswich: 'Ipswich Town',
  Leeds: 'Leeds United',
  'Man City': 'Manchester City',
  'Man Utd': 'Manchester United',
  Newcastle: 'Newcastle United',
  "Nott'm Forest": 'Nottingham Forest',
  Spurs: 'Tottenham Hotspur',
};
const clubsByEspnId = new Map<string, { id: string; club: string }>(
  clubProfiles.map(([, club, id, espnId]) => [String(espnId), { id, club }]),
);

export function readRecentForm(csv: string): Map<string, FormResult[]> {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  // These leading columns contain simple date, club name and score fields.
  // Later CSV columns can contain quoted lists and are not used.
  if (!header?.startsWith('gw,date,time,home,away,ft_home,ft_away,')) {
    throw new Error('Unexpected results format');
  }
  const played = new Set<string>();
  const matches: { date: string; home: string; away: string; goalsHome: number; goalsAway: number }[] = [];
  for (const line of lines) {
    const [, day, time, home, away, goalsHome, goalsAway] = line.split(',', 7);
    if (!day || !home || !away || !/^\d{4}-\d{2}-\d{2}$/.test(day)
      || !/^\d+$/.test(goalsHome ?? '') || !/^\d+$/.test(goalsAway ?? '')) continue;
    const date = `${day}T${time ?? ''}`;
    const key = `${day}|${home}|${away}`;
    if (played.has(key)) continue;
    played.add(key);
    matches.push({ date, home, away, goalsHome: Number(goalsHome), goalsAway: Number(goalsAway) });
  }
  const form = new Map<string, FormResult[]>();
  function add(club: string, result: FormResult) {
    const name = resultAliases[club] ?? club;
    form.set(name, [...(form.get(name) ?? []), result].slice(-5));
  }
  for (const match of matches.sort((a, b) => a.date.localeCompare(b.date))) {
    const difference = match.goalsHome - match.goalsAway;
    add(match.home, difference > 0 ? 'W' : difference < 0 ? 'L' : 'D');
    add(match.away, difference < 0 ? 'W' : difference > 0 ? 'L' : 'D');
  }
  return form;
}

type EspnEntry = { team?: { id?: string }; stats?: { name: string; value?: number }[] };

export function readStandings(entries: EspnEntry[], form: Map<string, FormResult[]>): Standing[] {
  if (entries.length !== clubProfiles.length) throw new Error('Incomplete league table');
  const rows = entries.map((entry) => {
    const espnId = entry.team?.id;
    const identity = espnId && clubsByEspnId.get(espnId);
    if (!identity || !Array.isArray(entry.stats)) throw new Error('Unrecognised club in league table');
    const stats = new Map(entry.stats.map(({ name, value }) => [name, value]));
    const rank = stats.get('rank');
    const points = stats.get('points');
    const goalDifference = stats.get('pointDifferential');
    if (typeof rank !== 'number' || !Number.isInteger(rank) || rank < 1 || rank > clubProfiles.length
      || typeof points !== 'number' || !Number.isInteger(points)
      || typeof goalDifference !== 'number' || !Number.isInteger(goalDifference)) throw new Error('Invalid league statistics');
    return { ...identity, rank, points, goalDifference, form: form.get(identity.club) ?? [],
      badgeUrl: `https://a.espncdn.com/i/teamlogos/soccer/500/${espnId}.png` };
  });
  if (new Set(rows.map(({ id }) => id)).size !== clubProfiles.length) throw new Error('Duplicate club in league table');
  return rows.sort((a, b) => a.rank - b.rank);
}

export async function loadStandings(signal: AbortSignal): Promise<Standing[]> {
  const [standingsResponse, resultsResponse] = await Promise.all([
    fetch(standingsUrl, { signal }),
    fetch(resultsUrl, { signal }),
  ]);
  if (!standingsResponse.ok || !resultsResponse.ok) throw new Error('League table request failed');
  const [payload, csv] = await Promise.all([standingsResponse.json(), resultsResponse.text()]);
  const entries = payload?.children?.[0]?.standings?.entries;
  if (payload?.season?.year !== 2026 || !Array.isArray(entries)) throw new Error('Unexpected standings response');
  return readStandings(entries, readRecentForm(csv));
}
