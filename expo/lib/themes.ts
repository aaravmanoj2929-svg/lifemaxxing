import { Platform } from "react-native";

import type { AccentId, Appearance, ArchetypeId, ThemeId } from "./types";

export type Tokens = {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
};

export type WeekStyle = "bars" | "ring" | "mosaic" | "steps" | "stones";

type ThemeDef = {
  name: string;
  line: string;
  light: Tokens;
  dark: Tokens;
  face: "system" | "serif" | "rounded";
  titleWeight: "300" | "500" | "600" | "700" | "800";
  week: WeekStyle;
  /** Section titles set in small capitals with tracking, as a printed page or a score sheet would. */
  caps: boolean;
};

const mk = (
  background: string,
  card: string,
  foreground: string,
  primary: string,
  primaryForeground: string,
  secondary: string,
  mutedForeground: string,
  border: string,
  dark: boolean,
): Tokens => ({
  background,
  foreground,
  card,
  cardForeground: foreground,
  primary,
  primaryForeground,
  secondary,
  secondaryForeground: foreground,
  muted: secondary,
  mutedForeground,
  destructive: dark ? "#ff6b5e" : "#c4261a",
  destructiveForeground: dark ? "#200300" : "#ffffff",
  border,
  input: secondary,
});

// One idea: the control layer is the same quiet glass everywhere; the ground, the lettering and the way a week is drawn belong to the person.
export const themes: Record<ThemeId, ThemeDef> = {
  universal: {
    name: "Daylight",
    line: "Neutral ground, ink for actions, colour left to the pictures.",
    light: mk("#f6f6f7", "#ffffff", "#0b0b0c", "#111113", "#ffffff", "#ebebed", "#5e5e63", "#e3e3e6", false),
    dark: mk("#000000", "#161618", "#f5f5f7", "#f5f5f7", "#000000", "#232326", "#a1a1a8", "#2c2c30", true),
    face: "system",
    titleWeight: "700",
    week: "bars",
    caps: false,
  },
  editorial: {
    name: "Editorial",
    line: "Warm paper, ink and cobalt. Serif titles and ruled progress.",
    light: mk("#f4efe6", "#fbf8f2", "#1b1a17", "#1f3fa6", "#ffffff", "#e9e2d5", "#5f5a50", "#ddd5c6", false),
    dark: mk("#151412", "#1f1d1a", "#efe9dd", "#8fa6f2", "#0d1433", "#2a2723", "#a8a193", "#36322c", true),
    face: "serif",
    titleWeight: "600",
    week: "bars",
    caps: true,
  },
  performance: {
    name: "Performance",
    line: "Graphite and amber. Heavy numerals and a ring for the week.",
    light: mk("#edeeec", "#ffffff", "#111312", "#a84e00", "#ffffff", "#e0e2df", "#575b58", "#d6d8d4", false),
    dark: mk("#0e100f", "#191c1a", "#f2f4f0", "#ffb340", "#1f1200", "#242826", "#a3a8a3", "#2e3330", true),
    face: "system",
    titleWeight: "800",
    week: "ring",
    caps: true,
  },
  studio: {
    name: "Studio",
    line: "Gallery white and vermilion. Light titles and a mosaic week.",
    light: mk("#faf9f7", "#ffffff", "#1a1817", "#c8371b", "#ffffff", "#efece8", "#625c57", "#e4e0da", false),
    dark: mk("#121110", "#1c1a19", "#f3efea", "#ff7a5c", "#2a0a02", "#282523", "#aaa29b", "#35312e", true),
    face: "system",
    titleWeight: "300",
    week: "mosaic",
    caps: false,
  },
  architect: {
    name: "Architect",
    line: "Slate and muted blue. A crisp grid and stepped milestones.",
    light: mk("#eef1f4", "#ffffff", "#121a24", "#2f5d8c", "#ffffff", "#e0e5eb", "#51606f", "#d5dce4", false),
    dark: mk("#0d1218", "#161d26", "#e8eef5", "#8db8e8", "#0a1a2b", "#1f2833", "#9aa8b8", "#2a3542", true),
    face: "system",
    titleWeight: "600",
    week: "steps",
    caps: true,
  },
  nature: {
    name: "Nature",
    line: "Mineral greys, sage and rounded letters. The week as stones.",
    light: mk("#f1f3ef", "#fbfcfa", "#18201b", "#3e6b57", "#ffffff", "#e2e7e0", "#55625a", "#d6ddd4", false),
    dark: mk("#0f1512", "#18201c", "#e9f0ea", "#9ccfb4", "#0c2318", "#212b25", "#9daaa1", "#2c3830", true),
    face: "rounded",
    titleWeight: "600",
    week: "stones",
    caps: false,
  },
};

export const themeOrder: ThemeId[] = ["universal", "editorial", "performance", "studio", "architect", "nature"];

