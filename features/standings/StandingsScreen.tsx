import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useAppSelector } from '../../store';
import { EmptyState, Notice, ScreenHeader } from '../../components/ui';
import { useTheme, fontSize, radius, spacing, touchTarget, type ThemeColors } from '../../theme';
import type { FormResult } from './api';

const resultLabels = { W: 'Win', D: 'Draw', L: 'Loss' } satisfies Record<FormResult, string>;
const updatedAtFormat = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function StandingsScreen({ offline, refresh, open }: {
  offline: boolean; refresh: () => void; open: (id: string) => void;
}) {
  const { colors } = useTheme();
  const { snapshot, ready, refreshing, error } = useAppSelector((state) => state.standings);
  const favourites = useAppSelector((state) => state.teams.favourites);
  const { width } = useWindowDimensions();
  const compact = width < 360;
  const styles = createStyles(colors, compact);
  const showCrests = !offline && width >= 400;
  const savedIds = new Set(favourites.map(({ id }) => id));

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={snapshot?.rows}
      keyExtractor={({ id }) => id}
      refreshing={!offline && refreshing}
      onRefresh={offline ? undefined : refresh}
      ListHeaderComponent={(
        <View style={styles.listHeader}>
          <ScreenHeader title="Standings" subtitle="Premier League · 2026–27 season"
            accessory={(
              <View style={styles.headerTools}>
                {!offline ? <Pressable accessibilityRole="button" accessibilityLabel="Refresh league table" disabled={refreshing}
                  onPress={refresh} style={styles.refresh}>
                  <Feather name="refresh-cw" size={18} color={colors.accent} />
                </Pressable> : null}
              </View>
            )} />
          {snapshot && (
            <Text style={styles.freshness}>
              <Feather name={offline || error ? 'archive' : 'check-circle'} size={13} color={colors.muted} />
              {' '}
              {offline || error ? 'Saved table' : 'Updated'} · {updatedAtFormat.format(new Date(snapshot.updatedAt))}
            </Text>
          )}
          {!!snapshot && !!error && !offline ? <Notice message={error} tone="error" /> : null}
          {snapshot && (
            <View style={[styles.row, styles.columnHeader, compact && styles.compactRow]}>
              <Text accessibilityLabel="Position" style={[styles.label, styles.rank]}>#</Text>
              <Text style={[styles.label, styles.club]}>Club</Text>
              <Text accessibilityLabel="Goal difference" style={[styles.label, styles.number, styles.columnNumber]}>GD</Text>
              <Text accessibilityLabel="Points" style={[styles.label, styles.number, styles.columnNumber]}>Pts</Text>
              <Text accessibilityLabel="Last five matches, newest on the right" style={[styles.label, styles.form]}>Last 5</Text>
            </View>
          )}
        </View>
      )}
      ListEmptyComponent={!ready || refreshing ? (
        <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={styles.meta}>Loading standings…</Text></View>
      ) : (
        <EmptyState icon="bar-chart-2" title={offline ? 'Standings not saved yet' : 'Standings unavailable'}
          description={offline ? 'Connect to download the league table for offline use.' : 'The league table could not be loaded. Try again.'}
          actionLabel={!offline ? 'Refresh table' : undefined} onAction={!offline ? refresh : undefined} />
      )}
      renderItem={({ item }) => {
        const saved = savedIds.has(item.id);
        const goalDifference = item.goalDifference > 0 ? `+${item.goalDifference}` : String(item.goalDifference);
        const formLabel = item.form.length ? item.form.map((result) => resultLabels[result]).join(', ') : 'unavailable';
        return (
          <Pressable accessibilityRole="button" onPress={() => open(item.id)}
            accessibilityLabel={`Position ${item.rank}, ${item.club}${saved ? ', favourite' : ''}, ${item.points} points, goal difference ${goalDifference}, form ${formLabel}`}
            style={({ pressed }) => [styles.row, saved && styles.saved, pressed && styles.pressed]}>
            <Text style={[styles.rank, styles.rankValue]}>{item.rank}</Text>
            <View style={styles.clubCell}>
              <StandingBadge url={item.badgeUrl} visible={showCrests} />
              <Text numberOfLines={2} style={[styles.club, styles.clubName]}>{item.club}</Text>
              {saved && width >= 410 && <Feather name="heart" size={12} color={colors.accent} />}
            </View>
            <Text style={[styles.number, compact && styles.compactNumber]}>{goalDifference}</Text>
            <Text style={[styles.number, styles.points, compact && styles.compactNumber]}>{item.points}</Text>
            <View style={[styles.form, styles.formResults, compact && styles.compactForm]}>
              {item.form.length ? item.form.map((result, index) => (
                <Text key={index} accessibilityLabel={resultLabels[result]}
                  style={[styles.result, styles[result], compact && styles.compactResult]}>{result}</Text>
              )) : <Text style={styles.meta}>—</Text>}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

function StandingBadge({ url, visible }: { url: string; visible: boolean }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const styles = createStyles(colors, false);
  return (
    <View style={styles.crestContainer} accessible={false}>
      <Feather name="shield" size={16} color={colors.accent} />
      {visible && !failed ? <Image source={{ uri: url }} resizeMode="contain" style={styles.crest}
        onError={() => setFailed(true)} /> : null}
    </View>
  );
}

function createStyles(colors: ThemeColors, compact: boolean) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
    listHeader: { paddingBottom: spacing.xs },
    headerTools: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
    refresh: {
      minWidth: touchTarget,
      minHeight: touchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.md,
    },
    freshness: { color: colors.muted, fontSize: fontSize.caption, marginBottom: spacing.md },
    meta: { color: colors.muted, fontSize: fontSize.caption },
    loading: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: compact ? spacing.xxs : spacing.xs,
      minHeight: 52,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      borderLeftWidth: 2,
      borderLeftColor: 'transparent',
      paddingHorizontal: compact ? spacing.xs : spacing.sm,
      backgroundColor: colors.surface,
    },
    compactRow: { paddingHorizontal: spacing.xxs, gap: spacing.xxs },
    columnHeader: {
      backgroundColor: colors.pitch,
      minHeight: 40,
      borderBottomWidth: 0,
      borderTopLeftRadius: radius.sm,
      borderTopRightRadius: radius.sm,
    },
    label: { color: colors.onPitch, fontSize: fontSize.caption, fontWeight: '700' },
    rank: { width: 24, textAlign: 'center', fontVariant: ['tabular-nums'] },
    rankValue: { color: colors.muted, fontSize: fontSize.caption },
    club: { flex: 1, minWidth: 0 },
    clubCell: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    clubName: { color: colors.text, fontSize: fontSize.caption, fontWeight: '600' },
    crestContainer: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
    crest: { position: 'absolute', height: 22, width: 22 },
    number: {
      width: compact ? 28 : 32,
      textAlign: 'right',
      color: colors.muted,
      fontSize: fontSize.caption,
      fontVariant: ['tabular-nums'],
      paddingRight: spacing.xxs,
    },
    columnNumber: { color: colors.onPitch, fontWeight: '700' },
    compactNumber: { width: 25, fontSize: 11 },
    points: { color: colors.text, fontWeight: '700' },
    form: { width: compact ? 78 : 102, textAlign: 'center' },
    formResults: { flexDirection: 'row', justifyContent: 'flex-end', gap: 2 },
    compactForm: { width: 74 },
    result: { width: 18, lineHeight: 21, fontSize: 11, fontWeight: '700', textAlign: 'center', borderRadius: 3, overflow: 'hidden' },
    compactResult: { width: 14, lineHeight: 19, fontSize: 10 },
    W: { color: colors.winText, backgroundColor: colors.winBackground },
    D: { color: colors.drawText, backgroundColor: colors.tint },
    L: { color: colors.lossText, backgroundColor: colors.lossBackground },
    saved: { backgroundColor: colors.tint, borderLeftColor: colors.accent },
    pressed: { opacity: 0.65 },
  });
}
