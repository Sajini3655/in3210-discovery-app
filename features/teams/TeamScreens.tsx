import Feather from '@expo/vector-icons/Feather';
import { useEffect, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../store';
import { useAppAppearance, useThemedStyles } from '../../appearance';
import { fontSize, spacing, touchTarget, type ThemeColors } from '../../theme';
import { loadTeam, type Team } from './api';
import { filterAndSortClubs, type ClubSort } from './catalog';
import { saveFavourite } from './state';

const nightMatchPhoto = require('../../assets/touchline-night-match.jpg');

export function TeamBadge({ team, offline, large, compact }: {
  team: Team; offline: boolean; large?: boolean; compact?: boolean;
}) {
  const { colors, styles } = useThemedStyles(createStyles);
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = team.badgeUrl;
  return (
    <View style={[styles.badge, large && styles.largeBadge, compact && styles.compactBadge]} accessible={false}>
      {!offline && url && failedUrl !== url
        ? <Image source={{ uri: url }} style={[styles.badgeImage, large && styles.largeBadgeImage, compact && styles.compactBadgeImage]} onError={() => setFailedUrl(url)} />
        : <Feather name="shield" size={large ? 34 : compact ? 15 : 22} color={colors.crestInk} />}
    </View>
  );
}

function FavouriteButton({ team, compact }: { team: Team; compact?: boolean }) {
  const { colors, styles } = useThemedStyles(createStyles);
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
      style={[compact ? styles.rowAction : styles.button, saved && (compact ? styles.selectedChip : styles.saved), disabled && styles.pressed]}
    >
      <Feather name="heart" size={19} color={saved && !compact ? colors.onAccent : colors.accent} />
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
  const { colors, styles } = useThemedStyles(createStyles);
  const { dark } = useAppAppearance();
  const { catalog, favourites, cacheReady, favouritesReady, refreshing, catalogError, favouritesError } =
    useAppSelector((state) => state.teams);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ClubSort>('name');
  const { width } = useWindowDimensions();
  const columns = !saved && width >= 760 ? 2 : 1;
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
      key={columns}
      style={styles.screen}
      contentContainerStyle={[styles.content, styles.directory]}
      data={teams}
      numColumns={columns}
      columnWrapperStyle={columns === 2 ? styles.columns : undefined}
      keyboardShouldPersistTaps="handled"
      keyExtractor={(team) => team.id}
      refreshing={!saved && !offline && refreshing}
      onRefresh={saved || offline ? undefined : refresh}
      ListHeaderComponent={
        <View style={styles.directoryHeader}>
          <View style={!saved && [styles.directoryMasthead, columns === 2 && styles.wideMasthead]}>
            {!saved && (
              <>
                <Image source={nightMatchPhoto} resizeMode="cover" accessible={false}
                  style={[styles.mastheadPhoto, columns === 2 && styles.wideMastheadPhoto]} />
                <View pointerEvents="none" style={[styles.mastheadShade, columns === 2 && styles.wideMastheadShade]} />
              </>
            )}
            <Text accessibilityRole="header" style={[styles.directoryTitle, !saved && styles.mastheadTitle,
              !saved && columns === 2 && styles.wideMastheadTitle]}>{saved ? 'Favourites' : 'Clubs'}</Text>
            {source.length > 0 && (
              <View style={[styles.search, !saved && styles.mastheadSearch]}>
                <Feather name="search" size={19} color={colors.accent} />
                <TextInput
                  accessibilityLabel={saved ? 'Search favourites' : 'Search clubs'}
                  placeholder="Club, stadium, or city"
                  placeholderTextColor={colors.muted}
                  keyboardAppearance={dark ? 'dark' : 'light'}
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
            )}
          </View>
          {source.length > 0 && (
              <View style={styles.listToolbar}>
                <Text accessibilityLiveRegion="polite" style={styles.meta}>
                  {query.trim() ? `${teams.length} of ${source.length} clubs` : `${teams.length} ${teams.length === 1 ? 'club' : 'clubs'}`}
                </Text>
                <View style={styles.filters}>
                  {sortOptions.map((option) => (
                    <Pressable key={option.value} accessibilityRole="button"
                      accessibilityState={{ selected: sort === option.value }}
                      onPress={() => setSort(option.value)}
                      style={[styles.chip, sort === option.value && styles.selectedChip]}>
                      <Text style={[styles.sortLabel, sort === option.value && styles.selectedSortLabel]}>{option.label}</Text>
                    </Pressable>
                  ))}
                </View>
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
        <View style={[styles.card, columns === 2 && styles.gridCard]}>
          <Pressable accessibilityRole="button" onPress={() => open(item.id)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <TeamBadge key={item.id} team={item} offline={offline} />
            <View style={styles.itemText}>
              <Text style={styles.clubName}>{item.title}</Text>
              <Text style={styles.clubGround}>{item.summary}</Text>
              {sort === 'oldest' && item.founded && <Text style={styles.meta}>Founded {item.founded}</Text>}
            </View>
            <Feather name="chevron-right" size={16} color={colors.accent} accessible={false} />
          </Pressable>
          <FavouriteButton team={item} compact />
        </View>
      )}
    />
  );
}

export function TeamDetails({ id, offline, openMatches }: {
  id: string; offline: boolean; openMatches: (clubId: string) => void;
}) {
  const { colors, styles } = useThemedStyles(createStyles);
  const [detail, setDetail] = useState<Team | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const catalogClub = useAppSelector(({ teams }) => teams.catalog.find((team) => team.id === id));
  const favourite = useAppSelector(({ teams }) => teams.favourites.find((team) => team.id === id));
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
            <TeamBadge team={team} offline={offline} large />
            <Text accessibilityRole="header" style={styles.headerTitle}>{team.title}</Text>
            {!!team.nickname && <Text style={styles.heroCopy}>{team.nickname}</Text>}
          </View>
          <FavouriteButton team={team} />
          <Pressable accessibilityRole="button" accessibilityLabel={`View fixtures and results for ${team.title}`}
            onPress={() => openMatches(id)} style={({ pressed }) => [styles.matchLink, pressed && styles.pressed]}>
            <Feather name="calendar" size={19} color={colors.accent} />
            <Text style={[styles.link, styles.itemText]}>Fixtures &amp; results</Text>
            <Feather name="chevron-right" size={19} color={colors.accent} />
          </Pressable>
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

function ClubFact({ icon, label, value }: {
  icon: 'flag' | 'map-pin' | 'calendar'; label: string; value: string;
}) {
  const { colors, styles } = useThemedStyles(createStyles);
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

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg, width: '100%', maxWidth: 760, alignSelf: 'center' },
  directory: { gap: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  directoryHeader: { gap: spacing.sm, paddingBottom: spacing.sm },
  directoryTitle: { color: colors.text, fontSize: 27, fontWeight: '800', letterSpacing: -0.6 },
  directoryMasthead: { backgroundColor: '#101D17', borderRadius: 14, padding: spacing.lg, gap: spacing.md, minHeight: 178,
    justifyContent: 'flex-end', overflow: 'hidden' },
  wideMasthead: { minHeight: 224, padding: spacing.xl, borderRadius: 18 },
  mastheadPhoto: { position: 'absolute', top: 0, right: 0, width: '100%', height: '100%' },
  wideMastheadPhoto: { width: '76%' },
  mastheadShade: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(12, 22, 18, 0.12)',
    backgroundImage: 'linear-gradient(90deg, rgba(12, 22, 18, 0.88) 0%, rgba(12, 22, 18, 0.42) 52%, rgba(12, 22, 18, 0) 100%)' },
  wideMastheadShade: { backgroundImage: 'linear-gradient(90deg, #101D17 0%, #101D17 23%, rgba(16, 29, 23, 0.66) 44%, rgba(16, 29, 23, 0) 76%)' },
  mastheadTitle: { color: colors.onPitch, fontSize: 37, letterSpacing: -1.4, textShadowColor: 'rgba(0,0,0,0.42)',
    textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 },
  wideMastheadTitle: { fontSize: 49, letterSpacing: -2 },
  mastheadSearch: { width: '100%', maxWidth: 394, borderColor: 'transparent' },
  section: { gap: spacing.sm },
  header: { borderRadius: 14, backgroundColor: colors.pitch, padding: spacing.xl, gap: spacing.sm },
  headerTitle: { color: colors.onPitch, fontSize: fontSize.heading, fontWeight: '700' },
  heroCopy: { color: colors.onPitchMuted, fontSize: fontSize.body },
  search: { minHeight: touchTarget, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md },
  searchInput: { flex: 1, minHeight: touchTarget, color: colors.text, fontSize: fontSize.body, paddingRight: spacing.sm },
  clear: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  listToolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { minHeight: touchTarget, paddingHorizontal: spacing.md, borderRadius: 8, justifyContent: 'center' },
  selectedChip: { backgroundColor: colors.tint },
  sortLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  selectedSortLabel: { color: colors.text, fontWeight: '800' },
  meta: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  empty: { backgroundColor: colors.surface, padding: spacing.xl, borderRadius: 16, gap: spacing.sm },
  profile: { backgroundColor: colors.surface, borderRadius: 16, padding: spacing.lg, gap: spacing.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  matchLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget,
    paddingHorizontal: spacing.lg, backgroundColor: colors.tint, borderRadius: 10 },
  title: { color: colors.text, fontSize: fontSize.title, fontWeight: '600' },
  body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 24 },
  link: { color: colors.accent, fontSize: fontSize.body, fontWeight: '600' },
  onAccent: { color: colors.onAccent, fontSize: fontSize.body, fontWeight: '600' },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderColor: colors.border },
  columns: { gap: spacing.md, marginBottom: spacing.md },
  gridCard: { flex: 1, maxWidth: '49.2%', paddingHorizontal: spacing.sm, backgroundColor: colors.surface, borderWidth: 1, borderRadius: 10 },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 54 },
  itemText: { flex: 1, gap: spacing.xs },
  clubName: { color: colors.text, fontSize: 16, fontWeight: '700' },
  clubGround: { color: colors.muted, fontSize: 13 },
  badge: { width: 44, height: 44, borderRadius: 10, backgroundColor: colors.crestSurface, alignItems: 'center', justifyContent: 'center' },
  badgeImage: { width: 32, height: 32, resizeMode: 'contain' },
  largeBadge: { width: 74, height: 74, borderRadius: 16 },
  largeBadgeImage: { width: 54, height: 54 },
  compactBadge: { width: 30, height: 30 },
  compactBadgeImage: { width: 24, height: 24 },
  button: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', minHeight: touchTarget, minWidth: touchTarget, paddingHorizontal: spacing.md, borderRadius: 12, backgroundColor: colors.tint },
  rowAction: { alignItems: 'center', justifyContent: 'center', minHeight: touchTarget, minWidth: touchTarget, borderRadius: 8 },
  saved: { backgroundColor: colors.accent },
  pressed: { opacity: 0.6 },
});
