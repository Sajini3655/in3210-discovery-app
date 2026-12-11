import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../store';
import { colors, fontSize, spacing, touchTarget } from '../../theme';
import { loadTeam, type Team } from './api';
import { filterAndSortClubs, type ClubSort } from './catalog';
import { leagueToday, selectClubMatches, type ClubMatch } from './matches';
import { saveFavourite } from './state';

const stadiumPhoto = require('../../assets/emirates-stadium.jpg');

function TeamBadge({ team, offline, large }: { team: Team; offline: boolean; large?: boolean }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = team.badgeUrl;
  return (
    <View style={[styles.badge, large && styles.largeBadge]} accessible={false}>
      {!offline && url && failedUrl !== url
        ? <Image source={{ uri: url }} style={[styles.badgeImage, large && styles.largeBadgeImage]} onError={() => setFailedUrl(url)} />
        : <Feather name="shield" size={large ? 34 : 22} color={colors.accent} />}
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

const sortOptions = [
  { value: 'name', label: 'Name A–Z' },
  { value: 'oldest', label: 'Oldest clubs' },
] as const;

export function TeamList({ saved, offline, refresh, open }: {
  saved?: boolean;
  offline: boolean;
  refresh: () => void;
  open: (id: string) => void;
}) {
  const { catalog, favourites, cacheReady, favouritesReady, refreshing, catalogError, favouritesError, updatedAt } =
    useAppSelector((state) => state.teams);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ClubSort>('name');
  const source = saved ? favourites : catalog;
  const teams = filterAndSortClubs(source, query, sort);
  const loading = !cacheReady || refreshing;
  const empty = source.length && query.trim() ? 'No clubs match your search.'
    : saved
    ? favouritesReady ? 'Save clubs from Discover to find them here.' : favouritesError ? '' : 'Loading favourites…'
    : loading ? 'Loading clubs…'
      : offline ? 'Connect to the internet to load clubs for the first time.' : catalogError ? '' : 'No clubs found.';
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={teams}
      keyboardShouldPersistTaps="handled"
      keyExtractor={(team) => team.id}
      refreshing={!saved && !offline && refreshing}
      onRefresh={saved || offline ? undefined : refresh}
      ListHeaderComponent={
        <View style={styles.section}>
          <View style={styles.hero}>
            {!saved && (
              <View style={styles.heroPhotoFrame}>
                <Image source={stadiumPhoto} resizeMode="cover" style={styles.heroPhoto} accessible={false} />
                <Text style={styles.photoCaption}>Emirates Stadium</Text>
              </View>
            )}
            <View style={styles.heroBody}>
              {!saved && <Text style={styles.kicker}>ENGLISH PREMIER LEAGUE</Text>}
              <Text accessibilityRole="header" style={styles.headerTitle}>{saved ? 'Favourites' : 'Discover'}</Text>
              <Text style={styles.heroCopy}>
                {saved ? `${favourites.length} saved ${favourites.length === 1 ? 'club' : 'clubs'}`
                  : `${catalog.length} clubs to explore`}
              </Text>
              {!saved && updatedAt !== null && (
                <Text style={styles.heroMeta}>
                  {offline ? 'Cached' : 'Updated'} {new Date(updatedAt).toLocaleString()}
                </Text>
              )}
            </View>
          </View>
          {source.length > 0 && (
            <View style={styles.controls}>
              <View style={styles.search}>
                <Feather name="search" size={19} color={colors.accent} />
                <TextInput
                  accessibilityLabel={saved ? 'Search favourites' : 'Search clubs'}
                  placeholder="Club, stadium, or city"
                  placeholderTextColor={colors.muted}
                  value={query}
                  onChangeText={setQuery}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={styles.searchInput}
                />
                {!!query && (
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear search"
                    onPress={() => setQuery('')} style={styles.clear}>
                    <Feather name="x" size={19} color={colors.accent} />
                  </Pressable>
                )}
              </View>
              <View style={styles.filters}>
                {sortOptions.map((option) => (
                  <Pressable key={option.value} accessibilityRole="button"
                    accessibilityState={{ selected: sort === option.value }}
                    onPress={() => setSort(option.value)}
                    style={[styles.chip, sort === option.value && styles.saved]}>
                    <Text style={sort === option.value ? styles.onAccent : styles.link}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text accessibilityLiveRegion="polite" style={styles.meta}>
                {query.trim() ? `${teams.length} of ${source.length} clubs` : `${teams.length} ${teams.length === 1 ? 'club' : 'clubs'}`}
              </Text>
            </View>
          )}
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
      ListEmptyComponent={empty ? (
        <View style={styles.empty}>
          <Feather name={query.trim() ? 'search' : saved ? 'heart' : 'shield'} size={23} color={colors.accent} />
          <Text style={styles.body}>{empty}</Text>
        </View>
      ) : undefined}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Pressable accessibilityRole="button" onPress={() => open(item.id)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <TeamBadge key={item.id} team={item} offline={offline} />
            <View style={styles.itemText}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.summary}</Text>
              {sort === 'oldest' && item.founded && <Text style={styles.meta}>Founded {item.founded}</Text>}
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
  const catalogClub = useAppSelector(({ teams }) => teams.catalog.find((team) => team.id === id));
  const favourite = useAppSelector(({ teams }) => teams.favourites.find((team) => team.id === id));
  const updatedAt = useAppSelector(({ teams }) => teams.updatedAt);
  const matches = catalogClub?.matches ?? favourite?.matches;
  const profile = detail ?? catalogClub ?? favourite;
  const team = profile && { ...profile, matches };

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
          <View style={styles.header}>
            <View style={styles.pitchCircle} pointerEvents="none" />
            <TeamBadge team={team} offline={offline} large />
            <Text accessibilityRole="header" style={styles.headerTitle}>{team.title}</Text>
            {!!team.nickname && <Text style={styles.heroCopy}>{team.nickname}</Text>}
          </View>
          <FavouriteButton team={team} />
          <MatchCentre matches={matches} offline={offline} updatedAt={catalogClub?.matches ? updatedAt : null} />
          <View style={styles.profile}>
            <ClubFact icon="flag" label="Home ground" value={team.summary} />
            {!!team.location && <ClubFact icon="map-pin" label="Location" value={team.location} />}
            {!!team.founded && <ClubFact icon="calendar" label="Founded" value={String(team.founded)} />}
          </View>
          <Text accessibilityRole="header" style={styles.title}>Club history</Text>
          <Text style={styles.body}>{team.description}</Text>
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

const matchDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function MatchCentre({ matches, offline, updatedAt }: {
  matches?: ClubMatch[]; offline: boolean; updatedAt: number | null;
}) {
  const { upcoming, recent } = selectClubMatches(matches ?? [], leagueToday());
  return (
    <View style={styles.profile}>
      <Text accessibilityRole="header" style={styles.title}>Match centre</Text>
      {!matches ? (
        <Text style={styles.body}>
          {offline ? 'Connect to download fixtures and results for offline use.' : 'Refresh Discover to load fixtures and results.'}
        </Text>
      ) : (
        <>
          {(offline || updatedAt !== null) && (
            <Text style={styles.meta}>
              {offline ? 'Saved match data' : 'Matches updated'}
              {updatedAt === null ? '' : ` · ${new Date(updatedAt).toLocaleString()}`}
            </Text>
          )}
          <MatchGroup title="Next fixtures" matches={upcoming} empty="No upcoming fixtures listed." />
          <MatchGroup title="Recent results" matches={recent} empty="No completed matches listed." />
        </>
      )}
    </View>
  );
}

function MatchGroup({ title, matches, empty }: { title: string; matches: ClubMatch[]; empty: string }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.link}>{title}</Text>
      {matches.length === 0 && <Text style={styles.body}>{empty}</Text>}
      {matches.map(({ opponent, home, date, time, score }) => {
        const outcome = score && (score[0] === score[1] ? 'Draw' : score[0] > score[1] ? 'Win' : 'Loss');
        return (
          <View key={`${date}-${opponent}-${home}`} style={styles.matchRow}>
            <View style={styles.itemText}>
              <Text style={styles.title}>{opponent}</Text>
              <Text style={styles.meta}>
                {home ? 'Home' : 'Away'} · {matchDate.format(new Date(`${date}T00:00:00Z`))}
              </Text>
            </View>
            <Text style={styles.link} accessibilityLabel={score ? `${outcome}, ${score[0]} to ${score[1]}` : undefined}>
              {score ? `${outcome} ${score[0]}–${score[1]}` : time ? `${time} UK` : 'Time TBC'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function ClubFact({ icon, label, value }: {
  icon: 'flag' | 'map-pin' | 'calendar'; label: string; value: string;
}) {
  return (
    <View style={styles.fact}>
      <Feather name={icon} size={18} color={colors.accent} />
      <View style={styles.itemText}>
        <Text style={styles.meta}>{label}</Text>
        <Text style={styles.body}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg, width: '100%', maxWidth: 760, alignSelf: 'center' },
  section: { gap: spacing.sm },
  header: { borderRadius: 22, backgroundColor: colors.pitch, padding: spacing.xl, overflow: 'hidden', gap: spacing.sm },
  headerTitle: { color: colors.onAccent, fontSize: fontSize.heading, fontWeight: '700' },
  hero: { borderRadius: 22, overflow: 'hidden', backgroundColor: colors.pitch },
  heroPhotoFrame: { height: 156, backgroundColor: colors.pitch },
  heroPhoto: { width: '100%', height: '100%' },
  photoCaption: { position: 'absolute', bottom: 0, right: 0, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    color: colors.onAccent, backgroundColor: colors.pitch, fontSize: 12 },
  heroBody: { paddingHorizontal: spacing.xl, paddingVertical: spacing.lg, gap: spacing.xs },
  heroCopy: { color: colors.onPitchMuted, fontSize: fontSize.body },
  heroMeta: { color: colors.onPitchMuted, fontSize: 13 },
  kicker: { color: colors.onPitchMuted, fontSize: 11, letterSpacing: 1.5, fontWeight: '700', flexShrink: 1 },
  pitchCircle: { position: 'absolute', width: 190, height: 190, borderWidth: 1, borderColor: '#69583C', borderRadius: 95, right: -55, top: -52 },
  controls: { gap: spacing.sm, paddingTop: spacing.sm },
  search: { minHeight: touchTarget, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md },
  searchInput: { flex: 1, minHeight: touchTarget, color: colors.text, fontSize: fontSize.body, paddingRight: spacing.sm },
  clear: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minHeight: touchTarget, paddingHorizontal: spacing.md, backgroundColor: colors.tint, borderRadius: 14, justifyContent: 'center' },
  meta: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  empty: { backgroundColor: colors.surface, padding: spacing.xl, borderRadius: 16, gap: spacing.sm },
  profile: { backgroundColor: colors.surface, borderRadius: 16, padding: spacing.lg, gap: spacing.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  title: { color: colors.text, fontSize: fontSize.title, fontWeight: '600' },
  body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 24 },
  link: { color: colors.accent, fontSize: fontSize.body, fontWeight: '600' },
  onAccent: { color: colors.onAccent, fontSize: fontSize.body, fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: 16, backgroundColor: colors.surface, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  itemText: { flex: 1, gap: spacing.xs },
  badge: { width: 48, height: 48, borderRadius: 12, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  badgeImage: { width: 32, height: 32, resizeMode: 'contain' },
  largeBadge: { width: 74, height: 74, borderRadius: 16 },
  largeBadgeImage: { width: 54, height: 54 },
  button: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', minHeight: touchTarget, minWidth: touchTarget, paddingHorizontal: spacing.md, borderRadius: 12, backgroundColor: colors.tint },
  saved: { backgroundColor: colors.accent },
  pressed: { opacity: 0.6 },
});
