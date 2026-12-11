export type Team = {
  id: string;
  title: string;
  summary: string;
  description: string;
  badgeUrl?: string;
  founded?: number;
  location?: string;
  nickname?: string;
};

const baseUrl = 'https://www.thesportsdb.com/api/v1/json/123';
const fixtureUrl = 'https://raw.githubusercontent.com/openfootball/football.json/master/2026-27/en.1.json';

// The fixture feed determines league membership. TheSportsDB IDs keep saved clubs
// compatible, while these profile facts support search and sorting offline.
const clubProfiles = [
  ['AFC Bournemouth', 'Bournemouth', '134301', 349, 'Vitality Stadium', 'Bournemouth', 1899],
  ['Arsenal FC', 'Arsenal', '133604', 359, 'Emirates Stadium', 'London', 1886],
  ['Aston Villa FC', 'Aston Villa', '133601', 362, 'Villa Park', 'Birmingham', 1874],
  ['Brentford FC', 'Brentford', '134355', 337, 'Brentford Community Stadium', 'London', 1889],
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

async function fetchTeams(path: string, signal: AbortSignal): Promise<Team[]> {
  const response = await fetch(baseUrl + path, { signal });
  if (!response.ok) throw new Error('TheSportsDB request failed');

  const { teams } = await response.json();
  if (teams === null) return [];
  if (!Array.isArray(teams)) throw new Error('Unexpected team response');

  return teams.map((team) => {
    if (typeof team.idTeam !== 'string' || typeof team.strTeam !== 'string') {
      throw new Error('Invalid team record');
    }
    const year = Number(team.intFormedYear);
    return {
      id: team.idTeam,
      title: team.strTeam,
      summary: team.strStadium || team.strLeague || 'Football club',
      description: team.strDescriptionEN || 'Club history is unavailable.',
      badgeUrl: typeof team.strBadge === 'string' ? team.strBadge : undefined,
      founded: Number.isInteger(year) && year >= 1800 && year <= new Date().getFullYear() ? year : undefined,
      location: typeof team.strLocation === 'string' ? team.strLocation.trim() || undefined : undefined,
      nickname: typeof team.strKeywords === 'string' ? team.strKeywords.trim() || undefined : undefined,
    };
  });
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

  const teams = clubProfiles.filter(([name]) => names.has(name)).map(([, title, id, badgeId, summary, location, founded]) => ({
    id,
    title,
    summary,
    location,
    founded,
    badgeUrl: `https://a.espncdn.com/i/teamlogos/soccer/500/${badgeId}.png`,
    description: `${title} was founded in ${founded}. The club plays its home matches at ${summary}.`,
  }));
  if (names.size !== 20 || teams.length !== names.size) throw new Error('Incomplete Premier League roster');
  return teams;
}

export async function loadTeam(id: string, signal: AbortSignal) {
  const teams = await fetchTeams('/lookupteam.php?id=' + encodeURIComponent(id), signal);
  return teams.find((team) => team.id === id) ?? null;
}
