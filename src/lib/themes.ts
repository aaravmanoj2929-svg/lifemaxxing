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

export type Faces = {
  /** CSS font-family stack for headings, greetings and display figures. */
  title: string;
  titleWeight: number;
  /** Running serif text: reflections, journal lines. */
  text: string;
};

type ThemeDef = {
  name: string;
  line: string;
  light: Tokens;
  dark: Tokens;
  fonts: Faces;
  week: WeekStyle;
  caps: boolean;
  wash: { light: [string, string, string]; dark: [string, string, string] };
  glow: { light: string; dark: string };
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
  destructive: dark ? "#ff8474" : "#b3261a",
  destructiveForeground: dark ? "#200300" : "#ffffff",
  border,
  input: secondary,
});

const newsreader = (titleWeight: number): Faces => ({
  title: '"Newsreader", Georgia, serif',
  titleWeight,
  text: '"Newsreader", Georgia, serif',
});
const lora = (titleWeight: number): Faces => ({
  title: '"Lora", Georgia, serif',
  titleWeight,
  text: '"Lora", Georgia, serif',
});

export const themes: Record<ThemeId, ThemeDef> = {
  universal: {
    name: "Daylight",
    line: "Milky paper, pastel black and ginger. The house style.",
    light: mk(
      "#f7f1e6",
      "#fffaf2",
      "#2a2522",
      "#934313",
      "#ffffff",
      "#efe5d3",
      "#6b5f54",
      "#e4d8c4",
      false,
    ),
    dark: mk(
      "#191513",
      "#241e1b",
      "#f3eadd",
      "#f0a35a",
      "#2b1505",
      "#302723",
      "#b8a999",
      "#3a302a",
      true,
    ),
    fonts: newsreader(500),
    week: "bars",
    caps: false,
    wash: { light: ["#e8ecee", "#f7f1e6", "#f6dfc6"], dark: ["#1c1a22", "#191513", "#33200f"] },
    glow: { light: "#f0c49a", dark: "#5a3018" },
  },
  editorial: {
    name: "Editorial",
    line: "Warm newsprint and cobalt. Tall display serif and ruled progress.",
    light: mk(
      "#f3ecdf",
      "#fbf6ec",
      "#1f1c18",
      "#2a479e",
      "#ffffff",
      "#e8dfcd",
      "#62594c",
      "#dcd1bc",
      false,
    ),
    dark: mk(
      "#151412",
      "#201d19",
      "#efe7d8",
      "#9db0f0",
      "#0d1433",
      "#2c2823",
      "#ada392",
      "#39332b",
      true,
    ),
    fonts: {
      title: '"Instrument Serif", Georgia, serif',
      titleWeight: 400,
      text: '"Newsreader", Georgia, serif',
    },
    week: "bars",
    caps: true,
    wash: { light: ["#e4e8ef", "#f3ecdf", "#f1dcc2"], dark: ["#15161d", "#151412", "#2c2015"] },
    glow: { light: "#e9c9a2", dark: "#3d2c4a" },
  },
  performance: {
    name: "Performance",
    line: "Warm graphite and amber. Heavy serif numerals and a ring for the week.",
    light: mk(
      "#efe9df",
      "#fbf7f0",
      "#1c1a17",
      "#874003",
      "#ffffff",
      "#e3dbcd",
      "#5c554b",
      "#d8cfbf",
      false,
    ),
    dark: mk(
      "#12100e",
      "#1d1a17",
      "#f4efe6",
      "#ffb340",
      "#1f1200",
      "#292521",
      "#aaa296",
      "#353029",
      true,
    ),
    fonts: newsreader(700),
    week: "ring",
    caps: true,
    wash: { light: ["#e4e6e4", "#efe9df", "#f3d9b4"], dark: ["#141518", "#12100e", "#33230a"] },
    glow: { light: "#f2c078", dark: "#6b4208" },
  },
  studio: {
    name: "Studio",
    line: "Gallery white and vermilion. Light serif titles and a mosaic week.",
    light: mk(
      "#fbf7f1",
      "#ffffff",
      "#231f1c",
      "#a83016",
      "#ffffff",
      "#f1eae0",
      "#665d55",
      "#e7dfd3",
      false,
    ),
    dark: mk(
      "#161211",
      "#211b19",
      "#f5ede6",
      "#ff8163",
      "#2a0a02",
      "#2d2623",
      "#b0a59c",
      "#3a312d",
      true,
    ),
    fonts: newsreader(300),
    week: "mosaic",
    caps: false,
    wash: { light: ["#f0edf1", "#fbf7f1", "#f9ddd0"], dark: ["#1c151c", "#161211", "#361810"] },
    glow: { light: "#f6c3ae", dark: "#5c2418" },
  },
  architect: {
    name: "Architect",
    line: "Dusk slate over sand. A sturdy serif and stepped milestones.",
    light: mk(
      "#f1ede8",
      "#fbf9f5",
      "#1e2229",
      "#3b5a80",
      "#ffffff",
      "#e4dfd7",
      "#575a61",
      "#d9d3c9",
      false,
    ),
    dark: mk(
      "#14151a",
      "#1d1f26",
      "#ebe9e6",
      "#9dbde6",
      "#0a1a2b",
      "#272a33",
      "#a5a8b0",
      "#343843",
      true,
    ),
    fonts: lora(600),
    week: "steps",
    caps: true,
    wash: { light: ["#e1e8f0", "#f1ede8", "#efdccb"], dark: ["#121722", "#14151a", "#2b2020"] },
    glow: { light: "#ecc9ae", dark: "#3f2d3c" },
  },
  nature: {
    name: "Nature",
    line: "Sage, oat and morning light. A soft serif and the week as stones.",
    light: mk(
      "#f2f0e6",
      "#fbfaf3",
      "#1e221c",
      "#44694f",
      "#ffffff",
      "#e5e3d4",
      "#596053",
      "#d9d7c5",
      false,
    ),
    dark: mk(
      "#131612",
      "#1c201b",
      "#ebefe4",
      "#a3cfae",
      "#0c2318",
      "#262b24",
      "#a3aa9c",
      "#31382f",
      true,
    ),
    fonts: lora(500),
    week: "stones",
    caps: false,
    wash: { light: ["#e1ebe5", "#f2f0e6", "#f1e2c2"], dark: ["#101813", "#131612", "#2a2413"] },
    glow: { light: "#ecd49c", dark: "#4a3a14" },
  },
};

