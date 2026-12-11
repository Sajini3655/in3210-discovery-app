import { expect, test } from '@jest/globals';
import type { Team } from './api';
import { groupLeagueMatches, initialMatchday } from './matchday';

const club = (id: string, title: string, matches: Team['matches']): Team =>
  ({ id, title, summary: '', description: '', matches });

test('groups cached fixtures once per match with home and away clubs in the right order', () => {
  const date = '2026-12-12';
  const clubs = [
    club('1', 'Chelsea', [{ date, time: '17:30', opponent: 'Arsenal', home: true, score: [2, 1] }]),
    club('2', 'Arsenal', [{ date, time: '17:30', opponent: 'Chelsea', home: false, score: [1, 2] }]),
    club('3', 'Fulham', [{ date, time: '15:00', opponent: 'Brentford', home: true }]),
    club('4', 'Brentford', [{ date, time: '15:00', opponent: 'Fulham', home: false }]),
  ];
  const saved = JSON.parse(JSON.stringify(clubs)) as Team[];
  expect(groupLeagueMatches(saved).get(date)?.map(({ home, away, match }) => [home.id, away.id, match.score]))
    .toEqual([['3', '4', undefined], ['1', '2', [2, 1]]]);
  expect(groupLeagueMatches(saved, '1').get(date)?.map(({ home, away }) => [home.id, away.id])).toEqual([['1', '2']]);
  expect(groupLeagueMatches(saved, '2').get(date)?.map(({ home, away }) => [home.id, away.id])).toEqual([['1', '2']]);
  expect(groupLeagueMatches(saved, 'missing').size).toBe(0);
});

test('starts on today, then the next fixture date, then the final available date', () => {
  const dates = ['2026-12-05', '2026-12-12', '2026-12-13'];
  expect(initialMatchday(dates, '2026-12-12')).toBe('2026-12-12');
  expect(initialMatchday(dates, '2026-12-11')).toBe('2026-12-12');
  expect(initialMatchday(dates, '2026-12-20')).toBe('2026-12-13');
  expect(initialMatchday([], '2026-12-11')).toBeUndefined();
});
