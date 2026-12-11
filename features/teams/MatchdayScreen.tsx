import Feather from '@expo/vector-icons/Feather';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '../../store';
import { useThemedStyles } from '../../appearance';
import { spacing, touchTarget, type ThemeColors } from '../../theme';
import { TeamBadge } from './TeamScreens';
import { groupLeagueMatches, initialMatchday, type LeagueMatch } from './matchday';
import { leagueToday } from './matches';

const fullDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const asUtc = (day: string) => new Date(`${day}T00:00:00Z`);

export function MatchdayScreen({ offline, refresh, open, clubId, clearClub }: {
  offline: boolean; refresh: () => void; open: (id: string) => void;
  clubId?: string; clearClub: () => void;
}) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { catalog, favourites, refreshing, cacheReady, catalogError, updatedAt } = useAppSelector((state) => state.teams);
  const [selected, setSelected] = useState<string>();
  const [onlyFavourites, setOnlyFavourites] = useState(false);
  const groups = useMemo(() => groupLeagueMatches(catalog, clubId), [catalog, clubId]);
  const dates = useMemo(() => [...groups.keys()].sort(), [groups]);
  const today = leagueToday();
  const defaultDate = initialMatchday(dates, today);
  const day = selected && groups.has(selected) ? selected : defaultDate;
  const index = day ? dates.indexOf(day) : -1;
  const stripStart = Math.max(0, Math.min(index - 2, dates.length - 5));
  const savedIds = new Set(favourites.map(({ id }) => id));
  const matches = day ? groups.get(day) ?? [] : [];
  const club = clubId && (catalog.find(({ id }) => id === clubId) ?? favourites.find(({ id }) => id === clubId));
  const visible = !clubId && onlyFavourites ? matches.filter(({ home, away }) => savedIds.has(home.id) || savedIds.has(away.id)) : matches;

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={visible}
      keyExtractor={({ home, away }) => `${home.id}-${away.id}`}
      refreshing={!offline && refreshing}
      onRefresh={offline ? undefined : refresh}
      ItemSeparatorComponent={() => <View style={styles.separator} />}
      ListHeaderComponent={(
        <View style={styles.header}>
          <View style={styles.toolbar}>
            <Text accessibilityRole="header" style={styles.title}>Matchday</Text>
            {day && <Pressable accessibilityRole="button" accessibilityLabel="Jump to today or the next matchday"
              onPress={() => setSelected(undefined)} disabled={day === defaultDate}
              style={[styles.today, day === defaultDate && styles.disabled]}>
              <Text style={styles.actionText}>Today</Text>
            </Pressable>}
          </View>
          {clubId && (
            <View style={styles.clubFilter}>
              <Text accessibilityLiveRegion="polite" style={styles.clubFilterName}>{club ? club.title : 'Selected club'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Clear club filter" onPress={clearClub} style={styles.today}>
                <Text style={styles.actionText}>Show all clubs</Text>
              </Pressable>
            </View>
          )}
          {offline && updatedAt !== null && (
            <Text style={styles.count}>Schedule saved {new Date(updatedAt).toLocaleString()}</Text>
          )}
          {day && (
            <>
              <View style={styles.calendar}>
                <View style={styles.calendarHeader}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Previous matchday"
                    accessibilityState={{ disabled: index === 0 }} disabled={index === 0}
                    onPress={() => setSelected(dates[index - 1])} style={[styles.arrow, index === 0 && styles.disabled]}>
                    <Feather name="chevron-left" size={22} color={colors.onPitch} />
                  </Pressable>
                  <Text accessibilityLiveRegion="polite" style={styles.selectedDate}>{fullDate.format(asUtc(day))}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Next matchday"
                    accessibilityState={{ disabled: index === dates.length - 1 }} disabled={index === dates.length - 1}
                    onPress={() => setSelected(dates[index + 1])} style={[styles.arrow, index === dates.length - 1 && styles.disabled]}>
                    <Feather name="chevron-right" size={22} color={colors.onPitch} />
                  </Pressable>
                </View>
                <View style={styles.dateStrip}>
                  {dates.slice(stripStart, stripStart + 5).map((date) => (
                    <Pressable key={date} accessibilityRole="button" accessibilityLabel={fullDate.format(asUtc(date))}
                      accessibilityState={{ selected: day === date }} onPress={() => setSelected(date)}
                      style={[styles.date, day === date && styles.activeDate]}>
                      <Text style={day === date ? styles.activeDateText : styles.day}>{weekday.format(asUtc(date))}</Text>
                      <Text style={[styles.dateNumber, day === date && styles.activeDateText]}>{shortDate.format(asUtc(date))}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.toolbar}>
                <Text accessibilityLiveRegion="polite" style={styles.count}>
                  {visible.length} {visible.length === 1 ? 'match' : 'matches'}
                </Text>
                {!clubId && <Pressable accessibilityRole="button" accessibilityState={{ selected: onlyFavourites }}
                  accessibilityLabel="Favourites only" onPress={() => setOnlyFavourites((value) => !value)}
                  style={[styles.filter, onlyFavourites && styles.activeFilter]}>
                  <Feather name="heart" size={16} color={onlyFavourites ? colors.onAccent : colors.accent} />
                  <Text style={onlyFavourites ? styles.activeFilterText : styles.actionText}>Favourites only</Text>
                </Pressable>}
              </View>
            </>
          )}
          {!day && !!catalogError && !offline && (
            <Pressable accessibilityRole="button" onPress={refresh} style={styles.today}>
              <Text style={styles.actionText}>Try again</Text>
            </Pressable>
          )}
        </View>
      )}
      ListEmptyComponent={(
        <Text style={styles.empty}>
          {day && onlyFavourites ? (favourites.length ? 'None of your favourites play on this date.' : 'Save a club to filter its matches here.')
            : !cacheReady || refreshing ? 'Loading the schedule…'
              : offline ? 'Connect once to save the match schedule.'
                : 'No fixtures available. Refresh Discover to download the schedule.'}
        </Text>
      )}
      renderItem={({ item }) => <MatchdayRow item={item} offline={offline} today={today} favourite={savedIds.has(item.home.id) || savedIds.has(item.away.id)} open={open} />}
    />
  );
}

function MatchdayRow({ item: { home, away, match }, offline, today, favourite, open }: {
  item: LeagueMatch; offline: boolean; today: string; favourite: boolean; open: (id: string) => void;
}) {
  const { styles } = useThemedStyles(createStyles);
  const score = match.date <= today ? match.score : undefined;
  const past = match.date < today;
  return (
    <View style={[styles.match, favourite && styles.savedMatch]}>
      <View style={styles.matchStatus}>
        <Text style={[styles.matchStatusText, score && styles.completed]}>{score ? 'FT' : match.time ?? 'TBC'}</Text>
        <Text style={styles.statusDetail}>{score ? 'Full-time' : past ? 'No result' : match.time ? 'UK' : 'Kickoff'}</Text>
      </View>
      <View style={styles.teams}>
        {[home, away].map((team, index) => (
          <Pressable key={team.id} accessibilityRole="button"
            accessibilityLabel={`Open ${team.title}, ${index === 0 ? 'home' : 'away'}${score ? `, ${score[index]} goals` : ''}`}
            onPress={() => open(team.id)} style={({ pressed }) => [styles.team, pressed && styles.disabled]}>
            <TeamBadge team={team} compact offline={offline} />
            <Text style={styles.club}>{team.title}</Text>
            {score && <Text style={[styles.score, score[index] > score[1 - index] && styles.winner]}>{score[index]}</Text>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: spacing.lg },
  header: { gap: spacing.md, paddingBottom: spacing.sm },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { color: colors.text, fontSize: 27, fontWeight: '800', letterSpacing: -0.6 },
  today: { minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: spacing.md, alignSelf: 'flex-start' },
  actionText: { color: colors.accent, fontSize: 13, fontWeight: '700' },
  clubFilter: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs,
    paddingLeft: spacing.md, backgroundColor: colors.tint, borderRadius: 8 },
  clubFilterName: { flexShrink: 1, paddingVertical: spacing.sm, color: colors.text, fontSize: 15, fontWeight: '800' },
  calendar: { backgroundColor: colors.pitch, borderRadius: 14, padding: spacing.sm },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  selectedDate: { color: colors.onPitch, textAlign: 'center', flex: 1, fontSize: 16, fontWeight: '700' },
  dateStrip: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.xs },
  date: { flex: 1, minHeight: touchTarget, justifyContent: 'center', alignItems: 'center', gap: 2, borderRadius: 8, paddingVertical: spacing.xs },
  day: { color: colors.onPitchMuted, fontSize: 11, fontWeight: '600' },
  dateNumber: { color: colors.onPitch, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  activeDate: { backgroundColor: colors.tint },
  activeDateText: { color: colors.text, fontWeight: '800', textAlign: 'center' },
  disabled: { opacity: 0.45 },
  count: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  filter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: touchTarget,
    paddingHorizontal: spacing.md, borderRadius: 8, borderWidth: 1, borderColor: colors.border },
  activeFilter: { backgroundColor: colors.accent, borderColor: colors.accent },
  activeFilterText: { color: colors.onAccent, fontSize: 13, fontWeight: '700' },
  empty: { color: colors.muted, fontSize: 15, padding: spacing.md, lineHeight: 22 },
  separator: { height: spacing.sm },
  match: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 10,
    borderWidth: 1, borderColor: colors.border, borderLeftWidth: 3, paddingHorizontal: spacing.sm },
  savedMatch: { borderLeftColor: colors.accent },
  matchStatus: { width: 62, alignItems: 'center', gap: spacing.xs, paddingRight: spacing.xs },
  matchStatusText: { color: colors.text, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  completed: { color: colors.accent },
  statusDetail: { color: colors.muted, fontSize: 11 },
  teams: { flex: 1, borderLeftWidth: 1, borderLeftColor: colors.border, paddingHorizontal: spacing.sm },
  team: { flexDirection: 'row', alignItems: 'center', minHeight: touchTarget, gap: spacing.sm },
  club: { flex: 1, fontSize: 15, color: colors.text, fontWeight: '600' },
  score: { fontSize: 17, color: colors.muted, minWidth: 22, textAlign: 'right', fontVariant: ['tabular-nums'] },
  winner: { color: colors.text, fontWeight: '800' },
});
