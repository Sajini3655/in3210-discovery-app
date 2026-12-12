import Feather from '@expo/vector-icons/Feather';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useAppDispatch, useAppSelector } from '../../store';
import { EmptyState, Notice, ScreenHeader } from '../../components/ui';
import { useTheme, fontSize, radius, spacing, touchTarget, type ThemeColors } from '../../theme';
import { mergeFetchedTeamDetails, type Team } from './api';
import { filterAndSortClubs, type ClubSort } from './catalog';
import { refreshTeamDetail, restoreFavourites, restoreTeamDetail, toggleFavouriteAndCacheDetails } from './state';

const footballPhoto = require('../../assets/touchline-football.jpg');
const nightMatchPhoto = require('../../assets/touchline-night-match.jpg');
const stadiumPhoto = require('../../assets/touchline-stadium.jpg');

export function TeamBadge({ team, offline, large, compact }: {
  team: Team; offline: boolean; large?: boolean; compact?: boolean;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [failedUrl, setFailedUrl] = useState<string>();
  const url = team.badgeUrl;
  return (
    <View style={[styles.badge, large && styles.largeBadge, compact && styles.compactBadge]} accessible={false}>
      <Feather name="shield" size={large ? 34 : compact ? 18 : 24} color={colors.accent} style={styles.badgeFallback} />
      {!offline && url && failedUrl !== url
        ? <Image source={{ uri: url }} style={[styles.badgeImage, large && styles.largeBadgeImage, compact && styles.compactBadgeImage]} onError={() => setFailedUrl(url)} />
        : null}
    </View>
  );
}

function FavouriteButton({ team, compact, offline }: { team: Team; compact?: boolean; offline: boolean }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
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
      onPress={() => void dispatch(toggleFavouriteAndCacheDetails({ team, online: !offline }))}
      style={[compact ? styles.rowAction : styles.button, saved && (compact ? styles.selectedChip : styles.saved), disabled && styles.pressed]}
    >
      <Feather name="heart" size={19} color={saved && !compact ? colors.onAccent : colors.accent} />
      {!compact && <Text style={saved ? styles.onAccent : styles.link}>{action}</Text>}
    </Pressable>
  );
}

const sortOptions = [
  { value: 'name', label: 'A–Z' },
  { value: 'oldest', label: 'Founded' },
] as const;

