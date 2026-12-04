import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../store';
import { colors, fontSize, spacing, touchTarget } from '../../theme';
import { loadTeam, type Team } from './api';
import { saveFavourite } from './state';

function TeamBadge({ team, offline }: { team: Team; offline: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = team.badgeUrl;
  return (
    <View style={styles.badge} accessible={false}>
      {!offline && url && failedUrl !== url
        ? <Image source={{ uri: url }} style={styles.badgeImage} onError={() => setFailedUrl(url)} />
        : <Feather name="shield" size={22} color={colors.accent} />}
    </View>
  );
}

function FavouriteButton({ team, compact }: { team: Team; compact?: boolean }) {
  const dispatch = useAppDispatch();
  const saved = useAppSelector((state) => state.teams.favourites.some((item) => item.id === team.id));
  const disabled = useAppSelector((state) => !state.teams.favouritesReady || state.teams.saving);
  const action = saved ? 'Remove from favourites' : 'Add to favourites';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${action}: ${team.title}`}
      accessibilityState={{ disabled, selected: saved }}
      disabled={disabled}
      onPress={() => void dispatch(saveFavourite(team))}
      style={[styles.button, saved && styles.saved, disabled && styles.pressed]}
    >
      <Feather name="heart" size={20} color={saved ? colors.onAccent : colors.accent} />
      {!compact && <Text style={saved ? styles.onAccent : styles.link}>{action}</Text>}
    </Pressable>
  );
}

export function TeamList({ saved, offline, refresh, open }: {
  saved?: boolean;
  offline: boolean;
  refresh: () => void;
  open: (id: string) => void;
}) {
  const { catalog, favourites, cacheReady, favouritesReady, refreshing, catalogError, favouritesError } =
    useAppSelector((state) => state.teams);
  const loading = !cacheReady || refreshing;
  const empty = saved
    ? favouritesReady ? 'Save clubs from Discover to find them here.' : favouritesError ? '' : 'Loading favourites…'
    : loading ? 'Loading clubs…'
      : offline ? 'Connect to the internet to load clubs for the first time.' : catalogError ? '' : 'No clubs found.';
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={saved ? favourites : catalog}
      keyExtractor={(team) => team.id}
      refreshing={!saved && !offline && refreshing}
      onRefresh={saved || offline ? undefined : refresh}
      ListHeaderComponent={
        <View style={styles.section}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.headerTitle}>{saved ? 'Favourites' : 'Discover'}</Text>
            {!saved && <Text style={styles.onAccent}>English Premier League</Text>}
          </View>
          {!saved && !offline && catalogError ? (
            <View style={styles.section}>
              <Text accessibilityRole="alert" style={styles.body}>{catalogError}</Text>
              <Pressable accessibilityRole="button" onPress={refresh} style={styles.button}>
                <Text style={styles.link}>Try again</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={empty ? <Text style={styles.body}>{empty}</Text> : undefined}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Pressable accessibilityRole="button" onPress={() => open(item.id)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <TeamBadge key={item.id} team={item} offline={offline} />
            <View style={styles.itemText}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.summary}</Text>
            </View>
          </Pressable>
          <FavouriteButton team={item} compact />
        </View>
      )}
    />
  );
}

export function TeamDetails({ id, offline }: { id: string; offline: boolean }) {
  const [detail, setDetail] = useState<Team | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const snapshot = useAppSelector(({ teams }) => teams.catalog.find((team) => team.id === id)
    ?? teams.favourites.find((team) => team.id === id));
  const team = detail ?? snapshot;

  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    void loadTeam(id, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setError(!result);
      if (result) setDetail(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [id, offline, attempt]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {team ? (
        <>
          <TeamBadge team={team} offline={offline} />
          <Text accessibilityRole="header" style={styles.heading}>{team.title}</Text>
          <Text style={styles.body}>{team.summary}</Text>
          <Text style={styles.body}>{team.description}</Text>
          <FavouriteButton team={team} />
        </>
      ) : (
        <Text style={styles.body}>
          {offline || error ? 'Club details are unavailable.' : 'Loading club details…'}
        </Text>
      )}
      {!offline && error && (
        <Pressable accessibilityRole="button" onPress={() => {
          setError(false);
          setAttempt((value) => value + 1);
        }} style={styles.button}>
          <Text style={styles.link}>Retry club details</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg, width: '100%', maxWidth: 760, alignSelf: 'center' },
  section: { gap: spacing.sm },
  header: { borderRadius: 16, backgroundColor: colors.accent, padding: spacing.xl },
  headerTitle: { color: colors.onAccent, fontSize: fontSize.heading, fontWeight: '700' },
  heading: { color: colors.text, fontSize: fontSize.heading, fontWeight: '700' },
  title: { color: colors.text, fontSize: fontSize.title, fontWeight: '600' },
  body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 24 },
  link: { color: colors.accent, fontSize: fontSize.body, fontWeight: '600' },
  onAccent: { color: colors.onAccent, fontSize: fontSize.body, fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: 16, backgroundColor: colors.surface, padding: spacing.lg },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  itemText: { flex: 1, gap: spacing.xs },
  badge: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  badgeImage: { width: 32, height: 32, resizeMode: 'contain' },
  button: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', minHeight: touchTarget, minWidth: touchTarget, paddingHorizontal: spacing.md, borderRadius: 12, backgroundColor: colors.tint },
  saved: { backgroundColor: colors.accent },
  pressed: { opacity: 0.6 },
});
