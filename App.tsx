import Feather from '@expo/vector-icons/Feather';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DarkTheme, DefaultTheme, NavigationContainer, type NavigatorScreenParams } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNetworkState } from 'expo-network';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { Notice, TouchlineMark } from './components/ui';
import { AuthScreen } from './features/auth/AuthScreen';
import { clearSession, restoreSession, type Session } from './features/auth/session';
import { StandingsScreen } from './features/standings/StandingsScreen';
import { refreshStandings, restoreStandings } from './features/standings/state';
import { MatchdayScreen } from './features/teams/MatchdayScreen';
import { TeamDetails, TeamList } from './features/teams/TeamScreens';
import { prefetchFavouriteDetails, refreshCatalog, restoreCatalog, restoreFavourites } from './features/teams/state';
import { store, useAppDispatch, useAppSelector } from './store';
import { ThemeProvider, authTheme, useTheme, fontSize, radius, spacing, touchTarget, type ThemeColors } from './theme';

type RootRoutes = {
  SignIn: undefined;
  ClubTabs: NavigatorScreenParams<TabRoutes> | undefined;
  Details: { teamId: string };
};

type TabRoutes = { Discover: undefined; Matchday: { clubId?: string } | undefined; Table: undefined; Favourites: undefined };
const Stack = createNativeStackNavigator<RootRoutes>();
const Tabs = createBottomTabNavigator<TabRoutes>();
const tabIcons = { Discover: 'compass', Matchday: 'calendar', Table: 'bar-chart-2', Favourites: 'heart' } as const;
export default function App() {
  return (
    <Provider store={store}>
      <ThemeProvider>
        <SafeAreaProvider>
          <AppNavigation />
        </SafeAreaProvider>
      </ThemeProvider>
    </Provider>
  );
}

