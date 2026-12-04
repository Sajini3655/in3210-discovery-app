import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthScreen } from './features/auth/AuthScreen';
import { clearSession, restoreSession, type Session } from './features/auth/session';
import { loadTeam, type Team } from './features/teams/api';
import { useCatalog } from './features/teams/useCatalog';

const favouritesKey = 'discovery:saved-teams:v1';
const tabs = ['Discover', 'Favourites'] as const;

function TeamBadge({ team, offline }: { team: Team; offline: boolean }) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={styles.badge} accessible={false}>
      {!offline && team.badgeUrl && !failed ? (
        <Image source={{ uri: team.badgeUrl }} style={styles.badgeImage} onError={() => setFailed(true)} />
      ) : (
        <Text style={styles.link}>{team.title.slice(0, 2).toUpperCase()}</Text>
      )}
    </View>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [sessionError, setSessionError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    void restoreSession().then((restored) => {
      if (active) setSession(restored);
    }).catch(() => {
      if (!active) return;
      setSessionError('Could not restore your session. Please sign in again.');
      setSession(null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session) return;
    const timeout = setTimeout(() => {
      setSession(null);
      setSessionError('Your session expired. Please sign in again.');
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [session]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSessionError('');
    try {
      await clearSession();
      setSession(null);
    } catch {
      setSessionError('Could not sign out. Try again.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        {sessionError ? <Text accessibilityRole="alert" style={[styles.notice, styles.body]}>{sessionError}</Text> : null}
        {session === undefined ? <Text style={[styles.notice, styles.body]}>Restoring session…</Text>
          : session === null ? <AuthScreen onSignIn={(nextSession) => {
            setSessionError('');
            setSession(nextSession);
          }} />
          : <DiscoveryScreen name={session.name} signingOut={signingOut} onSignOut={() => void signOut()} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function DiscoveryScreen({ name, onSignOut, signingOut }: {
  name: string;
  onSignOut: () => void;
  signingOut: boolean;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Team | null>(null);
  const [tab, setTab] = useState<(typeof tabs)[number]>('Discover');
  const [favourites, setFavourites] = useState<Team[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState('');
  const writeInProgress = useRef(false);
  const catalog = useCatalog();
  const selectedItem = detail?.id === selectedId
    ? detail
    : catalog.teams.find((team) => team.id === selectedId)
      ?? favourites.find((team) => team.id === selectedId);

  async function loadFavourites() {
    setStorageError('');
    try {
      const stored = await AsyncStorage.getItem(favouritesKey);
      const teams: unknown = stored === null ? [] : JSON.parse(stored);
      if (!Array.isArray(teams) || teams.some((team) => typeof team?.id !== 'string')) {
        throw new Error('Invalid favourites data');
      }
      setFavourites(teams);
      setLoaded(true);
    } catch {
      setStorageError('Could not load your favourites.');
    }
  }

  useEffect(() => {
    void loadFavourites();
  }, []);

  useEffect(() => {
    if (!selectedId) return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedId(null);
      return true;
    });

    return () => subscription.remove();
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId || catalog.offline) return;
    const controller = new AbortController();
    void loadTeam(selectedId, controller.signal)
      .then((team) => {
        if (!controller.signal.aborted && team) setDetail(team);
      })
      .catch(() => {
        // The catalog and favourites already contain a usable offline snapshot.
      });
    return () => controller.abort();
  }, [selectedId, catalog.offline]);

  async function toggleFavourite(item: Team) {
    if (!loaded || writeInProgress.current) return;

    writeInProgress.current = true;
    setSaving(true);
    setStorageError('');
    const next = favourites.some((team) => team.id === item.id)
      ? favourites.filter((team) => team.id !== item.id)
      : [...favourites, item];

    try {
      await AsyncStorage.setItem(favouritesKey, JSON.stringify(next));
      setFavourites(next);
    } catch {
      setStorageError('Could not update your favourites. Try again.');
    } finally {
      writeInProgress.current = false;
      setSaving(false);
    }
  }

  function favouriteButton(item: Team, compact = false) {
    const saved = favourites.some((team) => team.id === item.id);
    const action = saved ? 'Remove from favourites' : 'Add to favourites';
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${action}: ${item.title}`}
        accessibilityState={{ disabled: !loaded || saving, selected: saved }}
        disabled={!loaded || saving}
        onPress={() => void toggleFavourite(item)}
        style={[styles.favourite, (!loaded || saving) && styles.pressed]}
      >
        <Text style={styles.link}>{compact ? (saved ? '\u2665' : '\u2661') : action}</Text>
      </Pressable>
    );
  }

  const items = tab === 'Discover' ? catalog.teams : favourites;
  const catalogMessage = catalog.loading ? 'Loading clubs…'
    : catalog.offline ? 'Connect to the internet to load clubs for the first time.'
    : catalog.error ? '' : 'No clubs found.';

  return (
    <View style={styles.screen}>
        <View style={styles.account}>
          <Text numberOfLines={1} style={[styles.body, styles.accountName]}>Hi, {name}</Text>
          <Pressable accessibilityRole="button" disabled={signingOut} onPress={onSignOut} style={styles.back}>
            <Text style={styles.link}>{signingOut ? 'Signing out…' : 'Sign out'}</Text>
          </Pressable>
        </View>
        {catalog.offline && (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.body}>Offline · Showing saved data</Text>
          </View>
        )}
        {storageError ? (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.body}>{storageError}</Text>
            {!loaded && (
              <Pressable accessibilityRole="button" onPress={() => void loadFavourites()} style={styles.back}>
                <Text style={styles.link}>Try again</Text>
              </Pressable>
            )}
          </View>
        ) : null}
        {selectedId ? (
          <ScrollView contentContainerStyle={styles.content}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedId(null)}
              style={styles.back}
            >
              <Text style={styles.link}>Back to {tab}</Text>
            </Pressable>
            {selectedItem ? (
              <>
                <TeamBadge key={selectedItem.id} team={selectedItem} offline={catalog.offline} />
                <Text accessibilityRole="header" style={styles.heading}>{selectedItem.title}</Text>
                <Text style={styles.body}>{selectedItem.summary}</Text>
                <Text style={styles.body}>{selectedItem.description}</Text>
                {favouriteButton(selectedItem)}
              </>
            ) : <Text style={styles.body}>Club details are unavailable.</Text>}
          </ScrollView>
        ) : (
          <FlatList
            contentContainerStyle={styles.content}
            data={items}
            extraData={[favourites, loaded, saving]}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <View>
                <View style={styles.header}>
                  <Text accessibilityRole="header" style={styles.headerTitle}>{tab}</Text>
                  {tab === 'Discover' && <Text style={styles.activeLabel}>English Premier League</Text>}
                </View>
                {tab === 'Discover' && !catalog.offline && catalog.error ? (
                  <View style={styles.notice}>
                    <Text accessibilityRole="alert" style={styles.body}>{catalog.error}</Text>
                    <Pressable accessibilityRole="button" onPress={catalog.retry} style={styles.back}>
                      <Text style={styles.link}>Try again</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            }
            ListEmptyComponent={(
              <Text style={styles.body}>
                {tab === 'Discover' ? catalogMessage
                  : loaded ? 'Save clubs from Discover to find them here.'
                  : storageError ? '' : 'Loading favourites…'}
              </Text>
            )}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setDetail(null);
                    setSelectedId(item.id);
                  }}
                  style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                >
                  <TeamBadge team={item} offline={catalog.offline} />
                  <View style={styles.itemText}>
                    <Text style={styles.title}>{item.title}</Text>
                    <Text style={styles.body}>{item.summary}</Text>
                  </View>
                </Pressable>
                {favouriteButton(item, true)}
              </View>
            )}
          />
        )}
        {!selectedId && (
          <View style={styles.tabs} accessibilityRole="tablist">
            {tabs.map((name) => (
              <Pressable
                key={name}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === name }}
                onPress={() => setTab(name)}
                style={[styles.tab, tab === name && styles.activeTab]}
              >
                <Text style={tab === name ? styles.activeLabel : styles.link}>{name}</Text>
              </Pressable>
            ))}
          </View>
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8F4EA' },
  account: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24 },
  accountName: { flex: 1 },
  content: { padding: 24, gap: 16 },
  header: { backgroundColor: '#79633E', borderRadius: 16, padding: 20 },
  headerTitle: { fontSize: 36, fontWeight: '700', color: '#FFFFFF' },
  heading: { fontSize: 36, fontWeight: '700', color: '#25231C', marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFCF5', borderRadius: 16, padding: 16, gap: 12 },
  item: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemText: { flex: 1, gap: 4 },
  badge: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEE4D0', alignItems: 'center', justifyContent: 'center' },
  badgeImage: { width: 32, height: 32, resizeMode: 'contain' },
  favourite: { alignSelf: 'flex-start', justifyContent: 'center', alignItems: 'center', minWidth: 44, minHeight: 44, paddingHorizontal: 12, backgroundColor: '#EEE4D0', borderRadius: 12 },
  notice: { paddingHorizontal: 24, paddingTop: 12 },
  tabs: { flexDirection: 'row', gap: 12, padding: 16, borderTopWidth: 1, borderTopColor: '#E5DAC6' },
  tab: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  activeTab: { backgroundColor: '#79633E' },
  activeLabel: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },
  pressed: { opacity: 0.7 },
  title: { fontSize: 20, fontWeight: '600', color: '#25231C' },
  body: { fontSize: 16, lineHeight: 24, color: '#514837' },
  back: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { fontSize: 16, fontWeight: '600', color: '#79633E' },
});
