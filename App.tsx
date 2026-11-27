import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type DiscoveryItem = {
  id: string;
  title: string;
  summary: string;
  description: string;
};

const previewItems: DiscoveryItem[] = [
  {
    id: 'preview-1',
    title: 'Sample entry one',
    summary: 'Preview a result in the discovery list.',
    description: 'The detail screen shows the full information for the selected result.',
  },
  {
    id: 'preview-2',
    title: 'Sample entry two',
    summary: 'Open a different result to preview its details.',
    description: 'List and detail screens share the same item model.',
  },
];

const favouritesKey = 'discovery:favourites';
const tabs = ['Discover', 'Favourites'] as const;

export default function App() {
  const [selectedItem, setSelectedItem] = useState<DiscoveryItem | null>(null);
  const [tab, setTab] = useState<(typeof tabs)[number]>('Discover');
  const [favouriteIds, setFavouriteIds] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState('');
  const writeInProgress = useRef(false);

  async function loadFavourites() {
    setStorageError('');
    try {
      const stored = await AsyncStorage.getItem(favouritesKey);
      const ids: unknown = stored === null ? [] : JSON.parse(stored);
      if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
        throw new Error('Invalid favourites data');
      }
      setFavouriteIds(ids);
      setLoaded(true);
    } catch {
      setStorageError('Could not load your favourites.');
    }
  }

  useEffect(() => {
    void loadFavourites();
  }, []);

  useEffect(() => {
    if (!selectedItem) return;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setSelectedItem(null);
      return true;
    });

    return () => subscription.remove();
  }, [selectedItem]);

  async function toggleFavourite(id: string) {
    if (!loaded || writeInProgress.current) return;

    writeInProgress.current = true;
    setSaving(true);
    setStorageError('');
    const nextIds = favouriteIds.includes(id)
      ? favouriteIds.filter((savedId) => savedId !== id)
      : [...favouriteIds, id];

    try {
      await AsyncStorage.setItem(favouritesKey, JSON.stringify(nextIds));
      setFavouriteIds(nextIds);
    } catch {
      setStorageError('Could not update your favourites. Try again.');
    } finally {
      writeInProgress.current = false;
      setSaving(false);
    }
  }

  function favouriteButton(item: DiscoveryItem, compact = false) {
    const saved = favouriteIds.includes(item.id);
    const action = saved ? 'Remove from favourites' : 'Add to favourites';
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${action}: ${item.title}`}
        accessibilityState={{ disabled: !loaded || saving, selected: saved }}
        disabled={!loaded || saving}
        onPress={() => void toggleFavourite(item.id)}
        style={[styles.favourite, (!loaded || saving) && styles.pressed]}
      >
        <Text style={styles.link}>{compact ? (saved ? '\u2665' : '\u2661') : action}</Text>
      </Pressable>
    );
  }

  const items = tab === 'Discover'
    ? previewItems
    : previewItems.filter((item) => favouriteIds.includes(item.id));

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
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
        {selectedItem ? (
          <ScrollView contentContainerStyle={styles.content}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedItem(null)}
              style={styles.back}
            >
              <Text style={styles.link}>Back to {tab}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={styles.heading}>{selectedItem.title}</Text>
            <Text style={styles.body}>{selectedItem.description}</Text>
            {favouriteButton(selectedItem)}
          </ScrollView>
        ) : (
          <FlatList
            contentContainerStyle={styles.content}
            data={items}
            extraData={[favouriteIds, loaded, saving]}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={
              <View style={styles.header}>
                <Text accessibilityRole="header" style={styles.headerTitle}>{tab}</Text>
              </View>
            }
            ListEmptyComponent={storageError ? null : (
              <Text style={styles.body}>
                {loaded ? 'Save items from Discover to find them here.' : 'Loading favourites…'}
              </Text>
            )}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setSelectedItem(item)}
                  style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                >
                  <Text style={styles.title}>{item.title}</Text>
                  <Text style={styles.body}>{item.summary}</Text>
                </Pressable>
                {favouriteButton(item, true)}
              </View>
            )}
          />
        )}
        {!selectedItem && (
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
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8F4EA' },
  content: { padding: 24, gap: 16 },
  header: { backgroundColor: '#79633E', borderRadius: 16, padding: 20 },
  headerTitle: { fontSize: 36, fontWeight: '700', color: '#FFFFFF' },
  heading: { fontSize: 36, fontWeight: '700', color: '#25231C', marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFCF5', borderRadius: 16, padding: 16, gap: 12 },
  item: { flex: 1, gap: 8 },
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
