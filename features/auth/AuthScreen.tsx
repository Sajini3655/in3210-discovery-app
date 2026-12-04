import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';
import { colors, fontSize, spacing, touchTarget } from '../../theme';
import { register, signIn, type Session } from './session';

export function AuthScreen({ onSignIn }: { onSignIn: (session: Session) => void }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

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
    setMessage('');
  }

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
      <Text accessibilityRole="header" style={styles.heading}>{creating ? 'Create an account' : 'Sign in'}</Text>
      {creating && <>
        <Text style={styles.body}>Registration is simulated. Use a made-up name and password.</Text>
        <TextInput accessibilityLabel="Name" placeholder="Name" value={name} onChangeText={setName} editable={!busy} style={styles.input} />
      </>}
      <TextInput accessibilityLabel="Username" placeholder="Username" value={username} onChangeText={setUsername}
        autoCapitalize="none" autoCorrect={false} editable={!busy} style={styles.input} />
      <TextInput accessibilityLabel="Password" placeholder="Password" value={password} onChangeText={setPassword}
        secureTextEntry autoCapitalize="none" editable={!busy} onSubmitEditing={() => void submit()} style={styles.input} />
      {message ? <Text accessibilityRole="alert" style={styles.body}>{message}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={styles.primary}>
        <Text style={styles.primaryText}>{busy ? 'Please wait…' : creating ? 'Register' : 'Sign in'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={switchMode} style={styles.secondary}>
        <Text style={styles.body}>{creating ? 'Back to sign in' : 'Register a demo account'}</Text>
      </Pressable>
      {!creating && (
        <Pressable accessibilityRole="button" disabled={busy} style={styles.secondary} onPress={() => {
          setUsername('emilys');
          setPassword('emilyspass');
          setMessage('');
        }}>
          <Text style={styles.body}>Fill in demo credentials</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  form: { alignSelf: 'center', width: '100%', maxWidth: 460, padding: spacing.xl, gap: spacing.lg, flexGrow: 1, justifyContent: 'center' },
  heading: { color: colors.text, fontSize: fontSize.heading, fontWeight: '700' },
  body: { color: colors.muted, fontSize: fontSize.body, lineHeight: 24 },
  input: { borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.surface, borderRadius: 12, padding: spacing.md, minHeight: touchTarget, color: colors.text },
  primary: { backgroundColor: colors.accent, borderRadius: 12, minHeight: touchTarget, justifyContent: 'center', alignItems: 'center', padding: spacing.md },
  primaryText: { color: colors.onAccent, fontWeight: '700', fontSize: fontSize.body },
  secondary: { minHeight: touchTarget, justifyContent: 'center', alignItems: 'center' },
});
