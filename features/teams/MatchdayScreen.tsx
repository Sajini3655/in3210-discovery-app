import Feather from '@expo/vector-icons/Feather';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppSelector } from '../../store';
import { EmptyState, Notice, ScreenHeader } from '../../components/ui';
import { useTheme, fontSize, radius, spacing, touchTarget, type ThemeColors } from '../../theme';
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
  const { colors } = useTheme();
  const styles = createStyles(colors);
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
  const loading = catalog.length === 0 && (!cacheReady || refreshing);
  const emptyTitle = onlyFavourites ? 'No favourite fixtures this day' : offline ? 'Schedule not available offline' : 'No fixtures found';
  const emptyDescription = onlyFavourites
    ? favourites.length ? 'Try another matchday or save more clubs to your favourites.' : 'Save clubs to filter their upcoming matches here.'
    : offline ? 'Connect to download the league schedule for offline use.'
      : 'Try refreshing Discover to download the latest schedule.';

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
          <ScreenHeader title="Matchday"
            subtitle={club ? `Fixtures for ${club.title}` : 'Premier League fixtures and results'}
            accessory={(
              <View style={styles.headerTools}>
                {day ? <Pressable accessibilityRole="button" accessibilityLabel="Jump to today or the next matchday"
                  onPress={() => setSelected(undefined)} disabled={day === defaultDate}
                  style={[styles.today, day === defaultDate && styles.todayDisabled]}>
                  <Text style={[styles.todayText, day === defaultDate && styles.todayDisabledText]}>Today</Text>
                </Pressable> : null}
              </View>
            )} />
          {clubId && (
            <View style={styles.clubFilter}>
              <Text accessibilityLiveRegion="polite" style={styles.clubFilterName}>{club ? club.title : 'Selected club'}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Clear club filter" onPress={clearClub}
                style={[styles.today, styles.showAll]}>
                <Text style={styles.actionText}>Show all clubs</Text>
              </Pressable>
            </View>
          )}
          {offline && updatedAt !== null && (
            <Text style={styles.savedAt}>Saved for offline · {new Date(updatedAt).toLocaleString()}</Text>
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
          {!offline && catalog.length > 0 && catalogError
            ? <Notice message={catalogError} tone="error" actionLabel="Refresh" onAction={refresh} /> : null}
        </View>
      )}
      ListEmptyComponent={loading ? (
        <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={styles.emptyDescription}>Loading fixtures…</Text></View>
      ) : (
        <EmptyState icon={onlyFavourites ? 'heart' : 'calendar'} title={emptyTitle}
          description={emptyDescription} actionLabel={!offline && catalogError ? 'Refresh' : undefined}
          onAction={!offline && catalogError ? refresh : undefined} />
      )}
      renderItem={({ item }) => <MatchdayRow item={item} offline={offline} today={today} favourite={savedIds.has(item.home.id) || savedIds.has(item.away.id)} open={open} />}
    />
  );
}

function MatchdayRow({ item: { home, away, match }, offline, today, favourite, open }: {
  item: LeagueMatch; offline: boolean; today: string; favourite: boolean; open: (id: string) => void;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const score = match.date <= today ? match.score : undefined;
  const past = match.date < today;
  return (
    <View style={[styles.match, favourite && styles.savedMatch]}>
      <View style={styles.matchStatus}>
        <Text style={[styles.matchStatusText, !score && styles.kickoffTime, score && styles.completed]}>
          {score ? 'FT' : match.time ?? 'TBC'}
        </Text>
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

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
    header: { gap: spacing.sm, paddingBottom: spacing.md },
    headerTools: { flexDirection: 'row', alignItems: 'center' },
    toolbar: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
    today: {
      minHeight: touchTarget,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      alignSelf: 'flex-start',
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    todayDisabled: { backgroundColor: colors.elevated },
    todayText: { color: colors.onAccent, fontSize: fontSize.small, fontWeight: '700' },
    todayDisabledText: { color: colors.muted },
    showAll: { backgroundColor: colors.tint },
    actionText: { color: colors.accent, fontSize: fontSize.caption, fontWeight: '700' },
    clubFilter: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.xs,
      paddingLeft: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    clubFilterName: { flexShrink: 1, paddingVertical: spacing.sm, color: colors.text, fontSize: fontSize.small, fontWeight: '700' },
    savedAt: { color: colors.muted, fontSize: fontSize.caption, paddingBottom: spacing.xs },
    calendar: { backgroundColor: colors.pitch, borderRadius: radius.md, padding: spacing.xs },
    calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    arrow: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
    selectedDate: { color: colors.onPitch, textAlign: 'center', flex: 1, fontSize: fontSize.body, fontWeight: '700' },
    dateStrip: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xxs, marginTop: spacing.xxs },
    date: {
      flex: 1,
      minWidth: 0,
      minHeight: touchTarget,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 2,
      borderRadius: radius.sm,
      paddingVertical: spacing.xs,
    },
    day: { color: colors.onPitchMuted, fontSize: fontSize.caption, fontWeight: '700' },
    dateNumber: { color: colors.onPitch, fontSize: fontSize.caption, fontWeight: '700', textAlign: 'center' },
    activeDate: { backgroundColor: colors.accent },
    activeDateText: { color: colors.onAccent, fontWeight: '700', textAlign: 'center' },
    disabled: { opacity: 0.45 },
    count: { color: colors.text, fontSize: fontSize.small, fontWeight: '700' },
    filter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: touchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    activeFilter: { backgroundColor: colors.accent, borderColor: colors.accent },
    activeFilterText: { color: colors.onAccent, fontSize: fontSize.caption, fontWeight: '700' },
    loading: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
    emptyDescription: { color: colors.muted, fontSize: fontSize.body, lineHeight: 22, textAlign: 'center' },
    separator: { height: 0 },
    match: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      paddingHorizontal: spacing.xs,
      paddingVertical: spacing.xxs,
    },
    savedMatch: { backgroundColor: colors.tint, borderLeftWidth: 2, borderLeftColor: colors.accent },
    matchStatus: { width: 62, alignItems: 'center', gap: spacing.xxs, paddingRight: spacing.xs },
    matchStatusText: { color: colors.text, fontSize: fontSize.small, fontWeight: '700', fontVariant: ['tabular-nums'] },
    kickoffTime: { fontSize: fontSize.title },
    completed: { color: colors.accent },
    statusDetail: { color: colors.muted, fontSize: fontSize.caption },
    teams: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border, paddingLeft: spacing.sm },
    team: { flexDirection: 'row', alignItems: 'center', minHeight: touchTarget, gap: spacing.sm },
    club: { flex: 1, minWidth: 0, fontSize: fontSize.small, color: colors.text, fontWeight: '600' },
    score: { fontSize: fontSize.title, color: colors.text, fontWeight: '600', minWidth: 24, textAlign: 'right', fontVariant: ['tabular-nums'] },
    winner: { color: colors.text, fontWeight: '800' },
  });
}
