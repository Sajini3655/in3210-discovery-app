import { expect, test } from '@jest/globals';
import { clubProfiles, mergeTeamProfile, parseTeamRecord } from './api';

test('reads stadium imagery, team banners, and valid accent colours from TheSportsDB', () => {
  expect(parseTeamRecord({
    idTeam: '1',
    strTeam: 'Chelsea',
    strStadiumThumb: 'https://example.com/stadium.jpg',
    strTeamBanner: 'https://example.com/banner.jpg',
    strColour1: '#034694',
  })).toMatchObject({
    stadiumImageUrl: 'https://example.com/stadium.jpg',
    teamBannerUrl: 'https://example.com/banner.jpg',
    accentColor: '#034694',
  });
});

test('ignores insecure or malformed profile image URLs and accent colours', () => {
  expect(parseTeamRecord({
    idTeam: '1',
    strTeam: 'Chelsea',
    strStadiumThumb: 'http://example.com/stadium.jpg',
    strTeamBanner: 'not-an-image-url',
    strColour1: 'javascript:alert(1)',
  })).toMatchObject({
    stadiumImageUrl: undefined,
    teamBannerUrl: undefined,
    accentColor: undefined,
  });
});

test('keeps canonical club facts when TheSportsDB returns conflicting profile metadata', () => {
  const canonical = {
    id: '133604',
    title: 'Arsenal',
    summary: 'Emirates Stadium',
    description: 'Arsenal was founded in 1886.',
    founded: 1886,
    location: 'London',
  };
  const provider = parseTeamRecord({
    idTeam: '133604',
    strTeam: 'Arsenal',
    intFormedYear: '1892',
    strStadium: 'Emirates Stadium',
    strLocation: 'Holloway, London, England',
    strDescriptionEN: 'Provider history.',
  });

  expect(mergeTeamProfile(canonical, provider)).toMatchObject({
    id: '133604',
    title: 'Arsenal',
    summary: 'Emirates Stadium',
    founded: 1886,
    location: 'London',
    description: 'Provider history.',
  });
});

test('uses the documented Bournemouth and Brentford canonical corrections', () => {
  const bournemouth = clubProfiles.find(([name]) => name === 'AFC Bournemouth');
  const brentford = clubProfiles.find(([name]) => name === 'Brentford FC');

  expect(bournemouth?.[6]).toBe(1899);
  expect(brentford?.[4]).toBe('Gtech Community Stadium');
});
