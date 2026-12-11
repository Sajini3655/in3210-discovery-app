import { expect, test } from '@jest/globals';
import type { Team } from './api';
import { filterAndSortClubs } from './catalog';

const chelsea: Team = {
  id: '1', title: 'Chelsea', summary: 'Stamford Bridge', description: '', founded: 1905, location: 'London',
};
const arsenal: Team = {
  id: '2', title: 'Arsenal', summary: 'Emirates Stadium', description: '', founded: 1886, location: 'London',
};
const unknown: Team = { id: '3', title: 'Example FC', summary: 'Example Stadium', description: '' };

test('matches multiple search terms across club fields regardless of case', () => {
  expect(filterAndSortClubs([chelsea, arsenal], '  LONDON Emirates ', 'name')).toEqual([arsenal]);
});

test('sorts oldest first with unknown years last without changing saved order', () => {
  const saved = [unknown, chelsea, arsenal];
  expect(filterAndSortClubs(saved, '', 'oldest')).toEqual([arsenal, chelsea, unknown]);
  expect(saved).toEqual([unknown, chelsea, arsenal]);
});
