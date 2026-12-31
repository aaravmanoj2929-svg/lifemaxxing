import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { useMemo } from "react";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

import { useProfile } from "./store";
import { resolveHeadline, resolveTokens, resolveWash, themes, type ThemeConfig, type Tokens, type Wash } from "./themes";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// The Daylight theme, mirrored in global.css as the values before the person's own theme is applied.
// Every theme's colors live in lib/themes.ts; the root layout hands the chosen one to NativeWind as variables.
export const palette = { light: themes.universal.light, dark: themes.universal.dark } as const;

export type ColorScheme = keyof typeof palette;

export type ThemeDepth = {
  borderWidth: number;
  borderColor: string;
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: 0; height: number };
  elevation: number;
  boxShadow: string;
};

const shadowByScheme: Record<ColorScheme, ThemeDepth> = {
  light: {
    borderWidth: 0.5,
    borderColor: "rgba(42,37,34,0.10)",
    shadowColor: "#2a2522",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 3,
    boxShadow: "0 8px 24px rgba(42,37,34,0.12)",
  },
  dark: {
    borderWidth: 0.5,
    borderColor: "rgba(255,255,255,0.12)",
    shadowColor: "#000000",
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
    boxShadow: "0 8px 24px rgba(0,0,0,0.36)",
  },
};

export type ThemeColors = Tokens & { shadow: ThemeDepth };

/** The active profile's theme, accent and appearance; switching profile switches all three. */
export function useThemeConfig(): ThemeConfig {
  const { theme, accent, appearance } = useProfile().prefs;
  return useMemo(() => ({ theme, accent, appearance }), [theme, accent, appearance]);
}
/** The chosen theme's lettering and the way it draws a week. */
export function useThemeStyle() {
  const def = themes[useThemeConfig().theme];
  return { fonts: def.fonts, family: def.fonts.title, week: def.week, caps: def.caps };
}
/** The cool-to-warm gradient behind the current screen, for the theme and appearance in use. */
export function useWash(): Wash {
  const cfg = useThemeConfig();
  const scheme = useAppColorScheme();
  return useMemo(() => resolveWash(cfg, scheme), [cfg, scheme]);
}

/** The display headline color from the active theme and accent palette. */
export function useBurnt(): string {
  const cfg = useThemeConfig();
  const scheme = useAppColorScheme();
  return resolveHeadline(cfg, scheme);
}

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  const cfg = useThemeConfig();
  const scheme = useAppColorScheme();
  return useMemo(() => ({ ...resolveTokens(cfg, scheme), shadow: shadowByScheme[scheme] }), [cfg, scheme]);
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme, colors: Tokens = palette[scheme]): Theme {
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};

export function useNavigationTheme(): Theme {
  const scheme = useAppColorScheme();
  const colors = useThemeColors();
  return useMemo(() => navigationTheme(scheme, scheme === "dark" ? DarkTheme : DefaultTheme, colors), [scheme, colors]);
}
