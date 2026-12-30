import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import { useColorScheme, Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ThemeMode } from '../types';

const THEME_STORAGE_KEY = 'app-theme-preference';

// Both palettes come from the app icon: ink navy, the teal pin, petal blue and
// the yellow centre. A colour named onX is for text and icons on top of X.
const lightColors = {
  // Teal pin: buttons, links, the selected tab
  primary: '#00696F',
  onPrimary: '#FFFFFF',
  primaryLight: '#D5EFF0',

  // Petal blue: where a reminder belongs
  sky: '#D3EDFD',
  onSky: '#0B3A55',

  // Status
  success: '#1E7B4B',
  warning: '#FFE9A3',
  onWarning: '#4A3800',
  danger: '#B93227',
  onDanger: '#FFFFFF',
  dangerLight: '#FCE6E3',

  // Backgrounds
  background: '#F3F8FB',
  surface: '#FFFFFF',
  surfaceGray: '#E7EFF4',
  overlay: 'rgba(8, 24, 40, 0.55)',

  // Text
  text: '#0A1B2A',
  textSecondary: '#4C6072',
  textMuted: '#5F7284',

  // Lines
  border: '#D3DEE6',
  borderLight: '#E3EBF0',

  // Premium: the yellow of the flower
  premium: '#FFE27A',
  onPremium: '#3B2D00',
};

const darkColors = {
  // Teal pin: buttons, links, the selected tab
  primary: '#4CCBD2',
  onPrimary: '#04252A',
  primaryLight: '#123C46',

  // Petal blue: where a reminder belongs
  sky: '#16405C',
  onSky: '#BFE5FD',

  // Status
  success: '#6BD39A',
  warning: '#4A3D12',
  onWarning: '#FFE9A3',
  danger: '#FF8B80',
  onDanger: '#3A0A06',
  dangerLight: '#4A1F1E',

  // Backgrounds
  background: '#081828',
  surface: '#102538',
  surfaceGray: '#1A3349',
  overlay: 'rgba(0, 0, 0, 0.65)',

  // Text
  text: '#EEF5FA',
  textSecondary: '#A9BDCC',
  textMuted: '#8FA5B6',

  // Lines
  border: '#25405A',
  borderLight: '#1C344A',

  // Premium: the yellow of the flower
  premium: '#FFE27A',
  onPremium: '#3B2D00',
};

// ---------------------------------------------------------------------------
// Design tokens — shared spacing / radius / typography / elevation scales.
// Centralizing these keeps screens visually consistent and gives the redesign
// (and the TypeScript types) a single source of truth instead of scattered
// magic numbers.
// ---------------------------------------------------------------------------
export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  display: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 18, fontWeight: '600', letterSpacing: -0.2 },
  body: { fontSize: 16, fontWeight: '400' },
  caption: { fontSize: 14, fontWeight: '400' },
} as const;

/** Every theme exposes the same colour keys; lightColors is the canonical shape. */
export type ThemeColors = typeof lightColors;
export type Spacing = typeof spacing;
export type Radius = typeof radius;
export type Typography = typeof typography;

// Theme-aware elevation presets. Shadows read darker/softer in dark mode.
export function getElevation(isDark: boolean) {
  // Navy from the palette on light screens, so a shadow looks like part of the page.
  const shadowColor = isDark ? '#000' : '#0B3A55';
  return {
    none: {},
    sm: {
      shadowColor,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0.4 : 0.06,
      shadowRadius: 3,
      elevation: 2,
    },
    md: {
      shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.5 : 0.08,
      shadowRadius: 12,
      elevation: 5,
    },
    lg: {
      shadowColor,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: isDark ? 0.6 : 0.12,
      shadowRadius: 24,
      elevation: 10,
    },
  };
}

export type Elevation = ReturnType<typeof getElevation>;

export interface ThemeContextValue {
  themeMode: ThemeMode;
  setTheme: (mode: ThemeMode) => Promise<void>;
  isDark: boolean;
  colors: ThemeColors;
  isLoaded: boolean;
  spacing: Spacing;
  radius: Radius;
  typography: Typography;
  elevation: Elevation;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  // useColorScheme is the primary source, but it can lag / report stale values
  // in some setups (Expo Go, new architecture). Back it with an explicit
  // Appearance listener so the device scheme is read reliably and tracks live
  // light/dark toggles.
  const hookScheme = useColorScheme();
  const [listenerScheme, setListenerScheme] = useState(
    Appearance.getColorScheme()
  );
  const [themeMode, setThemeMode] = useState<ThemeMode>('system');
  const [isLoaded, setIsLoaded] = useState(false);

  const systemColorScheme = listenerScheme ?? hookScheme;

  useEffect(() => {
    loadThemePreference();
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setListenerScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  const loadThemePreference = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme) {
        setThemeMode(savedTheme as ThemeMode);
      }
    } catch (error) {
      console.error('Error loading theme preference:', error);
    } finally {
      setIsLoaded(true);
    }
  };

  const setTheme = async (mode: ThemeMode) => {
    try {
      setThemeMode(mode);
      await AsyncStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch (error) {
      console.error('Error saving theme preference:', error);
    }
  };

  // Determine actual theme based on preference
  const isDark = themeMode === 'dark' || (themeMode === 'system' && systemColorScheme === 'dark');
  const colors = isDark ? darkColors : lightColors;

  const value: ThemeContextValue = {
    themeMode,
    setTheme,
    isDark,
    colors,
    isLoaded,
    // Design tokens
    spacing,
    radius,
    typography,
    elevation: getElevation(isDark),
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

export { lightColors, darkColors };
export default ThemeContext;
