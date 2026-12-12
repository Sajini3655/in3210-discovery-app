import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, useColorScheme } from 'react-native';

export type ThemeMode = 'light' | 'dark';
export type ThemeColors = typeof lightColors;

export const lightColors = {
  background: '#F5F7FA',
  surface: '#FFFFFF',
  elevated: '#EEF2F6',
  tint: '#E8F3EC',
  border: '#E2E8F0',
  accent: '#15803D',
  text: '#111827',
  muted: '#64748B',
  onAccent: '#FFFFFF',
  onPitch: '#FFFFFF',
  pitch: '#123524',
  onPitchMuted: '#C8D9CF',
  winText: '#166534',
  winBackground: '#DCFCE7',
  drawText: '#854D0E',
  lossText: '#B91C1C',
  lossBackground: '#FEE2E2',
  error: '#B91C1C',
  errorSurface: '#FEF2F2',
};

export const darkColors: ThemeColors = {
  background: '#0B1017',
  surface: '#141C26',
  elevated: '#1B2532',
  tint: '#1C3328',
  border: '#263241',
  accent: '#22C55E',
  text: '#F8FAFC',
  muted: '#94A3B8',
  onAccent: '#0B1017',
  onPitch: '#F8FAFC',
  pitch: '#10251A',
  onPitchMuted: '#B5D2C0',
  winText: '#86EFAC',
  winBackground: '#163B27',
  drawText: '#FCD34D',
  lossText: '#FCA5A5',
  lossBackground: '#451C24',
  error: '#FCA5A5',
  errorSurface: '#351B22',
};

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const fontSize = { caption: 12, small: 13, body: 15, title: 19, heading: 26, display: 32 };
export const radius = { sm: 6, md: 10, lg: 14, xl: 20, round: 999 };
export const touchTarget = 48;

export const authTheme = {
  colors: {
    background: '#080D0B',
    surface: '#101713',
    input: '#18211C',
    border: '#2A3830',
    accent: '#22C55E',
    text: '#F8FAFC',
    secondary: '#A0ADA5',
    muted: '#85938B',
    onAccent: '#08110B',
    error: '#FDA4AF',
    errorSurface: '#29191A',
    success: '#96E8B1',
    successSurface: '#13271C',
  },
  spacing: {
    compactHorizontal: spacing.lg,
    horizontal: spacing.xl,
    widePadding: spacing.xxl,
    heroTop: spacing.sm,
    heroBottom: spacing.xl,
    formTop: spacing.sm,
    formBottom: spacing.lg,
    formGap: spacing.md,
    wideGap: spacing.lg,
    wordmarkGap: spacing.sm,
    fieldGap: spacing.xs,
    inputGap: spacing.md,
    inputLeft: spacing.md,
    inputRight: spacing.xxs,
    buttonHorizontal: spacing.lg,
    actionsGap: spacing.xxs,
    inlineActionsGap: spacing.xs,
  },
  typography: {
    brand: fontSize.title,
    tagline: 28,
    heading: 30,
    compactHeading: 27,
    label: fontSize.caption,
    input: fontSize.body,
    body: fontSize.body,
    small: fontSize.small,
  },
  radius: 8,
  fieldHeight: 54,
  inputHeight: 52,
  actionHeight: touchTarget,
  primaryHeight: 54,
} as const;

const themeKey = 'touchline.theme.v1';

type ThemeContextValue = {
  mode: ThemeMode;
  colors: ThemeColors;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemMode = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>(systemMode === 'dark' ? 'dark' : 'light');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(themeKey)
      .then((saved) => {
        if (active && (saved === 'light' || saved === 'dark')) setMode(saved);
      })
      .catch((error: unknown) => {
        console.warn('Could not restore the saved theme preference.', error);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => { active = false; };
  }, []);

  async function toggleTheme() {
    const next = mode === 'light' ? 'dark' : 'light';
    setMode(next);
    try {
      await AsyncStorage.setItem(themeKey, next);
    } catch (error: unknown) {
      console.warn('Could not save the theme preference.', error);
    }
  }

  const colors = mode === 'dark' ? darkColors : lightColors;
  return createElement(
    ThemeContext.Provider,
    { value: { mode, colors, toggleTheme } },
    ready ? children : createElement(View, { style: [StyleSheet.absoluteFill, { backgroundColor: colors.background }] }),
  );
}

export function useTheme() {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('useTheme must be used within ThemeProvider');
  return theme;
}
