import type { AccentId, Appearance, ArchetypeId, FontChoice, ThemeId } from "./types";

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
  /** Headings, greetings and display figures. */
  title: string;
  /** Running serif text: reflections, journal lines. */
  text: string;
  italic: string;
  strong: string;
};

type ThemeDef = {
  name: string;
  line: string;
  light: Tokens;
  dark: Tokens;
  fonts: Faces;
  week: WeekStyle;
  /** Section titles set in small sans capitals with tracking, as a printed page or a score sheet would. */
  caps: boolean;
  /** The full-screen gradient behind a screen, top to bottom. */
  wash: { light: string[]; dark: string[]; locations?: number[] };
  /** A soft warm light from the top corner, laid over the wash. */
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

const newsreader = (title: string): Faces => ({
  title,
  text: "Newsreader_400Regular",
  italic: "Newsreader_400Regular_Italic",
  strong: "Newsreader_600SemiBold",
});
const lora = (title: string): Faces => ({ title, text: "Lora_400Regular", italic: "Lora_400Regular_Italic", strong: "Lora_600SemiBold" });

// One idea: a warm journal. Milky paper, pastel black ink and ginger, under a sky that cools at the top and warms
// toward the ground. Each theme keeps its own accent, serif voice and way of drawing a week.
export const themes: Record<ThemeId, ThemeDef> = {
  universal: {
    name: "Daylight",
    line: "Milky paper, pastel black and ginger. The house style.",
    light: mk("#f7f1e6", "#fffaf2", "#2a2522", "#934313", "#ffffff", "#efe5d3", "#6b5f54", "#e4d8c4", false),
    dark: mk("#191513", "#241e1b", "#f3eadd", "#f0a35a", "#2b1505", "#302723", "#b8a999", "#3a302a", true),
    fonts: newsreader("Newsreader_500Medium"),
    week: "bars",
    caps: false,
    wash: {
      light: ["#6E2A1F", "#B8481F", "#E06F2C", "#A8321F", "#120B0C"],
      dark: ["#6E2A1F", "#B8481F", "#E06F2C", "#A8321F", "#120B0C"],
      locations: [0, 0.25, 0.45, 0.68, 0.85],
    },
    glow: { light: "#E06F2C", dark: "#B8481F" },
  },
  editorial: {
    name: "Editorial",
    line: "Warm newsprint and cobalt. Tall display serif and ruled progress.",
    light: mk("#f3ecdf", "#fbf6ec", "#1f1c18", "#2a479e", "#ffffff", "#e8dfcd", "#62594c", "#dcd1bc", false),
    dark: mk("#151412", "#201d19", "#efe7d8", "#9db0f0", "#0d1433", "#2c2823", "#ada392", "#39332b", true),
    fonts: { ...newsreader("InstrumentSerif_400Regular"), italic: "InstrumentSerif_400Regular_Italic" },
    week: "bars",
    caps: true,
    wash: { light: ["#e4e8ef", "#f3ecdf", "#f1dcc2"], dark: ["#15161d", "#151412", "#2c2015"] },
    glow: { light: "#e9c9a2", dark: "#3d2c4a" },
  },
  performance: {
    name: "Performance",
    line: "Warm graphite and amber. Heavy serif numerals and a ring for the week.",
    light: mk("#efe9df", "#fbf7f0", "#1c1a17", "#874003", "#ffffff", "#e3dbcd", "#5c554b", "#d8cfbf", false),
    dark: mk("#12100e", "#1d1a17", "#f4efe6", "#ffb340", "#1f1200", "#292521", "#aaa296", "#353029", true),
    fonts: newsreader("Newsreader_700Bold"),
    week: "ring",
    caps: true,
    wash: { light: ["#e4e6e4", "#efe9df", "#f3d9b4"], dark: ["#141518", "#12100e", "#33230a"] },
    glow: { light: "#f2c078", dark: "#6b4208" },
  },
  studio: {
    name: "Studio",
    line: "Gallery white and vermilion. Light serif titles and a mosaic week.",
    light: mk("#fbf7f1", "#ffffff", "#231f1c", "#a83016", "#ffffff", "#f1eae0", "#665d55", "#e7dfd3", false),
    dark: mk("#161211", "#211b19", "#f5ede6", "#ff8163", "#2a0a02", "#2d2623", "#b0a59c", "#3a312d", true),
    fonts: newsreader("Newsreader_300Light"),
    week: "mosaic",
    caps: false,
    wash: { light: ["#f0edf1", "#fbf7f1", "#f9ddd0"], dark: ["#1c151c", "#161211", "#361810"] },
    glow: { light: "#f6c3ae", dark: "#5c2418" },
  },
  architect: {
    name: "Architect",
    line: "Dusk slate over sand. A sturdy serif and stepped milestones.",
    light: mk("#f1ede8", "#fbf9f5", "#1e2229", "#3b5a80", "#ffffff", "#e4dfd7", "#575a61", "#d9d3c9", false),
    dark: mk("#14151a", "#1d1f26", "#ebe9e6", "#9dbde6", "#0a1a2b", "#272a33", "#a5a8b0", "#343843", true),
    fonts: lora("Lora_600SemiBold"),
    week: "steps",
    caps: true,
    wash: { light: ["#e1e8f0", "#f1ede8", "#efdccb"], dark: ["#121722", "#14151a", "#2b2020"] },
    glow: { light: "#ecc9ae", dark: "#3f2d3c" },
  },
  nature: {
    name: "Nature",
    line: "Sage, oat and morning light. A soft serif and the week as stones.",
    light: mk("#f2f0e6", "#fbfaf3", "#1e221c", "#44694f", "#ffffff", "#e5e3d4", "#596053", "#d9d7c5", false),
    dark: mk("#131612", "#1c201b", "#ebefe4", "#a3cfae", "#0c2318", "#262b24", "#a3aa9c", "#31382f", true),
    fonts: lora("Lora_500Medium"),
    week: "stones",
    caps: false,
    wash: { light: ["#e1ebe5", "#f2f0e6", "#f1e2c2"], dark: ["#101813", "#131612", "#2a2413"] },
    glow: { light: "#ecd49c", dark: "#4a3a14" },
  },
};

export const themeOrder: ThemeId[] = ["universal", "editorial", "performance", "studio", "architect", "nature"];

export const accents: Record<
  Exclude<AccentId, "theme">,
  { name: string; mood: string; light: [string, string]; dark: [string, string] }
> = {
  ink: { name: "Ink", mood: "Quiet charcoal and crisp restraint.", light: ["#2a2522", "#ffffff"], dark: ["#f3eadd", "#191513"] },
  slate: { name: "Dusk", mood: "Soft slate blue for calm focus.", light: ["#3b536b", "#ffffff"], dark: ["#a2bdd8", "#0d1a26"] },
  cobalt: { name: "Cobalt", mood: "Clear academic blue, steady and sharp.", light: ["#1f3fa6", "#ffffff"], dark: ["#8fa6f2", "#0d1433"] },
  sage: { name: "Sage", mood: "Muted botanical green that eases tension.", light: ["#3e6b57", "#ffffff"], dark: ["#9ccfb4", "#0c2318"] },
  moss: { name: "Moss", mood: "Warm olive-pine with grounded calm.", light: ["#4d6241", "#ffffff"], dark: ["#afc49e", "#121c0e"] },
  ochre: { name: "Ochre", mood: "Honeyed sand and soft morning light.", light: ["#8a5d1c", "#ffffff"], dark: ["#e8bf7c", "#261804"] },
  amber: { name: "Amber", mood: "Warm lantern glow, energetic yet gentle.", light: ["#964804", "#ffffff"], dark: ["#ffb340", "#1f1200"] },
  clay: { name: "Clay", mood: "Sun-baked terracotta and linen.", light: ["#9c3f2a", "#ffffff"], dark: ["#f0947d", "#2a0a02"] },
  plum: { name: "Fig", mood: "Muted dusk plum, reflective and serene.", light: ["#6a4158", "#ffffff"], dark: ["#d6a6c0", "#220f1a"] },
};
export const accentOrder: AccentId[] = ["theme", "ink", "slate", "cobalt", "sage", "moss", "ochre", "amber", "clay", "plum"];

export const fontChoices: Record<
  FontChoice,
  { name: string; sample: string; note: string; faces?: Faces }
> = {
  theme: { name: "Theme pairing", sample: "Matches your palette", note: "Automatically harmonizes with the theme you choose." },
  newsreader: {
    name: "Newsreader",
    sample: "Calm literary serif",
    note: "Balanced optical serif designed for unhurried reading.",
    faces: newsreader("Newsreader_500Medium"),
  },
  lora: {
    name: "Lora",
    sample: "Warm contemporary serif",
    note: "Soft brushed curves suited for journals and reflection.",
    faces: lora("Lora_500Medium"),
  },
  instrument: {
    name: "Instrument Serif",
    sample: "Tall editorial voice",
    note: "Refined headline contrast paired with calm readable prose.",
    faces: { ...newsreader("InstrumentSerif_400Regular"), italic: "InstrumentSerif_400Regular_Italic" },
  },
  system: {
    name: "Clean Sans",
    sample: "Crisp modern simplicity",
    note: "Follows your device's native sans-serif for pure clarity.",
    faces: { title: "", text: "", italic: "", strong: "" },
  },
};
export const fontChoiceOrder: FontChoice[] = ["theme", "newsreader", "lora", "instrument", "system"];

/** Resolves effective font faces honoring an explicit typography override. */
export function resolveFonts(themeId: ThemeId, fontChoice: FontChoice = "theme"): Faces {
  if (fontChoice === "theme" || !fontChoices[fontChoice]?.faces) {
    return themes[themeId].fonts;
  }
  return fontChoices[fontChoice].faces!;
}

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

/** The burnt orange the app's serif headlines are set in; dark enough for milky paper, light enough for night. */
export const burnt = { light: "#8f3a0b", dark: "#f2a562" } as const;

export type Wash = { colors: string[]; locations: number[]; glow: string; flat: boolean };

/** The gradient behind a screen. High Contrast flattens it to the plain ground. */
export function resolveWash(cfg: ThemeConfig, scheme: "light" | "dark"): Wash {
  if (cfg.appearance === "contrast") {
    const bg = resolveTokens(cfg, scheme).background;
    return { colors: [bg, bg, bg], locations: [0, 0.5, 1], glow: bg, flat: true };
  }
  const def = themes[cfg.theme];
  const colors = def.wash[scheme];
  const locations = def.wash.locations ?? [0, 0.42, 1];
  return { colors, locations, glow: def.glow[scheme], flat: false };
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