export const themeOrder: ThemeId[] = [
  "universal",
  "editorial",
  "performance",
  "studio",
  "architect",
  "nature",
];

export const accents: Record<
  Exclude<AccentId, "theme">,
  { name: string; light: [string, string]; dark: [string, string] }
> = {
  ink: { name: "Ink", light: ["#2a2522", "#ffffff"], dark: ["#f3eadd", "#191513"] },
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
        ? {
            ...t,
            foreground: "#000000",
            cardForeground: "#000000",
            mutedForeground: "#2e2e30",
            border: "#77777c",
            card: "#ffffff",
          }
        : {
            ...t,
            foreground: "#ffffff",
            cardForeground: "#ffffff",
            mutedForeground: "#dcdce0",
            border: "#9a9aa0",
            background: "#000000",
          };
  }
  return t;
}

export const burnt = { light: "#8f3a0b", dark: "#f2a562" } as const;

export type Wash = { colors: [string, string, string]; glow: string; flat: boolean };

export function resolveWash(cfg: ThemeConfig, scheme: "light" | "dark"): Wash {
  if (cfg.appearance === "contrast") {
    const bg = resolveTokens(cfg, scheme).background;
    return { colors: [bg, bg, bg], glow: bg, flat: true };
  }
  const def = themes[cfg.theme];
  return { colors: def.wash[scheme], glow: def.glow[scheme], flat: false };
}

export const archetypes: Record<
  ArchetypeId,
  { name: string; line: string; theme: ThemeId; special: string }
> = {
  scholar: {
    name: "The Scholar",
    line: "Study plans, revision and spaced review come first.",
    theme: "editorial",
    special: "Due for review",
  },
  athlete: {
    name: "The Athlete",
    line: "Training rhythm, variety and recovery come first.",
    theme: "performance",
    special: "Recovery",
  },
  creator: {
    name: "The Creator",
    line: "Projects, practice sessions and creative runs come first.",
    theme: "studio",
    special: "Projects",
  },
  builder: {
    name: "The Builder",
    line: "Milestones, skill pathways and deliverables come first.",
    theme: "architect",
    special: "Milestones",
  },
  explorer: {
    name: "The Explorer",
    line: "Discovery, beginner pathways and new experiences come first.",
    theme: "nature",
    special: "Discover",
  },
  generalist: {
    name: "The Balanced Generalist",
    line: "A balanced week, with overload made visible.",
    theme: "universal",
    special: "Balance",
  },
  mix: {
    name: "My own mix",
    line: "No preset. Arrange Today yourself.",
    theme: "universal",
    special: "Balance",
  },
};
export const archetypeOrder: ArchetypeId[] = [
  "scholar",
  "athlete",
  "creator",
  "builder",
  "explorer",
  "generalist",
  "mix",
];

/** A starting layout from what the person chose; never from who they are. */
export function suggestArchetype(domains: string[], primary: string): ArchetypeId {
  const groups: Record<string, ArchetypeId> = {
    academics: "scholar",
    focus: "scholar",
    fitness: "athlete",
    sleep: "athlete",
    nutrition: "athlete",
    creativity: "creator",
    career: "builder",
    digital: "builder",
    finance: "builder",
    lifeskills: "builder",
    hobbies: "explorer",
    social: "explorer",
    community: "explorer",
  };
  if (primary && groups[primary] && domains.length <= 4) return groups[primary];
  const tally: Partial<Record<ArchetypeId, number>> = {};
  for (const d of domains) {
    const g = groups[d];
    if (g) tally[g] = (tally[g] ?? 0) + (d === primary ? 2 : 1);
  }
  const sorted = Object.entries(tally).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
  const first = sorted[0];
  if (!first) return "generalist";
  if (domains.length >= 5 && (first[1] ?? 0) <= 2) return "generalist";
  return first[0] as ArchetypeId;
}
