import type { Team } from './api';
import type { ClubMatch } from './matches';

export type LeagueMatch = { home: Team; away: Team; match: ClubMatch };

export function groupLeagueMatches(catalog: Team[], clubId?: string): Map<string, LeagueMatch[]> {
  const clubs = new Map(catalog.map((club) => [club.title, club]));
  const dates = new Map<string, LeagueMatch[]>();
  for (const home of catalog) {
    for (const match of home.matches ?? []) {
      if (!match.home) continue;
      const away = clubs.get(match.opponent);
      if (!away || (clubId && home.id !== clubId && away.id !== clubId)) continue;
      const group = dates.get(match.date) ?? [];
      group.push({ home, away, match });
      dates.set(match.date, group);
    }
  }
  for (const group of dates.values()) {
    group.sort((a, b) => (a.match.time ?? '99:99').localeCompare(b.match.time ?? '99:99')
      || a.home.title.localeCompare(b.home.title));
  }
  return dates;
}

export function initialMatchday(dates: string[], today: string): string | undefined {
  return dates.find((date) => date >= today) ?? dates[dates.length - 1];
}
