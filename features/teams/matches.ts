export type ClubMatch = {
  opponent: string;
  home: boolean;
  date: string;
  time?: string;
  score?: [number, number];
};

const leagueDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/London' });

export function leagueToday() {
  return leagueDate.format(new Date());
}

function readScore(value: unknown): [number, number] | undefined {
  if (Array.isArray(value) && value.length === 2
    && value.every((goals) => Number.isInteger(goals) && goals >= 0)) {
    return [value[0], value[1]];
  }
}

export function readClubMatches(
  fixtures: { team1: string; team2: string; date?: unknown; time?: unknown; score?: { ft?: unknown } }[],
  club: string,
  displayNames: ReadonlyMap<string, string>,
): ClubMatch[] {
  return fixtures.filter((match) => match.team1 === club || match.team2 === club).flatMap((match) => {
    if (typeof match.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(match.date)) return [];
    const home = match.team1 === club;
    const opponent = home ? match.team2 : match.team1;
    const score = readScore(match.score?.ft);
    return [{
      opponent: displayNames.get(opponent) ?? opponent,
      home,
      date: match.date,
      time: typeof match.time === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(match.time) ? match.time : undefined,
      score: score && !home ? [score[1], score[0]] as [number, number] : score,
    }];
  });
}

export function selectClubMatches(matches: ClubMatch[], today: string) {
  const ordered = [...matches].sort((left, right) =>
    left.date.localeCompare(right.date) || (left.time ?? '').localeCompare(right.time ?? ''));
  return {
    upcoming: ordered.filter((match) => !match.score && match.date >= today).slice(0, 3),
    recent: ordered.filter((match) => match.score && match.date <= today).reverse().slice(0, 5),
  };
}

export function retainKnownScores(matches: ClubMatch[], cached: ClubMatch[] = []): ClubMatch[] {
  const key = ({ date, opponent, home }: ClubMatch) => `${date}|${opponent}|${home}`;
  const scores = new Map(cached.filter((match) => match.score).map((match) => [key(match), match]));
  return matches.map((match) => match.score ? match : scores.get(key(match)) ?? match);
}
