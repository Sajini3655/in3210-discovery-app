import { expect, test } from '@jest/globals';
import { readClubMatches, retainKnownScores, selectClubMatches } from './matches';
import { readCatalogSnapshot } from './state';

test('keeps away scores in club order and reads matches from an offline catalogue', () => {
  const matches = readClubMatches([
    { team1: 'Arsenal FC', team2: 'Chelsea FC', date: '2026-12-06', score: { ft: [1, 3] } },
    { team1: 'Chelsea FC', team2: 'Arsenal FC', date: '2026-11-29', score: { ft: [0, 0] } },
    { team1: 'Chelsea FC', team2: 'Arsenal FC', date: '2026-12-01' },
    { team1: 'Chelsea FC', team2: 'Arsenal FC', date: '2026-12-20', time: '20:00' },
    { team1: 'Arsenal FC', team2: 'Chelsea FC', date: '2026-12-12', time: '15:00' },
  ], 'Chelsea FC', new Map([['Arsenal FC', 'Arsenal']]));

  const cached = readCatalogSnapshot(JSON.stringify({
    catalog: [{ id: '133610', title: 'Chelsea', summary: 'Stamford Bridge', description: '', matches }],
    updatedAt: 123,
  }));
  const { upcoming, recent } = selectClubMatches(cached.catalog[0].matches ?? [], '2026-12-11');
  expect(upcoming.map(({ date, time }) => [date, time])).toEqual([
    ['2026-12-12', '15:00'], ['2026-12-20', '20:00'],
  ]);
  expect(recent.map(({ home, opponent, score }) => [home, opponent, score])).toEqual([
    [false, 'Arsenal', [3, 1]], [true, 'Arsenal', [0, 0]],
  ]);
});

test('keeps a saved score when the fixture feed has not published it yet', () => {
  const match = { opponent: 'Liverpool', home: true, date: '2026-12-05' };
  const saved = { ...match, score: [3, 0] as [number, number] };
  expect(retainKnownScores([match], [saved])).toEqual([saved]);
});