function AppNavigation() {
  const { mode, colors, toggleTheme } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(colors);
  const navigationTheme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    dark: mode === 'dark',
    colors: {
      ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.surface,
      primary: colors.accent,
      text: colors.text,
      border: colors.border,
    },
  };
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [sessionError, setSessionError] = useState('');
  const [sessionExpired, setSessionExpired] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void restoreSession().then((restored) => {
      if (active) setSession(restored);
    }).catch(() => {
      if (!active) return;
      setSessionError('Could not restore your session. Please sign in again.');
      setSessionExpired(false);
      setSession(null);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session) return;
    const timeout = setTimeout(() => {
      setSession(null);
      setSessionError('Your session expired. Please sign in again.');
      setSessionExpired(true);
      setAccountMenuOpen(false);
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(timeout);
  }, [session]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSessionError('');
    setSessionExpired(false);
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
    if (!signedIn || offline || !favouritesReady) return;
    void dispatch(prefetchFavouriteDetails());
  }, [dispatch, signedIn, offline, favouritesReady]);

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
    <SafeAreaView style={[styles.screen, !session && styles.authScreen]}
      edges={session ? ['top', 'left', 'right'] : ['top']}>
      <StatusBar barStyle={!session || mode === 'dark' ? 'light-content' : 'dark-content'} />
      {sessionError ? (
        <View style={styles.globalNotice}>
          <Notice message={sessionError} tone="error"
            onDismiss={sessionExpired ? () => {
              setSessionError('');
              setSessionExpired(false);
            } : undefined} />
        </View>
      ) : null}
      {session === undefined ? <Text style={[styles.loading, styles.body]}>Restoring session…</Text> : (
        <>
          {session && (
            <>
              <View style={styles.account}>
                <View style={styles.wordmark}>
                  <TouchlineMark />
                  <Text style={styles.brand}>Touchline</Text>
                </View>
                <View style={styles.accountSpacer} />
                <Pressable accessibilityRole="button" accessibilityLabel={`Switch to ${mode === 'light' ? 'dark' : 'light'} mode`}
                  onPress={toggleTheme} style={styles.themeButton}>
                  <Feather name={mode === 'light' ? 'moon' : 'sun'} size={20} color={colors.accent} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={`Account menu for ${session.name}`}
                  accessibilityState={{ expanded: accountMenuOpen }} onPress={() => setAccountMenuOpen(true)}
                  style={styles.avatar}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>{session.name.trim().charAt(0).toUpperCase() || 'T'}</Text>
                  </View>
                </Pressable>
              </View>
              <Modal visible={accountMenuOpen} transparent animationType="fade"
                onRequestClose={() => setAccountMenuOpen(false)}>
                <View style={styles.menuLayer}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Close account menu"
                    onPress={() => setAccountMenuOpen(false)} style={StyleSheet.absoluteFill} />
                  <View style={[styles.accountMenu, { top: insets.top + 56 }]}>
                    <Text numberOfLines={1} style={styles.menuName}>{session.name}</Text>
                    <Text style={styles.menuDetail}>Touchline account</Text>
                    <View style={styles.menuDivider} />
                    <Pressable accessibilityRole="button" accessibilityLabel={signingOut ? 'Signing out' : 'Sign out'}
                      disabled={signingOut} onPress={() => {
                        setAccountMenuOpen(false);
                        void signOut();
                      }} style={styles.signOut}>
                      <Feather name="log-out" size={16} color={colors.text} />
                      <Text style={styles.signOutText}>{signingOut ? 'Signing out…' : 'Sign out'}</Text>
                    </Pressable>
                  </View>
                </View>
              </Modal>
              {offline ? (
                <View style={styles.globalNotice}><Notice message="Offline · Showing saved data" /></View>
              ) : null}
              {favouritesError ? (
                <View style={styles.globalNotice}>
                  <Notice message={favouritesError} tone="error"
                    actionLabel={!favouritesReady ? 'Retry' : undefined}
                    onAction={!favouritesReady ? () => void dispatch(restoreFavourites()) : undefined} />
                </View>
              ) : null}
            </>
          )}
          <NavigationContainer theme={navigationTheme}>
            <Stack.Navigator screenOptions={{
              headerBackTitle: 'Back',
              headerStyle: { backgroundColor: colors.surface },
              headerTintColor: colors.text,
              headerTitleStyle: { color: colors.text, fontSize: fontSize.title, fontWeight: '700' },
              headerShadowVisible: false,
            }}>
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
                    setSessionExpired(false);
                    setSession(nextSession);
                  }} onToggleTheme={toggleTheme} themeMode={mode} />}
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
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const insets = useSafeAreaInsets();
  const open = (teamId: string) => navigation.navigate('Details', { teamId });

  return (
    <Tabs.Navigator screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: {
        height: 62 + insets.bottom,
        paddingTop: spacing.xs,
        paddingBottom: Math.max(insets.bottom, spacing.xs),
        backgroundColor: colors.surface,
        borderTopColor: colors.border,
        borderTopWidth: StyleSheet.hairlineWidth,
      },
      tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 1 },
      tabBarIcon: ({ color, size, focused }) => (
        <View style={styles.tabIcon}>
          <View style={[styles.activeMark, focused && styles.activeMarkSelected]} />
          <Feather name={tabIcons[route.name]} color={color} size={size} />
        </View>
      ),
    })}>
      <Tabs.Screen name="Discover">
        {() => <TeamList offline={offline} open={open} refresh={refresh} />}
      </Tabs.Screen>
      <Tabs.Screen name="Favourites" options={{ tabBarLabel: 'Favourites' }}>
        {({ navigation: tabNavigation }) => (
          <TeamList saved offline={offline} open={open} refresh={refresh}
            onDiscover={() => tabNavigation.navigate('Discover')} />
        )}
      </Tabs.Screen>
      <Tabs.Screen name="Matchday">
        {({ route, navigation: tabNavigation }) => (
          <MatchdayScreen key={route.params?.clubId ?? 'league'} clubId={route.params?.clubId}
            clearClub={() => tabNavigation.setParams({ clubId: undefined })}
            offline={offline} open={open} refresh={refresh} />
        )}
      </Tabs.Screen>
      <Tabs.Screen name="Table" options={{ tabBarLabel: 'Standings' }}>
        {() => <StandingsScreen offline={offline} open={open} refresh={refreshTable} />}
      </Tabs.Screen>
    </Tabs.Navigator>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    authScreen: { backgroundColor: authTheme.colors.background },
    account: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
      height: 58,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      backgroundColor: colors.surface,
      width: '100%',
      maxWidth: 920,
      alignSelf: 'center',
    },
    accountSpacer: { flex: 1 },
    wordmark: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    brand: { color: colors.text, fontWeight: '700', fontSize: 17, letterSpacing: -0.4 },
    globalNotice: { width: '100%', maxWidth: 920, alignSelf: 'center', paddingHorizontal: spacing.md, paddingTop: spacing.xs },
    body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 22 },
    loading: { padding: spacing.lg },
    themeButton: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
    avatar: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
    avatarCircle: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.round,
      backgroundColor: colors.tint,
      borderWidth: 1,
      borderColor: colors.border,
    },
    avatarText: { color: colors.accent, fontSize: fontSize.small, fontWeight: '700' },
    menuLayer: { flex: 1 },
    accountMenu: {
      position: 'absolute',
      right: spacing.md,
      width: 220,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      shadowColor: '#000000',
      shadowOpacity: 0.2,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      elevation: 8,
    },
    menuName: { color: colors.text, fontSize: fontSize.body, fontWeight: '700' },
    menuDetail: { marginTop: spacing.xxs, color: colors.muted, fontSize: fontSize.caption },
    menuDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.sm },
    signOut: { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    signOutText: { color: colors.text, fontSize: fontSize.small, fontWeight: '700' },
    tabIcon: { alignItems: 'center', justifyContent: 'center', minWidth: 42, gap: spacing.xxs },
    activeMark: { width: 18, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
    activeMarkSelected: { backgroundColor: colors.accent },
  });
}
