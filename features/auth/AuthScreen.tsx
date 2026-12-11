import Feather from '@expo/vector-icons/Feather';
import { useRef, useState, type ComponentRef } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { AppearanceButton, useAppAppearance, useThemedStyles } from '../../appearance';
import { spacing, touchTarget, type ThemeColors } from '../../theme';
import { register, signIn, type Session } from './session';

const footballPhoto = require('../../assets/touchline-football.jpg');

export function AuthScreen({ onSignIn }: { onSignIn: (session: Session) => void }) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { dark } = useAppAppearance();
  const keyboardAppearance = dark ? 'dark' : 'light';
  const { width } = useWindowDimensions();
  const wide = width >= 760;
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState('');
  const submitting = useRef(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (submitting.current) return;
    if (creating && name.trim().length < 2) {
      setMessage('Enter a name with at least two characters.');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,}$/.test(username.trim())) {
      setMessage('Enter a username with at least three characters and no spaces.');
      return;
    }
    if (password.length < 6) {
      setMessage('Enter a password with at least six characters.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      if (creating) {
        await register(name.trim(), username.trim(), password);
        setCreating(false);
        setUsername('');
        setPassword('');
        setMessage('Demo registration complete. Sign in with an existing DummyJSON account.');
      } else {
        onSignIn(await signIn(username.trim(), password));
      }
    } catch (error) {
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
    setMessage('');
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
      <View style={[styles.shell, wide && styles.wideShell]}>
        <View style={[styles.cover, wide && styles.wideCover]}>
          <Image source={footballPhoto} resizeMode="cover" accessible={false} style={styles.coverPhoto} />
          <View style={styles.wordmark}>
            <Feather name="flag" size={17} color={colors.onPitchMuted} />
            <Text style={styles.brand}>Touchline</Text>
          </View>
        </View>
        <View style={[styles.form, wide && styles.wideForm]}>
          <View style={styles.formHeading}>
            <Text accessibilityRole="header" style={styles.heading}>{creating ? 'Create an account' : 'Sign in'}</Text>
            <AppearanceButton />
          </View>
          {creating && (
            <View style={styles.fields}>
              <Text style={styles.body}>Registration is simulated. Use a made-up name and password.</Text>
              <Text style={styles.label}>Name</Text>
              <TextInput accessibilityLabel="Name" value={name} onChangeText={setName} editable={!busy}
                keyboardAppearance={keyboardAppearance}
                autoComplete="name" onFocus={() => setFocused('name')} onBlur={() => setFocused('')}
                style={[styles.inputBox, styles.input, focused === 'name' && styles.focused]} />
            </View>
          )}
          <View style={styles.fields}>
            <Text style={styles.label}>Username</Text>
            <TextInput accessibilityLabel="Username" value={username} onChangeText={setUsername} autoComplete="username"
              keyboardAppearance={keyboardAppearance}
              autoCapitalize="none" autoCorrect={false} editable={!busy} returnKeyType="next"
              onSubmitEditing={() => passwordInput.current?.focus()}
              onFocus={() => setFocused('username')} onBlur={() => setFocused('')}
              style={[styles.inputBox, styles.input, focused === 'username' && styles.focused]} />
          </View>
          <View style={styles.fields}>
            <Text style={styles.label}>Password</Text>
            <View style={[styles.inputBox, styles.password, focused === 'password' && styles.focused]}>
              <TextInput ref={passwordInput} accessibilityLabel="Password" value={password} onChangeText={setPassword}
                keyboardAppearance={keyboardAppearance}
                autoComplete={creating ? 'new-password' : 'current-password'} secureTextEntry={!showPassword}
                autoCapitalize="none" editable={!busy} onSubmitEditing={() => void submit()}
                onFocus={() => setFocused('password')} onBlur={() => setFocused('')}
                style={[styles.input, styles.passwordInput]} />
              <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                disabled={busy} onPress={() => setShowPassword((shown) => !shown)} style={styles.eye}>
                <Feather name={showPassword ? 'eye-off' : 'eye'} size={18} color={colors.muted} />
              </Pressable>
            </View>
          </View>
          {message ? <Text accessibilityRole="alert" style={styles.feedback}>{message}</Text> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={busy ? 'Please wait…' : creating ? 'Register' : 'Sign in'}
            disabled={busy} onPress={() => void submit()}
            style={({ pressed }) => [styles.primary, (pressed || busy) && styles.dimmed]}>
            <Text style={styles.primaryText}>{busy ? 'Please wait…' : creating ? 'Register' : 'Sign in'}</Text>
            {!busy && <Feather name="arrow-right" size={19} color={colors.onAccent} />}
          </Pressable>
          <View style={styles.actions}>
            {!creating && (
              <Pressable accessibilityRole="button" disabled={busy} style={styles.demo} onPress={() => {
                setUsername('emilys');
                setPassword('emilyspass');
                setShowPassword(false);
                setMessage('');
              }}>
                <Text style={styles.secondaryText}>Fill in demo credentials</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" disabled={busy} onPress={switchMode} style={styles.secondary}>
              <Text style={styles.secondaryText}>{creating ? 'Back to sign in' : 'Register a demo account'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, backgroundColor: colors.background },
  shell: { width: '100%', maxWidth: 465, borderRadius: 20, backgroundColor: colors.surface, overflow: 'hidden',
    borderWidth: 1, borderColor: colors.border },
  wideShell: { flexDirection: 'row', maxWidth: 940, minHeight: 470 },
  cover: { height: 168, backgroundColor: colors.pitch, overflow: 'hidden', padding: spacing.lg, alignItems: 'flex-start' },
  wideCover: { flex: 1, height: 'auto', padding: spacing.xl },
  coverPhoto: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  wordmark: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    backgroundColor: colors.pitch, borderRadius: 6 },
  brand: { color: colors.onPitch, fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
  form: { padding: spacing.xl, gap: spacing.lg, justifyContent: 'center' },
  wideForm: { flex: 1, minWidth: 340, paddingHorizontal: 36, paddingVertical: 32 },
  formHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  heading: { flexShrink: 1, color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: -1 },
  body: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  fields: { gap: 6 },
  label: { color: colors.text, fontSize: 13, fontWeight: '700' },
  inputBox: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, borderRadius: 9 },
  focused: { borderColor: colors.accent },
  input: { paddingHorizontal: spacing.md, minHeight: touchTarget, color: colors.text, fontSize: 16 },
  password: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1, minWidth: 0 },
  eye: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  feedback: { color: colors.text, backgroundColor: colors.tint, borderRadius: 8, padding: spacing.md, fontSize: 14, lineHeight: 20 },
  primary: { backgroundColor: colors.accent, borderRadius: 9, minHeight: touchTarget, flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  primaryText: { color: colors.onAccent, fontWeight: '700', fontSize: 16 },
  dimmed: { opacity: 0.65 },
  actions: { gap: spacing.xs },
  secondary: { minHeight: touchTarget, justifyContent: 'center', alignItems: 'center' },
  demo: { minHeight: touchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 8, backgroundColor: colors.tint },
  secondaryText: { color: colors.accent, fontSize: 14, fontWeight: '700', textAlign: 'center' },
});