export function TeamList({ saved, offline, refresh, open, onDiscover }: {
  saved?: boolean;
  offline: boolean;
  refresh: () => void;
  open: (id: string) => void;
  onDiscover?: () => void;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const dispatch = useAppDispatch();
  const { catalog, favourites, cacheReady, favouritesReady, refreshing, catalogError, favouritesError } =
    useAppSelector((state) => state.teams);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ClubSort>('name');
  const { width } = useWindowDimensions();
  const columns = !saved && width >= 760 ? 2 : 1;
  const source = saved ? favourites : catalog;
  const teams = filterAndSortClubs(source, query, sort);
  const loading = saved ? !favouritesReady && !favouritesError : !cacheReady || refreshing;
  const noResults = source.length > 0 && query.trim().length > 0;
  const emptyTitle = noResults ? 'No matching clubs'
    : saved && favouritesError ? 'Favourites unavailable'
    : saved ? 'Your collection starts here'
      : offline ? 'No clubs saved offline yet' : 'No clubs available';
  const emptyDescription = noResults ? 'Try another club, stadium, or city.'
    : saved && favouritesError ? 'Your saved clubs could not be loaded. Try again.'
    : saved ? 'Save clubs from Discover and they will be ready here, even offline.'
      : offline ? 'Connect to download the Premier League club list for offline use.'
        : catalogError ? 'We could not load clubs just now. Try refreshing in a moment.' : 'The club list is currently empty.';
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
          <ScreenHeader
            title={saved ? 'Favourites' : 'Discover'}
            subtitle={saved ? 'Your saved clubs, ready for matchday.'
              : 'Find your next club.'}
          />
          {!saved && <LeagueHero teamCount={catalog.length} />}
          {(!saved || source.length > 0) && (
            <View style={styles.search}>
              <Feather name="search" size={18} color={colors.muted} />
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
                  <Feather name="x" size={18} color={colors.muted} />
                </Pressable>
              )}
            </View>
          )}
          <View style={styles.listToolbar}>
            <Text accessibilityLiveRegion="polite" style={styles.meta}>
              {query.trim() ? `${teams.length} of ${source.length}` : `${source.length} ${source.length === 1 ? 'club' : 'clubs'}`}
            </Text>
            {source.length > 0 && (
              <View style={styles.filters}>
                {sortOptions.map((option) => (
                  <Pressable key={option.value} accessibilityRole="button"
                    accessibilityState={{ selected: sort === option.value }}
                    onPress={() => setSort(option.value)}
                    style={[styles.sortSegment, sort === option.value && styles.selectedSegment]}>
                    <Text style={[styles.sortLabel, sort === option.value && styles.selectedSortLabel]}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
          {!saved && source.length > 0 && !offline && catalogError ? (
            <Notice message={catalogError} tone="error" actionLabel="Refresh" onAction={refresh} />
          ) : null}
        </View>
      }
      ListEmptyComponent={loading || (!saved && !cacheReady) ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.body}>Loading clubs…</Text>
        </View>
      ) : saved && !noResults && !favouritesError ? (
        <FavouriteEmptyState title={emptyTitle} description={emptyDescription} onExplore={onDiscover} />
      ) : (
        <EmptyState
          icon={noResults ? 'search' : saved ? 'heart' : 'shield'}
          title={emptyTitle}
          description={emptyDescription}
          actionLabel={saved && !noResults && !favouritesError ? 'Explore clubs'
            : saved && !noResults && favouritesError ? 'Try again'
            : !saved && catalogError && !offline ? 'Try again' : undefined}
          onAction={saved && !noResults && !favouritesError ? onDiscover
            : saved && !noResults && favouritesError ? () => void dispatch(restoreFavourites())
            : !saved && catalogError && !offline ? refresh : undefined}
        />
      )}
      renderItem={({ item }) => (
        <View style={[styles.card, columns === 2 && styles.gridCard]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`View ${item.title}, ${item.location ? `${item.location}, ` : ''}${item.summary}`}
            onPress={() => open(item.id)}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <TeamBadge key={item.id} team={item} offline={offline} />
            <View style={styles.itemText}>
              <Text style={styles.clubName}>{item.title}</Text>
              <Text numberOfLines={1} style={styles.clubGround}>
                {item.location ? `${item.location} · ${item.summary}` : item.summary}
              </Text>
              {sort === 'oldest' && item.founded ? <Text style={styles.clubYear}>Founded {item.founded}</Text> : null}
            </View>
            <Feather name="chevron-right" size={16} color={colors.muted} accessible={false} />
          </Pressable>
          <FavouriteButton team={item} compact offline={offline} />
        </View>
      )}
    />
  );
}

function LeagueHero({ teamCount }: { teamCount: number }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 620;
  const styles = createStyles(colors);
  return (
    <View style={[styles.leagueHero, wide && styles.leagueHeroWide]}>
      <Image source={stadiumPhoto} resizeMode="cover" accessible={false}
        style={[styles.heroPhoto, wide && styles.leagueHeroPhotoWide]} />
      <LinearGradient pointerEvents="none"
        colors={wide ? ['rgba(5, 16, 12, 0.02)', 'rgba(5, 16, 12, 0.38)', colors.pitch]
          : ['rgba(5, 16, 12, 0.44)', 'rgba(5, 16, 12, 0.14)', 'rgba(5, 16, 12, 0.02)']}
        start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}
        style={[styles.leagueHeroShade, wide && styles.leagueHeroShadeWide]} />
      <View style={[styles.leagueHeroCopy, wide && styles.leagueHeroCopyWide]}>
        <Text style={styles.leagueSeason}>2026–27 season</Text>
        <Text style={styles.leagueTitle}>Premier League</Text>
        {teamCount > 0 ? <Text style={styles.leagueHeroCaption}>Explore all {teamCount} clubs</Text> : null}
      </View>
    </View>
  );
}

