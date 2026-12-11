import Feather from '@expo/vector-icons/Feather';
import { FlatList, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useAppSelector } from '../../store';
import { useThemedStyles } from '../../appearance';
import { spacing, touchTarget, type ThemeColors } from '../../theme';
import type { FormResult } from './api';

const resultLabels = { W: 'Win', D: 'Draw', L: 'Loss' } satisfies Record<FormResult, string>;

export function StandingsScreen({ offline, refresh, open }: {
  offline: boolean; refresh: () => void; open: (id: string) => void;
}) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { snapshot, ready, refreshing, error } = useAppSelector((state) => state.standings);
  const favourites = useAppSelector((state) => state.teams.favourites);
  const { width } = useWindowDimensions();
  const showCrests = !offline && width >= 380;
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
        <>
          <View style={styles.heading}>
            <View style={styles.club}>
              <Text accessibilityRole="header" style={styles.title}>League table</Text>
              <Text style={styles.meta}>Premier League · 2026–27</Text>
            </View>
            {!offline && (
              <Pressable accessibilityRole="button" accessibilityLabel="Refresh league table" disabled={refreshing}
                onPress={refresh} style={styles.refresh}>
                <Feather name="refresh-cw" size={18} color={colors.accent} />
              </Pressable>
            )}
          </View>
          {snapshot && (
            <Text style={styles.status}>
              {offline || error ? 'Saved table' : 'Updated'} · {new Date(snapshot.updatedAt).toLocaleString()}
            </Text>
          )}
          {!!error && !offline && <Text accessibilityRole="alert" style={styles.status}>{error}</Text>}
          {snapshot && (
            <View style={[styles.row, styles.columnHeader]}>
              <Text accessibilityLabel="Position" style={[styles.label, styles.rank]}>#</Text>
              <Text style={[styles.label, styles.club]}>Club</Text>
              <Text accessibilityLabel="Goal difference" style={[styles.label, styles.number]}>GD</Text>
              <Text accessibilityLabel="Points" style={[styles.label, styles.number]}>Pts</Text>
              <Text accessibilityLabel="Last five matches, newest on the right" style={[styles.label, styles.form]}>Last 5</Text>
            </View>
          )}
        </>
      )}
      ListEmptyComponent={(
        <Text style={styles.status}>
          {offline ? 'Connect once to save the league table for offline use.'
            : !ready || refreshing || !error ? 'Loading standings…' : 'Use Refresh to try again.'}
        </Text>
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
              {showCrests && <Image source={{ uri: item.badgeUrl }} resizeMode="contain" style={styles.crest} accessible={false} />}
              <Text numberOfLines={2} style={[styles.club, styles.clubName]}>{item.club}</Text>
              {saved && width >= 410 && <Feather name="heart" size={12} color={colors.accent} />}
            </View>
            <Text style={styles.number}>{goalDifference}</Text>
            <Text style={[styles.number, styles.points]}>{item.points}</Text>
            <View style={[styles.form, styles.formResults]}>
              {item.form.length ? item.form.map((result, index) => (
                <Text key={index} style={[styles.result, styles[result]]}>{result}</Text>
              )) : <Text style={styles.meta}>—</Text>}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: spacing.md, paddingBottom: spacing.xl },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  title: { color: colors.text, fontSize: 27, fontWeight: '800', letterSpacing: -0.6 },
  meta: { color: colors.muted, fontSize: 13 },
  status: { color: colors.muted, fontSize: 13, marginBottom: spacing.md },
  refresh: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 54, borderBottomWidth: 1,
    borderBottomColor: colors.border, borderLeftWidth: 3, borderLeftColor: 'transparent', paddingHorizontal: spacing.xs },
  columnHeader: { backgroundColor: colors.pitch, minHeight: 38, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomWidth: 0 },
  label: { color: colors.onPitch, fontSize: 12, fontWeight: '700' },
  rank: { width: 23, textAlign: 'center', fontVariant: ['tabular-nums'] },
  rankValue: { color: colors.muted },
  club: { flex: 1, minWidth: 0 },
  clubCell: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  clubName: { color: colors.text, fontSize: 14, fontWeight: '700' },
  crest: { height: 20, width: 20, backgroundColor: colors.crestSurface, borderRadius: 4 },
  number: { width: 27, color: colors.text, textAlign: 'center', fontSize: 13, fontVariant: ['tabular-nums'] },
  points: { color: colors.text, fontWeight: '800' },
  form: { width: 96, textAlign: 'center' },
  formResults: { flexDirection: 'row', justifyContent: 'flex-end', gap: 2 },
  result: { width: 17, lineHeight: 20, fontSize: 11, fontWeight: '800', textAlign: 'center', borderRadius: 3, overflow: 'hidden' },
  W: { color: colors.win, backgroundColor: colors.winSurface },
  D: { color: colors.draw, backgroundColor: colors.tint },
  L: { color: colors.loss, backgroundColor: colors.lossSurface },
  saved: { backgroundColor: colors.tint, borderLeftColor: colors.accent },
  pressed: { opacity: 0.65 },
});
