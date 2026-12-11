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

export function loadTeams(signal: AbortSignal) {
  return fetchTeams('/search_all_teams.php?l=English_Premier_League', signal);
}

export async function loadTeam(id: string, signal: AbortSignal) {
  const teams = await fetchTeams('/lookupteam.php?id=' + encodeURIComponent(id), signal);
  return teams.find((team) => team.id === id) ?? null;
}
