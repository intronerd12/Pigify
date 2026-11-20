import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MD3DarkTheme, MD3LightTheme } from 'react-native-paper';

// Unified Department of Agriculture (DA) & Luna LGU Palette:
// DA Forest Green (#1B5E20), Golden Yellow (#FDB813), Barangay Civic Blue (#0038A8), Agricultural Mint (#F4F7F4)
export const LIGHT_THEME = {
  mode: 'light',
  isDark: false,
  bgDeep: '#F4F7F4',
  bgCard: '#FFFFFF',
  bgCardSolid: '#FFFFFF',
  bgCardAlt: '#E8F5E9',
  borderCard: '#C8E6C9',
  borderCardHover: '#1B5E20',
  surfaceMuted: '#FFFBEB',
  surfaceMutedStrong: '#FEF3C7',
  cardHeaderBg: '#F4F7F4',
  inputBg: '#FFFFFF',
  inputBorder: '#CBD5E1',
  botBubbleBg: '#F0F7F0',
  botBubbleBorder: '#A5D6A7',
  textMain: '#1E293B',
  textMuted: '#475569',
  textFaint: '#64748B',
  primary: '#1B5E20',
  primaryHover: '#2E7D32',
  primaryDark: '#144517',
  primaryGlow: 'rgba(27, 94, 32, 0.22)',
  gold: '#FDB813',
  goldBright: '#FFB300',
  goldSoft: '#FFFBEB',
  goldBorder: '#FDB813',
  civicBlue: '#0038A8',
  emerald: '#2E7D32',
  emeraldGlow: 'rgba(46, 125, 50, 0.2)',
  cyan: '#0038A8',
  amber: '#F59E0B',
  suspectedOrange: '#EA580C',
  outbreakRed: '#DC2626',
  navBarBg: 'rgba(255, 255, 255, 0.98)',
  navBarBorder: '#C8E6C9',
  statusBarStyle: 'dark',
  dialogBg: '#FFFFFF',
  shadowColor: '#1B5E20',
  glowTopLeft: 'rgba(27, 94, 32, 0.14)',
  glowTopRight: 'rgba(253, 184, 19, 0.18)',
};

export const DARK_THEME = LIGHT_THEME;

const THEME_STORAGE_KEY = 'pigify-theme';

const ThemeContext = createContext({
  theme: 'light',
  isDark: false,
  colors: LIGHT_THEME,
  toggleTheme: () => {},
  setTheme: () => {},
  paperTheme: MD3LightTheme,
});

export const ThemeProvider = ({ children }) => {
  const [theme] = useState('light');

  useEffect(() => {
    AsyncStorage.setItem(THEME_STORAGE_KEY, 'light').catch(() => {});
  }, []);

  const setTheme = async () => {
    // Locked to Luna, La Union White & Gold Light Mode
  };

  const toggleTheme = () => {
    // Locked to Luna, La Union White & Gold Light Mode
  };

  const colors = LIGHT_THEME;
  const isDark = false;

  const paperTheme = useMemo(
    () => ({
      ...MD3LightTheme,
      dark: false,
      colors: {
        ...MD3LightTheme.colors,
        primary: colors.primary,
        background: colors.bgDeep,
        surface: colors.dialogBg,
        surfaceVariant: colors.surfaceMuted,
        onSurface: colors.textMain,
        onSurfaceVariant: colors.textMuted,
        elevation: {
          ...(MD3LightTheme.colors?.elevation || {}),
          level0: colors.bgDeep,
          level1: colors.bgCardSolid,
          level2: colors.bgCardSolid,
          level3: colors.dialogBg,
          level4: colors.dialogBg,
          level5: colors.dialogBg,
        },
      },
    }),
    [colors]
  );

  const value = useMemo(
    () => ({
      theme,
      isDark,
      colors,
      toggleTheme,
      setTheme,
      paperTheme,
    }),
    [theme, isDark, colors, paperTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);

export default ThemeContext;

