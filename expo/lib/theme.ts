import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { createContext, createElement, type ReactNode, useContext, useMemo } from "react";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

import { useProfile } from "./store";
import { burnt, resolveFonts, resolveTokens, resolveWash, themes, type ThemeConfig, type Tokens, type Wash } from "./themes";

export { innerRadius, radius } from "./radius";

// Onboarding-only visual system: warm sunset-to-obsidian vertical gradient with high-contrast dark translucent cards.
export const ONBOARDING_GRADIENT_COLORS = ["#6E2A1F", "#B8481F", "#E06F2C", "#A8321F", "#120B0C"] as const;
export const ONBOARDING_GRADIENT_LOCATIONS = [0, 0.25, 0.45, 0.68, 0.85] as const;
export const ONBOARDING_BURNT = "#FFE0C2";
export const ONBOARDING_CARD_SURFACE = "rgba(20, 12, 13, 0.72)";
export const ONBOARDING_CARD_SURFACE_STRONG = "rgba(18, 11, 12, 0.84)";
export const ONBOARDING_CARD_BORDER = "rgba(255, 232, 212, 0.22)";

export const onboardingTokens: Tokens = {
  background: "#120B0C",
  foreground: "#FFF7F0",
  card: "#1B1011",
  cardForeground: "#FFF7F0",
  primary: "#F28C38",
  primaryForeground: "#1A0D0A",
  secondary: "#2E1C1D",
  secondaryForeground: "#FFF7F0",
  muted: "#2E1C1D",
  mutedForeground: "#E8D4C2",
  destructive: "#FF8B7B",
  destructiveForeground: "#220503",
  border: "#5A3A35",
  input: "#190F10",
};

type ThemeOverride = { colors: Tokens; scheme: ColorScheme; burnt: string };
const ThemeOverrideContext = createContext<ThemeOverride | null>(null);

export function ThemeOverrideProvider({
  colors,
  scheme,
  burntColor,
  children,
}: {
  colors: Tokens;
  scheme: ColorScheme;
  burntColor: string;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ colors, scheme, burnt: burntColor }), [burntColor, colors, scheme]);
  return createElement(ThemeOverrideContext.Provider, { value }, children);
}

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// The Daylight theme, mirrored in global.css as the values before the person's own theme is applied.
// Every theme's colors live in lib/themes.ts; the root layout hands the chosen one to NativeWind as variables.
export const palette = { light: themes.universal.light, dark: themes.universal.dark } as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = Tokens;

/** The active profile's theme, accent and appearance; switching profile switches all three. */
export function useThemeConfig(): ThemeConfig {
  const { theme, accent, appearance } = useProfile().prefs;
  return useMemo(() => ({ theme, accent, appearance }), [theme, accent, appearance]);
}
/** The chosen theme's lettering (with optional typography override) and the way it draws a week. */
export function useThemeStyle() {
  const { theme, fontChoice } = useProfile().prefs;
  const def = themes[theme];
  const fonts = useMemo(() => resolveFonts(theme, fontChoice ?? "theme"), [fontChoice, theme]);
  return { fonts, family: fonts.title || undefined, week: def.week, caps: def.caps };
}
/** The cool-to-warm gradient behind the current screen, for the theme and appearance in use. */
export function useWash(): Wash {
  const cfg = useThemeConfig();
  const scheme = useAppColorScheme();
  return useMemo(() => resolveWash(cfg, scheme), [cfg, scheme]);
}

/** Headline ink: warm burnt terracotta by default, or harmonized with accent / primary ink. */
export function useBurnt(): string {
  const override = useContext(ThemeOverrideContext);
  const scheme = useAppColorScheme();
  const colors = useThemeColors();
  const tone = useProfile().prefs.headlineTone ?? "burnt";
  if (override) return override.burnt;
  if (tone === "accent") return colors.primary;
  if (tone === "ink") return colors.foreground;
  return burnt[scheme];
}

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  const override = useContext(ThemeOverrideContext);
  const current = useColorScheme().colorScheme === "dark" ? "dark" : "light";
  return override ? override.scheme : current;
}

export function useThemeColors(): ThemeColors {
  const override = useContext(ThemeOverrideContext);
  const cfg = useThemeConfig();
  const scheme = useColorScheme().colorScheme === "dark" ? "dark" : "light";
  const resolved = useMemo(() => resolveTokens(cfg, scheme), [cfg, scheme]);
  return override ? override.colors : resolved;
}

function hexToRgba(hex: string, alpha: number): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Card fill: solid in High Contrast or Reduce Transparency, 85% opaque over gradient themes. */
export function useCardSurface(): string {
  const c = useThemeColors();
  const { appearance, reduceTransparency } = useProfile().prefs;
  if (appearance === "contrast" || reduceTransparency) return c.card;
  return hexToRgba(c.card, 0.85);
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