function FavouriteEmptyState({ title, description, onExplore }: {
  title: string; description: string; onExplore?: () => void;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  return (
    <View style={styles.favouritesEmpty}>
      <View style={styles.emptyIllustration} accessible={false}>
        <View style={styles.emptyPitchLine} />
        <View style={styles.emptyPitchCircle} />
        <Image source={footballPhoto} resizeMode="cover" style={styles.emptyBallPhoto} />
        <View style={styles.emptyHeartMark}>
          <Feather name="heart" size={18} color={colors.onAccent} />
        </View>
      </View>
      <Text accessibilityRole="header" style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDescription}>{description}</Text>
      <Pressable accessibilityRole="button" onPress={onExplore} style={styles.emptyAction}>
        <Text style={styles.emptyActionText}>Explore Clubs</Text>
      </Pressable>
    </View>
  );
}

function ClubHero({ team, offline }: { team: Team; offline: boolean }) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [failedUrl, setFailedUrl] = useState<string>();
  const imageUrl = offline ? undefined
    : [team.stadiumImageUrl, team.teamBannerUrl].find((url): url is string => !!url && url !== failedUrl);
  const imageLabel = imageUrl
    ? imageUrl === team.stadiumImageUrl ? 'Club stadium' : 'Club image'
    : 'Matchday atmosphere';
  return (
    <View style={styles.clubHero}>
      <Image source={nightMatchPhoto} resizeMode="cover" accessible={false} style={styles.heroPhoto} />
      {imageUrl && failedUrl !== imageUrl ? (
        <Image key={imageUrl} source={{ uri: imageUrl }} resizeMode="cover" accessible={false}
          onError={() => setFailedUrl(imageUrl)} style={styles.heroPhoto} />
      ) : null}
      <LinearGradient pointerEvents="none"
        colors={['rgba(5, 15, 11, 0.08)', 'rgba(5, 15, 11, 0.32)', 'rgba(5, 15, 11, 0.78)']}
        start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={styles.clubHeroShade} />
      <View style={[styles.clubAccent, { backgroundColor: team.accentColor ?? colors.accent }]} />
      <View style={styles.heroIdentity}>
        <TeamBadge team={team} offline={offline} large />
        <View style={styles.heroCopy}>
          <Text style={styles.heroEyebrow}>{imageLabel}</Text>
          <Text accessibilityRole="header" style={styles.headerTitle}>{team.title}</Text>
          <Text numberOfLines={1} style={styles.heroLocation}>{team.location || team.summary}</Text>
        </View>
      </View>
    </View>
  );
}

