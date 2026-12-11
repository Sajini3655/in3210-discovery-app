import Feather from '@expo/vector-icons/Feather';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNetworkState } from 'expo-network';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { AppearanceButton, AppearanceProvider, useAppAppearance, useThemedStyles } from './appearance';
import { AuthScreen } from './features/auth/AuthScreen';
import { clearSession, restoreSession, type Session } from './features/auth/session';
import { StandingsScreen } from './features/standings/StandingsScreen';
import { refreshStandings, restoreStandings } from './features/standings/state';
import { MatchdayScreen } from './features/teams/MatchdayScreen';
import { TeamDetails, TeamList } from './features/teams/TeamScreens';
import { refreshCatalog, restoreCatalog, restoreFavourites } from './features/teams/state';
import { store, useAppDispatch, useAppSelector } from './store';
import { fontSize, spacing, touchTarget, type ThemeColors } from './theme';

type RootRoutes = {
  SignIn: undefined;
  ClubTabs: NavigatorScreenParams<TabRoutes> | undefined;
  Details: { teamId: string };
};

type TabRoutes = { Discover: undefined; Matchday: { clubId?: string } | undefined; Table: undefined; Favourites: undefined };
const Stack = createNativeStackNavigator<RootRoutes>();
const Tabs = createBottomTabNavigator<TabRoutes>();
const tabIcons = { Discover: 'compass', Matchday: 'calendar', Table: 'list', Favourites: 'heart' } as const;
export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <AppearanceProvider>
          <AppNavigation />
        </AppearanceProvider>
      </SafeAreaProvider>
    </Provider>
  );
}

function AppNavigation() {
  const { colors, styles } = useThemedStyles(createStyles);
  const { dark } = useAppAppearance();
  const navigationTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.background, card: colors.surface,
      primary: colors.accent, text: colors.text, border: colors.border } };
  }, [colors, dark]);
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

  const { isConnected, isInternetReachable } = useNetworkState();
  const offline = isConnected === false || isInternetReachable === false;
  const dispatch = useAppDispatch();
  const { cacheReady, favouritesReady, favouritesError } = useAppSelector((state) => state.teams);
  const tableReady = useAppSelector((state) => state.standings.ready);
  const signedIn = !!session;
  const [refreshRequest, setRefreshRequest] = useState(0);
  const [tableRequest, setTableRequest] = useState(0);

  useEffect(() => {
    void dispatch(restoreCatalog());
    void dispatch(restoreFavourites());
    void dispatch(restoreStandings());
  }, [dispatch]);

  useEffect(() => {
    if (!signedIn || offline || !cacheReady) return;
    const task = dispatch(refreshCatalog());
    return () => task.abort();
  }, [dispatch, signedIn, offline, cacheReady, refreshRequest]);

  useEffect(() => {
    if (!signedIn || offline || !tableReady) return;
    const task = dispatch(refreshStandings());
    return () => task.abort();
  }, [dispatch, signedIn, offline, tableReady, tableRequest]);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {sessionError && <Text accessibilityRole="alert" style={[styles.notice, styles.body]}>{sessionError}</Text>}
      {session === undefined ? <Text style={[styles.notice, styles.body]}>Restoring session…</Text> : (
        <>
          {session && (
            <>
              <View style={styles.account}>
                <View style={styles.wordmark}>
                  <Feather name="flag" size={17} color={colors.accent} />
                  <Text style={styles.brand}>Touchline</Text>
                </View>
                <Text numberOfLines={1} style={styles.accountName}>{session.name}</Text>
                <AppearanceButton />
                <Pressable accessibilityRole="button" disabled={signingOut} onPress={() => void signOut()} style={styles.button}>
                  <Text style={styles.link}>{signingOut ? 'Signing out…' : 'Sign out'}</Text>
                </Pressable>
              </View>
              {offline && <Text accessibilityRole="alert" style={[styles.notice, styles.body]}>Offline · Showing saved data</Text>}
              {favouritesError ? (
                <View style={styles.notice}>
                  <Text accessibilityRole="alert" style={styles.body}>{favouritesError}</Text>
                  {!favouritesReady && (
                    <Pressable accessibilityRole="button" onPress={() => void dispatch(restoreFavourites())} style={styles.button}>
                      <Text style={styles.link}>Try again</Text>
                    </Pressable>
                  )}
                </View>
              ) : null}
            </>
          )}
          <NavigationContainer theme={navigationTheme}>
            <Stack.Navigator screenOptions={{ headerBackTitle: 'Back' }}>
              {session ? (
                <>
                  <Stack.Screen name="ClubTabs" options={{ headerShown: false }}>
                    {({ navigation }) => (
                      <ClubTabs navigation={navigation} offline={offline}
                        refresh={() => setRefreshRequest((value) => value + 1)}
                        refreshTable={() => setTableRequest((value) => value + 1)} />
                    )}
                  </Stack.Screen>
                  <Stack.Screen name="Details" options={{ title: 'Club details' }}>
                    {({ route, navigation }) => (
                      <TeamDetails key={route.params.teamId} id={route.params.teamId} offline={offline}
                        openMatches={(clubId) => navigation.popTo('ClubTabs', { screen: 'Matchday', params: { clubId } })} />
                    )}
                  </Stack.Screen>
                </>
              ) : (
                <Stack.Screen name="SignIn" options={{ headerShown: false }}>
                  {() => <AuthScreen onSignIn={(nextSession) => {
                    setSessionError('');
                    setSession(nextSession);
                  }} />}
                </Stack.Screen>
              )}
            </Stack.Navigator>
          </NavigationContainer>
        </>
      )}
    </SafeAreaView>
  );
}

function ClubTabs({ navigation, offline, refresh, refreshTable }: {
  navigation: NativeStackNavigationProp<RootRoutes, 'ClubTabs'>;
  offline: boolean;
  refresh: () => void;
  refreshTable: () => void;
}) {
  const { colors } = useAppAppearance();
  const open = (teamId: string) => navigation.navigate('Details', { teamId });

  return (
    <Tabs.Navigator screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      tabBarIcon: ({ color, size }) => <Feather name={tabIcons[route.name]} color={color} size={size} />,
    })}>
      <Tabs.Screen name="Discover">
        {() => <TeamList offline={offline} open={open} refresh={refresh} />}
      </Tabs.Screen>
      <Tabs.Screen name="Matchday">
        {({ route, navigation: tabNavigation }) => (
          <MatchdayScreen key={route.params?.clubId ?? 'league'} clubId={route.params?.clubId}
            clearClub={() => tabNavigation.setParams({ clubId: undefined })}
            offline={offline} open={open} refresh={refresh} />
        )}
      </Tabs.Screen>
      <Tabs.Screen name="Table">
        {() => <StandingsScreen offline={offline} open={open} refresh={refreshTable} />}
      </Tabs.Screen>
      <Tabs.Screen name="Favourites">
        {() => <TeamList saved offline={offline} open={open} refresh={refresh} />}
      </Tabs.Screen>
    </Tabs.Navigator>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg,
    width: '100%', maxWidth: 760, alignSelf: 'center' },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brand: { color: colors.text, fontWeight: '800', fontSize: 20, letterSpacing: -0.5 },
  accountName: { flex: 1, color: colors.muted, fontSize: 13, textAlign: 'right' },
  notice: { paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, backgroundColor: colors.tint },
  body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 24 },
  button: { minHeight: touchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: colors.accent, fontWeight: '600', fontSize: fontSize.body },
});
