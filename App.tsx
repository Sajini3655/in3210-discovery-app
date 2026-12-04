import Feather from '@expo/vector-icons/Feather';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNetworkState } from 'expo-network';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { AuthScreen } from './features/auth/AuthScreen';
import { clearSession, restoreSession, type Session } from './features/auth/session';
import { TeamDetails, TeamList } from './features/teams/TeamScreens';
import { refreshCatalog, restoreCatalog, restoreFavourites } from './features/teams/state';
import { store, useAppDispatch, useAppSelector } from './store';
import { colors, fontSize, spacing, touchTarget } from './theme';

type RootRoutes = {
  SignIn: undefined;
  ClubTabs: undefined;
  Details: { teamId: string };
};

type TabRoutes = { Discover: undefined; Favourites: undefined };
const Stack = createNativeStackNavigator<RootRoutes>();
const Tabs = createBottomTabNavigator<TabRoutes>();
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    primary: colors.accent,
    text: colors.text,
    border: colors.border,
  },
};

export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <AppNavigation />
      </SafeAreaProvider>
    </Provider>
  );
}

function AppNavigation() {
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
  const signedIn = !!session;
  const [refreshRequest, setRefreshRequest] = useState(0);

  useEffect(() => {
    void dispatch(restoreCatalog());
    void dispatch(restoreFavourites());
  }, [dispatch]);

  useEffect(() => {
    if (!signedIn || offline || !cacheReady) return;
    const task = dispatch(refreshCatalog());
    return () => task.abort();
  }, [dispatch, signedIn, offline, cacheReady, refreshRequest]);

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {sessionError && <Text accessibilityRole="alert" style={[styles.notice, styles.body]}>{sessionError}</Text>}
      {session === undefined ? <Text style={[styles.notice, styles.body]}>Restoring session…</Text> : (
        <>
          {session && (
            <>
              <View style={styles.account}>
                <Text numberOfLines={1} style={[styles.body, styles.name]}>Hi, {session.name}</Text>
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
                      <ClubTabs navigation={navigation} offline={offline} refresh={() => setRefreshRequest((value) => value + 1)} />
                    )}
                  </Stack.Screen>
                  <Stack.Screen name="Details" options={{ title: 'Club details' }}>
                    {({ route }) => <TeamDetails key={route.params.teamId} id={route.params.teamId} offline={offline} />}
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

function ClubTabs({ navigation, offline, refresh }: {
  navigation: NativeStackNavigationProp<RootRoutes, 'ClubTabs'>;
  offline: boolean;
  refresh: () => void;
}) {
  const open = (teamId: string) => navigation.navigate('Details', { teamId });

  return (
    <Tabs.Navigator screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      tabBarIcon: ({ color, size }) => <Feather name={route.name === 'Discover' ? 'compass' : 'heart'} color={color} size={size} />,
    })}>
      <Tabs.Screen name="Discover">
        {() => <TeamList offline={offline} open={open} refresh={refresh} />}
      </Tabs.Screen>
      <Tabs.Screen name="Favourites">
        {() => <TeamList saved offline={offline} open={open} refresh={refresh} />}
      </Tabs.Screen>
    </Tabs.Navigator>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  account: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.xl },
  name: { flex: 1 },
  notice: { paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, backgroundColor: colors.tint },
  body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 24 },
  button: { minHeight: touchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { color: colors.accent, fontWeight: '600', fontSize: fontSize.body },
});