export function TeamDetails({ id, offline, openMatches }: {
  id: string; offline: boolean; openMatches: (clubId: string) => void;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const catalogClub = useAppSelector(({ teams }) => teams.catalog.find((team) => team.id === id));
  const favourite = useAppSelector(({ teams }) => teams.favourites.find((team) => team.id === id));
  const detail = useAppSelector(({ teams }) => teams.teamDetails[id]);
  const detailError = useAppSelector(({ teams }) => teams.teamDetailErrors[id] ?? '');
  const matches = catalogClub?.matches ?? favourite?.matches;
  const savedProfile = catalogClub ?? favourite;
  const profile = detail && savedProfile ? mergeFetchedTeamDetails(savedProfile, detail) : detail ?? savedProfile;
  const team = profile && { ...profile, matches };
  const dispatch = useAppDispatch();
  const retry = () => void dispatch(refreshTeamDetail(id));

  useEffect(() => {
    void dispatch(restoreTeamDetail(id));
  }, [dispatch, id]);

  useEffect(() => {
    if (offline) return;
    const request = dispatch(refreshTeamDetail(id));
    return () => request.abort();
  }, [dispatch, id, offline]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {team ? (
        <>
          <ClubHero team={team} offline={offline} />
          <View style={styles.detailActions}>
            <FavouriteButton team={team} offline={offline} />
            <Pressable accessibilityRole="button" accessibilityLabel={`View fixtures and results for ${team.title}`}
              onPress={() => openMatches(id)} style={({ pressed }) => [styles.matchLink, pressed && styles.pressed]}>
              <Feather name="calendar" size={17} color={colors.accent} />
              <Text style={styles.matchLinkText}>Fixtures &amp; results</Text>
              <Feather name="chevron-right" size={17} color={colors.muted} />
            </Pressable>
          </View>
          <View style={styles.profile}>
            <Text style={styles.sectionTitle}>Club information</Text>
            {team.summary ? <ClubFact icon="flag" label="Home ground" value={team.summary} /> : null}
            {team.location ? <ClubFact icon="map-pin" label="Location" value={team.location} /> : null}
            {team.founded ? <ClubFact icon="calendar" label="Founded" value={String(team.founded)} /> : null}
            {!team.summary && !team.location && !team.founded ? (
              <Text style={styles.body}>No additional club information is available.</Text>
            ) : null}
          </View>
          {team.description.trim() ? (
            <View style={styles.history}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Club history</Text>
              <Text style={styles.body}>{team.description}</Text>
            </View>
          ) : null}
        </>
      ) : (
        offline || detailError
          ? <EmptyState icon="shield" title="Club details unavailable"
              description="This club's details could not be loaded. Check your connection and try again."
              actionLabel={!offline ? 'Retry' : undefined} onAction={!offline ? retry : undefined} />
          : <View style={styles.loading}><ActivityIndicator color={colors.accent} /><Text style={styles.body}>Loading club details…</Text></View>
      )}
      {!offline && detailError && team ? (
        <Notice message={detailError}
          tone="error" actionLabel="Retry" onAction={retry} />
      ) : null}
    </ScrollView>
  );
}

function ClubFact({ icon, label, value }: {
  icon: 'flag' | 'map-pin' | 'calendar'; label: string; value: string;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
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

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, gap: spacing.lg, width: '100%', maxWidth: 760, alignSelf: 'center' },
    directory: { gap: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.xxs, paddingBottom: spacing.xl },
    directoryHeader: { gap: spacing.xs, paddingBottom: spacing.sm },
    leagueHero: {
      height: 154,
      justifyContent: 'center',
      overflow: 'hidden',
      borderRadius: radius.md,
      backgroundColor: colors.pitch,
      marginBottom: spacing.xs,
    },
    leagueHeroWide: { height: 170 },
    heroPhoto: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
    leagueHeroPhotoWide: { width: '56%' },
    leagueHeroShade: StyleSheet.absoluteFill,
    leagueHeroShadeWide: { left: '38%' },
    leagueHeroCopy: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0,
      justifyContent: 'center', paddingHorizontal: spacing.lg, gap: spacing.xxs },
    leagueHeroCopyWide: { left: '44%', right: spacing.sm, paddingHorizontal: spacing.md },
    leagueSeason: { color: colors.onPitchMuted, fontSize: fontSize.caption, fontWeight: '700' },
    leagueTitle: { color: colors.onPitch, fontSize: fontSize.title, fontWeight: '700', letterSpacing: -0.3 },
    leagueHeroCaption: { color: colors.onPitchMuted, fontSize: fontSize.caption, fontWeight: '600' },
    favouritesEmpty: {
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.xl,
    },
    emptyIllustration: {
      width: 132,
      height: 112,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      borderRadius: radius.md,
      backgroundColor: colors.tint,
      marginBottom: spacing.xs,
    },
    emptyPitchLine: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width: StyleSheet.hairlineWidth,
      backgroundColor: colors.accent,
      opacity: 0.35,
    },
    emptyPitchCircle: {
      position: 'absolute',
      width: 58,
      height: 58,
      borderWidth: 1,
      borderColor: colors.accent,
      borderRadius: radius.round,
      opacity: 0.35,
    },
    emptyBallPhoto: {
      width: 84,
      height: 84,
      borderRadius: radius.round,
      borderWidth: 2,
      borderColor: colors.background,
    },
    emptyHeartMark: {
      position: 'absolute',
      right: spacing.sm,
      bottom: spacing.xs,
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.round,
      borderWidth: 2,
      borderColor: colors.background,
      backgroundColor: colors.accent,
    },
    emptyTitle: { color: colors.text, fontSize: fontSize.title, fontWeight: '700', textAlign: 'center' },
    emptyDescription: { color: colors.muted, fontSize: fontSize.body, lineHeight: 22, textAlign: 'center', maxWidth: 340 },
    emptyAction: {
      minHeight: touchTarget,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      marginTop: spacing.xs,
      borderRadius: radius.md,
      backgroundColor: colors.accent,
    },
    emptyActionText: { color: colors.onAccent, fontSize: fontSize.small, fontWeight: '700' },
    search: {
      minHeight: touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      backgroundColor: colors.elevated,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      borderRadius: radius.sm,
    },
    searchInput: { flex: 1, minWidth: 0, minHeight: touchTarget, color: colors.text, fontSize: fontSize.body },
    clear: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
    listToolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    filters: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 2,
      borderRadius: radius.sm,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    sortSegment: {
      minHeight: touchTarget,
      minWidth: 64,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
    },
    selectedSegment: {
      backgroundColor: colors.tint,
    },
    selectedChip: { backgroundColor: colors.tint, borderColor: colors.accent },
    sortLabel: { color: colors.muted, fontSize: fontSize.caption, fontWeight: '600' },
    selectedSortLabel: { color: colors.accent, fontWeight: '700' },
    meta: { color: colors.muted, fontSize: fontSize.small, fontWeight: '700' },
    item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64 },
    itemText: { flex: 1, minWidth: 0, gap: spacing.xxs },
    clubName: { color: colors.text, fontSize: fontSize.body, fontWeight: '700' },
    clubGround: { color: colors.muted, fontSize: fontSize.caption },
    clubYear: { color: colors.accent, fontSize: fontSize.caption, fontWeight: '700' },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    columns: { gap: spacing.md, marginBottom: spacing.md },
    gridCard: {
      flex: 1,
      maxWidth: '49.2%',
      paddingHorizontal: spacing.sm,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderRadius: radius.md,
    },
    badge: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    badgeFallback: { position: 'absolute' },
    badgeImage: { width: 44, height: 44, resizeMode: 'contain' },
    largeBadge: { width: 82, height: 82 },
    largeBadgeImage: { width: 76, height: 76 },
    compactBadge: { width: 34, height: 34 },
    compactBadgeImage: { width: 31, height: 31 },
    button: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignSelf: 'flex-start',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: touchTarget,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.tint,
    },
    rowAction: { alignItems: 'center', justifyContent: 'center', minHeight: touchTarget, minWidth: touchTarget, borderRadius: radius.sm },
    saved: { backgroundColor: colors.accent },
    pressed: { opacity: 0.65 },
    onAccent: { color: colors.onAccent, fontSize: fontSize.small, fontWeight: '700' },
    link: { color: colors.accent, fontSize: fontSize.small, fontWeight: '700' },
    clubHero: {
      height: 218,
      justifyContent: 'flex-end',
      overflow: 'hidden',
      borderRadius: radius.lg,
      backgroundColor: colors.pitch,
    },
    clubHeroShade: StyleSheet.absoluteFill,
    clubAccent: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
    heroIdentity: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: spacing.md,
      padding: spacing.lg,
    },
    heroCopy: { flex: 1, minWidth: 0, gap: spacing.xs },
    heroEyebrow: { color: colors.onPitchMuted, fontSize: fontSize.caption, fontWeight: '700' },
    headerTitle: { color: colors.onPitch, fontSize: 23, fontWeight: '700', letterSpacing: -0.4 },
    heroLocation: { color: colors.onPitchMuted, fontSize: fontSize.small },
    detailActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
    matchLink: {
      flex: 1,
      minWidth: 170,
      minHeight: touchTarget,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    matchLinkText: { flex: 1, color: colors.text, fontSize: fontSize.small, fontWeight: '700' },
    profile: {
      gap: spacing.md,
      padding: spacing.lg,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionTitle: { color: colors.text, fontSize: fontSize.title, fontWeight: '700' },
    fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    history: { gap: spacing.sm },
    body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 23 },
    loading: { minHeight: 140, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  });
}
