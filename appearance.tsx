import Feather from '@expo/vector-icons/Feather';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { darkColors, lightColors, spacing, touchTarget, type ThemeColors } from './theme';

type Preference = 'system' | 'light' | 'dark';
const storageKey = 'discovery:appearance';

const choices = [
  { mode: 'system', label: 'System', icon: 'monitor' },
  { mode: 'light', label: 'Light', icon: 'sun' },
  { mode: 'dark', label: 'Dark', icon: 'moon' },
] as const;

const AppearanceContext = createContext<{
  colors: ThemeColors;
  dark: boolean;
  preference: Preference;
  saveError: boolean;
  setPreference: (preference: Preference) => void;
}>({ colors: lightColors, dark: false, preference: 'system', saveError: false, setPreference: () => {} });

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreference] = useState<Preference>('system');
  const [saveError, setSaveError] = useState(false);
  const touched = useRef(false);
  const writes = useRef(Promise.resolve());
  const dark = preference === 'dark' || (preference === 'system' && system === 'dark');

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(storageKey).then((stored) => {
      if (active && !touched.current && (stored === 'light' || stored === 'dark' || stored === 'system')) {
        setPreference(stored);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const context = useMemo(() => ({
    colors: dark ? darkColors : lightColors,
    dark,
    preference,
    saveError,
    setPreference: (mode: Preference) => {
      touched.current = true;
      setPreference(mode);
      writes.current = writes.current.then(() => AsyncStorage.setItem(storageKey, mode))
        .then(() => setSaveError(false))
        .catch(() => setSaveError(true));
    },
  }), [dark, preference, saveError]);

  return <AppearanceContext.Provider value={context}>{children}</AppearanceContext.Provider>;
}

export function useAppAppearance() {
  return useContext(AppearanceContext);
}

export function useThemedStyles<T>(create: (colors: ThemeColors) => T) {
  const { colors } = useAppAppearance();
  const styles = useMemo(() => create(colors), [create, colors]);
  return { colors, styles };
}

export function AppearanceButton() {
  const { dark, preference, saveError, setPreference } = useAppAppearance();
  const { colors, styles } = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Appearance" onPress={() => setOpen(true)} style={styles.trigger}>
        <Feather name={dark ? 'moon' : 'sun'} size={19} color={colors.accent} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <View accessibilityViewIsModal style={styles.dialog}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={styles.title}>Appearance</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close appearance" onPress={() => setOpen(false)} style={styles.trigger}>
                <Feather name="x" size={20} color={colors.text} />
              </Pressable>
            </View>
            {choices.map(({ mode, label, icon }) => (
              <Pressable key={mode} accessibilityRole="radio" accessibilityLabel={label}
                accessibilityState={{ checked: preference === mode }} onPress={() => setPreference(mode)}
                style={[styles.option, preference === mode && styles.selected]}>
                <Feather name={icon} size={18} color={colors.accent} />
                <Text style={styles.label}>{label}</Text>
                {preference === mode && <Feather name="check" size={18} color={colors.accent} />}
              </Pressable>
            ))}
            {saveError && <Text accessibilityRole="alert" style={styles.feedback}>Could not save your appearance preference.</Text>}
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  trigger: { minWidth: touchTarget, minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.55)', padding: spacing.lg },
  dialog: { width: '100%', maxWidth: 380, borderRadius: 16, padding: spacing.lg, backgroundColor: colors.surface,
    borderWidth: 1, borderColor: colors.border, gap: spacing.xs },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 23, fontWeight: '800' },
  option: { minHeight: touchTarget, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  selected: { backgroundColor: colors.tint },
  label: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  feedback: { color: colors.muted, fontSize: 13, padding: spacing.sm },
});