export const accents: Record<Exclude<AccentId, "theme">, { name: string; light: [string, string]; dark: [string, string] }> = {
  ink: { name: "Ink", light: ["#111113", "#ffffff"], dark: ["#f5f5f7", "#000000"] },
  cobalt: { name: "Cobalt", light: ["#1f3fa6", "#ffffff"], dark: ["#8fa6f2", "#0d1433"] },
  amber: { name: "Amber", light: ["#a84e00", "#ffffff"], dark: ["#ffb340", "#1f1200"] },
  sage: { name: "Sage", light: ["#3e6b57", "#ffffff"], dark: ["#9ccfb4", "#0c2318"] },
  clay: { name: "Clay", light: ["#b0432a", "#ffffff"], dark: ["#ff8f73", "#2a0a02"] },
};
export const accentOrder: AccentId[] = ["theme", "ink", "cobalt", "amber", "sage", "clay"];

export type ThemeConfig = { theme: ThemeId; accent: AccentId; appearance: Appearance };

export function resolveTokens(cfg: ThemeConfig, scheme: "light" | "dark"): Tokens {
  const base = themes[cfg.theme][scheme];
  let t: Tokens = { ...base };
  if (cfg.accent !== "theme") {
    const [primary, primaryForeground] = accents[cfg.accent][scheme];
    t = { ...t, primary, primaryForeground };
  }
  if (cfg.appearance === "contrast") {
    t =
      scheme === "light"
        ? { ...t, foreground: "#000000", cardForeground: "#000000", mutedForeground: "#2e2e30", border: "#77777c", card: "#ffffff" }
        : { ...t, foreground: "#ffffff", cardForeground: "#ffffff", mutedForeground: "#dcdce0", border: "#9a9aa0", background: "#000000" };
  }
  return t;
}

const channels = (hex: string) =>
  `${parseInt(hex.slice(1, 3), 16)} ${parseInt(hex.slice(3, 5), 16)} ${parseInt(hex.slice(5, 7), 16)}`;

/** CSS variables for NativeWind's `vars()`, in the channel form global.css uses. */
export function tokenVars(t: Tokens): Record<string, string> {
  return {
    "--background": channels(t.background),
    "--foreground": channels(t.foreground),
    "--card": channels(t.card),
    "--card-foreground": channels(t.cardForeground),
    "--primary": channels(t.primary),
    "--primary-foreground": channels(t.primaryForeground),
    "--secondary": channels(t.secondary),
    "--secondary-foreground": channels(t.secondaryForeground),
    "--muted": channels(t.muted),
    "--muted-foreground": channels(t.mutedForeground),
    "--destructive": channels(t.destructive),
    "--destructive-foreground": channels(t.destructiveForeground),
    "--border": channels(t.border),
    "--input": channels(t.input),
  };
}

/** The system's own voices; Android has no rounded design, so it keeps its plain face there. */
export function faceFamily(face: ThemeDef["face"]): string | undefined {
  if (face === "serif") return Platform.select({ ios: "ui-serif", android: "serif", default: "ui-serif, 'New York', Georgia, serif" });
  if (face === "rounded")
    return Platform.select({ ios: "ui-rounded", android: undefined, default: "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif" });
  return undefined;
}

export const archetypes: Record<ArchetypeId, { name: string; line: string; theme: ThemeId; special: string }> = {
  scholar: { name: "The Scholar", line: "Study plans, revision and spaced review come first.", theme: "editorial", special: "Due for review" },
  athlete: { name: "The Athlete", line: "Training rhythm, variety and recovery come first.", theme: "performance", special: "Recovery" },
  creator: { name: "The Creator", line: "Projects, practice sessions and creative runs come first.", theme: "studio", special: "Projects" },
  builder: { name: "The Builder", line: "Milestones, skill pathways and deliverables come first.", theme: "architect", special: "Milestones" },
  explorer: { name: "The Explorer", line: "Discovery, beginner pathways and new experiences come first.", theme: "nature", special: "Discover" },
  generalist: { name: "The Balanced Generalist", line: "A balanced week, with overload made visible.", theme: "universal", special: "Balance" },
  mix: { name: "My own mix", line: "No preset. Arrange Today yourself.", theme: "universal", special: "Balance" },
};
export const archetypeOrder: ArchetypeId[] = ["scholar", "athlete", "creator", "builder", "explorer", "generalist", "mix"];

/** A starting layout from what the person chose; never from who they are. */
export function suggestArchetype(domains: string[], primary: string): ArchetypeId {
  const groups: Record<string, ArchetypeId> = {
    academics: "scholar", focus: "scholar",
    fitness: "athlete", sleep: "athlete", nutrition: "athlete",
    creativity: "creator",
    career: "builder", digital: "builder", finance: "builder", lifeskills: "builder",
    hobbies: "explorer", social: "explorer", community: "explorer",
  };
  if (primary && groups[primary] && domains.length <= 4) return groups[primary];
  const tally: Partial<Record<ArchetypeId, number>> = {};
  for (const d of domains) {
    const g = groups[d];
    if (g) tally[g] = (tally[g] ?? 0) + (d === primary ? 2 : 1);
  }
  const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  if (!sorted.length) return "generalist";
  if (domains.length >= 5 && sorted[0][1] <= 2) return "generalist";
  return sorted[0][0] as ArchetypeId;
}
