import type { Team } from './api';

export type ClubSort = 'name' | 'oldest';

export function filterAndSortClubs(clubs: Team[], query: string, sort: ClubSort): Team[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return clubs.filter((club) => {
    const searchable = [club.title, club.summary, club.location, club.nickname].join(' ').toLowerCase();
    return words.every((word) => searchable.includes(word));
  }).sort((left, right) => {
    if (sort === 'oldest') {
      const byYear = (left.founded ?? Number.MAX_SAFE_INTEGER) - (right.founded ?? Number.MAX_SAFE_INTEGER);
      if (byYear) return byYear;
    }
    return left.title.localeCompare(right.title);
  });
}
