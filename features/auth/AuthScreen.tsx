import Feather from '@expo/vector-icons/Feather';
import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TouchlineMark } from '../../components/ui';
import { authTheme, spacing, touchTarget, type ThemeMode } from '../../theme';
import { register, signIn, type Session } from './session';

const authTunnelPhoto = require('../../assets/touchline-auth-tunnel.jpg');

export function AuthScreen({ onSignIn, onToggleTheme, themeMode }: {
  onSignIn: (session: Session) => void;
  onToggleTheme: () => void;
  themeMode: ThemeMode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const availableHeight = Math.max(0, height - insets.top - insets.bottom);
  const tight = availableHeight <= 620;
  const compact = width <= 360 || tight;
  const heroRatio = availableHeight <= 620 ? 0.27 : availableHeight < 740 ? 0.3 : 0.35;
  const heroHeight = Math.round(Math.max(118, Math.min(availableHeight * heroRatio, 320)));
  const splitHeight = Math.max(height - insets.top - insets.bottom, 640);
  const styles = createStyles(
    Math.max(insets.bottom, spacing.sm), compact, tight, wide, heroHeight, splitHeight, insets.left, insets.right,
  );
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'error' | 'success'>('error');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState('');
  const submitting = useRef(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (submitting.current) return;
    if (creating && name.trim().length < 2) {
      setMessageType('error');
      setMessage('Enter a name with at least two characters.');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,}$/.test(username.trim())) {
      setMessageType('error');
      setMessage('Enter a username with at least three characters and no spaces.');
      return;
    }
    if (password.length < 6) {
      setMessageType('error');
      setMessage('Enter a password with at least six characters.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setMessageType('error');
    setMessage('');
    try {
      if (creating) {
        await register(name.trim(), username.trim(), password);
        setCreating(false);
        setUsername('');
        setPassword('');
        setMessageType('success');
        setMessage('Demo registration complete. Sign in with an existing DummyJSON account.');
      } else {
        onSignIn(await signIn(username.trim(), password));
      }
    } catch (error) {
      setMessageType('error');
      setMessage(error instanceof Error && error.name === 'Error'
        ? error.message : 'Could not connect. Check your internet connection and try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function switchMode() {
    setCreating(!creating);
    setPassword('');
    setShowPassword(false);
    setMessageType('error');
    setMessage('');
  }

  return (
    <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
        <View style={[styles.shell, wide && styles.wideShell]}>
          <View style={[styles.hero, !wide && styles.mobileHero, { height: heroHeight }, wide && styles.wideHero]}>
            <Image source={authTunnelPhoto} resizeMode="cover" accessible={false} style={styles.heroPhoto} />
            <LinearGradient pointerEvents="none"
              colors={['rgba(8, 13, 11, 0.08)', 'rgba(8, 13, 11, 0.12)', 'rgba(8, 13, 11, 0.58)', authTheme.colors.background]}
              locations={[0, 0.42, 0.78, 1]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
              style={styles.heroShade} />
            <View style={[styles.heroTop, wide && styles.wideHeroTop]}>
              <View style={styles.wordmark}>
                <TouchlineMark size={40} />
                <Text style={styles.brand}>Touchline</Text>
              </View>
              <Pressable accessibilityRole="button"
                accessibilityLabel={`Switch app preference to ${themeMode === 'light' ? 'dark' : 'light'} mode`}
                onPress={onToggleTheme} style={styles.themeButton}>
                <Feather name={themeMode === 'light' ? 'moon' : 'sun'} size={17} color={authTheme.colors.text} />
              </Pressable>
            </View>
            <View style={[styles.heroCopy, wide && styles.wideHeroCopy]}>
              <Text style={styles.tagline}>Closer to the game.</Text>
            </View>
          </View>
          <View style={[styles.form, wide && styles.wideForm]}>
            <View style={styles.intro}>
              <Text accessibilityRole="header" style={styles.heading}>{creating ? 'Create account' : 'Sign in'}</Text>
            </View>
            {creating && (
              <View style={styles.fields}>
                <Text style={styles.label}>Name</Text>
                <View style={[styles.inputBox, focused === 'name' && styles.focused]}>
                  <Feather name="user" size={18} color={focused === 'name' ? authTheme.colors.accent : authTheme.colors.muted} />
                  <TextInput accessibilityLabel="Name" value={name} onChangeText={setName} editable={!busy}
                    autoComplete="name" placeholder="Your name" placeholderTextColor={authTheme.colors.muted}
                    onFocus={() => setFocused('name')} onBlur={() => setFocused('')}
                    style={styles.input} />
                </View>
                <Text style={styles.registrationNote}>Registration is simulated; accounts are not saved.</Text>
              </View>
            )}
            <View style={styles.fields}>
              <Text style={styles.label}>Username</Text>
              <View style={[styles.inputBox, focused === 'username' && styles.focused]}>
                <Feather name="user" size={18} color={focused === 'username' ? authTheme.colors.accent : authTheme.colors.muted} />
                <TextInput accessibilityLabel="Username" value={username} onChangeText={setUsername} autoComplete="username"
                  autoCapitalize="none" autoCorrect={false} editable={!busy} returnKeyType="next"
                  placeholder="Enter username" placeholderTextColor={authTheme.colors.muted}
                  onSubmitEditing={() => passwordInput.current?.focus()}
                  onFocus={() => setFocused('username')} onBlur={() => setFocused('')}
                  style={styles.input} />
              </View>
            </View>
            <View style={styles.fields}>
              <Text style={styles.label}>Password</Text>
              <View style={[styles.inputBox, styles.password, focused === 'password' && styles.focused]}>
                <Feather name="lock" size={18} color={focused === 'password' ? authTheme.colors.accent : authTheme.colors.muted} />
                <TextInput ref={passwordInput} accessibilityLabel="Password" value={password} onChangeText={setPassword}
                  autoComplete={creating ? 'new-password' : 'current-password'} secureTextEntry={!showPassword}
                  autoCapitalize="none" editable={!busy} returnKeyType="done" onSubmitEditing={() => void submit()}
                  placeholder="Enter password" placeholderTextColor={authTheme.colors.muted}
                  onFocus={() => setFocused('password')} onBlur={() => setFocused('')}
                  style={[styles.input, styles.passwordInput]} />
                <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  disabled={busy} onPress={() => setShowPassword((shown) => !shown)} style={styles.eye}>
                  <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color={authTheme.colors.secondary} />
                </Pressable>
              </View>
            </View>
            {message ? (
              <Text accessibilityRole={messageType === 'error' ? 'alert' : undefined}
                style={[styles.feedback, messageType === 'success' && styles.successFeedback]}>{message}</Text>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={busy ? 'Please wait…' : creating ? 'Register' : 'Sign in'}
              disabled={busy} onPress={() => void submit()}
              style={({ pressed }) => [styles.primary, (pressed || busy) && styles.dimmed]}>
              <Text style={styles.primaryText}>{busy ? 'Please wait…' : creating ? 'Create demo account' : 'Sign in'}</Text>
              {busy ?               <ActivityIndicator color={authTheme.colors.onAccent} /> : <Feather name="arrow-right" size={18} color={authTheme.colors.onAccent} />}
            </Pressable>
            <View style={[styles.actions, width >= 320 && !creating && styles.actionsInline]}>
              {!creating && (
                <Pressable accessibilityRole="button" accessibilityLabel="Fill in demo credentials"
                  disabled={busy} style={styles.demo} onPress={() => {
                  setUsername('emilys');
                  setPassword('emilyspass');
                  setShowPassword(false);
                  setMessageType('error');
                  setMessage('');
                }}>
                  <Text style={styles.demoText}>Demo login</Text>
                </Pressable>
              )}
              <Pressable accessibilityRole="button"
                accessibilityLabel={creating ? 'Back to sign in' : 'Create demo account'}
                disabled={busy} onPress={switchMode} style={styles.secondary}>
                <Text style={styles.secondaryText}>{creating ? 'Back to sign in' : 'Create demo account'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(
  bottomPadding: number,
  compact: boolean,
  tight: boolean,
  wide: boolean,
  heroHeight: number,
  splitHeight: number,
  leftInset: number,
  rightInset: number,
) {
  const { colors, spacing: authSpacing, typography, radius: authRadius } = authTheme;
  const horizontalPadding = compact ? authSpacing.compactHorizontal : authSpacing.horizontal;
  const leftPadding = horizontalPadding + leftInset;
  const rightPadding = horizontalPadding + rightInset;
  const wideLeftPadding = authSpacing.widePadding + leftInset;
  const wideRightPadding = authSpacing.widePadding + rightInset;
  return StyleSheet.create({
    keyboard: { flex: 1, backgroundColor: colors.background },
    scroll: { flex: 1, backgroundColor: colors.background },
    page: {
      flexGrow: 1,
      justifyContent: wide ? 'center' : 'flex-start',
      alignItems: 'center',
      width: '100%',
      paddingHorizontal: 0,
      paddingBottom: wide ? 0 : bottomPadding,
      backgroundColor: colors.background,
    },
    shell: {
      width: '100%',
      maxWidth: 520,
      overflow: 'hidden',
      flexGrow: 1,
      backgroundColor: colors.background,
    },
    wideShell: { flexDirection: 'row', maxWidth: 1440, minHeight: splitHeight },
    mobileHero: { width: '100%', alignSelf: 'stretch' },
    hero: {
      height: heroHeight,
      position: 'relative',
      backgroundColor: colors.background,
      overflow: 'hidden',
      justifyContent: 'space-between',
    },
    wideHero: {
      width: undefined,
      flex: 1.05,
      height: splitHeight,
      minHeight: 640,
      justifyContent: 'space-between',
    },
    heroPhoto: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
    heroShade: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
    heroTop: {
      width: '100%',
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: authSpacing.inputGap,
      paddingLeft: leftPadding,
      paddingRight: rightPadding,
      paddingTop: tight ? authSpacing.actionsGap : authSpacing.heroTop,
    },
    wideHeroTop: {
      alignItems: 'flex-start',
      paddingLeft: wideLeftPadding,
      paddingRight: wideRightPadding,
      paddingTop: authSpacing.widePadding,
    },
    heroCopy: {
      width: '100%',
      paddingLeft: leftPadding,
      paddingRight: rightPadding,
      paddingBottom: tight ? authSpacing.fieldGap : authSpacing.heroBottom,
    },
    wideHeroCopy: {
      paddingLeft: wideLeftPadding,
      paddingRight: wideRightPadding,
      paddingBottom: authSpacing.widePadding + authSpacing.heroBottom,
    },
    wordmark: { flexDirection: 'row', alignItems: 'center', gap: authSpacing.wordmarkGap },
    brand: { color: colors.text, fontSize: typography.brand, fontWeight: '700', letterSpacing: -0.2 },
    tagline: { maxWidth: 380, color: colors.text, fontSize: typography.tagline, lineHeight: 34,
      fontWeight: '600', letterSpacing: -0.6 },
    themeButton: {
      width: touchTarget,
      minHeight: touchTarget,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: touchTarget / 2,
      backgroundColor: 'rgba(8, 13, 11, 0.48)',
    },
    form: {
      width: '100%',
      flexGrow: 1,
      paddingLeft: leftPadding,
      paddingRight: rightPadding,
      paddingTop: tight ? authSpacing.actionsGap : authSpacing.formTop,
      paddingBottom: tight ? authSpacing.fieldGap : authSpacing.formBottom,
      gap: tight ? authSpacing.fieldGap : authSpacing.formGap,
      justifyContent: 'center',
      backgroundColor: colors.background,
    },
    wideForm: {
      flex: 0.95,
      minWidth: 360,
      maxWidth: 540,
      justifyContent: 'center',
      paddingLeft: wideLeftPadding,
      paddingRight: wideRightPadding,
      paddingVertical: authSpacing.heroBottom,
      gap: authSpacing.wideGap,
    },
    intro: { marginBottom: tight ? 0 : authSpacing.actionsGap },
    heading: { color: colors.text, fontSize: compact ? typography.compactHeading : typography.heading, lineHeight: compact ? 33 : 36,
      fontWeight: '700', letterSpacing: -0.6 },
    fields: { gap: tight ? authSpacing.actionsGap : authSpacing.fieldGap },
    label: { color: colors.text, fontSize: typography.label, fontWeight: '600', letterSpacing: 0.2 },
    inputBox: {
      minHeight: authTheme.fieldHeight,
      flexDirection: 'row',
      alignItems: 'center',
      gap: authSpacing.inputGap,
      paddingLeft: authSpacing.inputLeft,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.input,
      borderRadius: authRadius,
    },
    focused: { borderColor: colors.accent },
    input: { flex: 1, minWidth: 0, minHeight: authTheme.inputHeight, paddingHorizontal: authSpacing.actionsGap,
      color: colors.text, fontSize: typography.input },
    password: { paddingRight: authSpacing.inputRight },
    passwordInput: { flex: 1, minWidth: 0 },
    eye: { width: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
    registrationNote: { color: colors.secondary, fontSize: typography.label, lineHeight: 17 },
    feedback: {
      color: colors.error,
      backgroundColor: colors.errorSurface,
      borderRadius: authRadius,
      padding: authSpacing.inputGap,
      fontSize: typography.small,
      lineHeight: 20,
    },
    successFeedback: { color: colors.success, backgroundColor: colors.successSurface },
    primary: {
      backgroundColor: colors.accent,
      borderRadius: authRadius,
      minHeight: authTheme.primaryHeight,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: authSpacing.buttonHorizontal,
    },
    primaryText: { color: colors.onAccent, fontWeight: '700', fontSize: typography.body },
    dimmed: { opacity: 0.65 },
    actions: { gap: authSpacing.actionsGap, alignItems: 'center' },
    actionsInline: { flexDirection: 'row', justifyContent: 'space-between', gap: authSpacing.inlineActionsGap },
    secondary: { minHeight: authTheme.actionHeight, justifyContent: 'center', alignItems: 'center' },
    demo: { minHeight: authTheme.actionHeight, justifyContent: 'center', alignItems: 'center' },
    demoText: { color: colors.secondary, fontSize: typography.small, fontWeight: '500', textAlign: 'center' },
    secondaryText: { color: colors.secondary, fontSize: typography.small, fontWeight: '500', textAlign: 'center' },
  });
}
