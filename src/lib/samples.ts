import { library } from "./activities";
import { getDomain } from "./domains";
import { addDays, buildPlan, dayKey, keyToDate, xpFor, type Ctx } from "./engine";
import { archetypes } from "./themes";
import type {
  ArchetypeId,
  Completion,
  Goal,
  ModuleId,
  ModuleSetting,
  Prefs,
  Profile,
} from "./types";

const orders: Record<ArchetypeId, ModuleId[]> = {
  scholar: ["quests", "special", "focus", "week", "domains", "level"],
  athlete: ["week", "quests", "special", "focus", "domains", "level"],
  creator: ["focus", "quests", "special", "week", "domains", "level"],
  builder: ["quests", "special", "week", "focus", "domains", "level"],
  explorer: ["quests", "special", "domains", "focus", "week", "level"],
  generalist: ["quests", "week", "special", "focus", "domains", "level"],
  mix: ["quests", "week", "focus", "special", "domains", "level"],
};

export function defaultModules(archetype: ArchetypeId): ModuleSetting[] {
  return orders[archetype].map((id) => ({
    id,
    shown: true,
    large: id === orders[archetype][0] || id === "quests",
  }));
}

export const planDefaults = {
  dailyMinutes: 30,
  sessionMinutes: 20,
  sessionsPerWeek: 5,
  effort: 2,
  pace: 3,
};

export function defaultPrefs(): Prefs {
  return {
    name: "",
    ageBand: "",
    lifeStage: "",
    studyFocus: [],
    domains: [],
    primary: "",
    secondary: [],
    levels: {},
    ...planDefaults,
    emphasis: {},
    varies: false,
    weekendDiffers: false,
    weekendMinutes: planDefaults.dailyMinutes,
    taskStyle: "timed",
    showAllActivities: false,
    motivations: [],
    obstacles: [],
    archetype: "generalist",
    theme: "universal",
    appearance: "system",
    glass: "regular",
    accent: "theme",
    density: "expressive",
    reduceMotion: false,
    largerText: false,
    reduceTransparency: false,
    lowClutter: false,
    streaks: true,
    restDays: 2,
    paused: false,
    modules: defaultModules("generalist"),
  };
}

export function emptyProfile(id: string, prefs: Prefs, sample = false): Profile {
  return {
    id,
    sample,
    prefs,
    goals: [],
    completions: [],
    plan: {},
    manual: {},
    lighter: {},
    favourites: [],
    saved: [],
    dismissed: [],
    custom: [],
    customDomains: [],
    reviews: [],
    stamps: [],
    healthLogs: [],
    session: null,
  };
}

const domainNames = new WeakMap<Profile["customDomains"], (id: string) => string>();
function domainNameFor(custom: Profile["customDomains"]) {
  let name = domainNames.get(custom);
  if (!name) {
    name = (id) => getDomain(id, custom).short;
    domainNames.set(custom, name);
  }
  return name;
}

export const ctxFor = (p: Profile, today: string): Ctx => ({
  prefs: p.prefs,
  completions: p.completions,
  favourites: p.favourites,
  dismissed: p.dismissed,
  today,
  domainName: domainNameFor(p.customDomains),
});

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

type SampleSpec = {
  id: string;
  seed: number;
  prefs: Partial<Prefs> & { archetype: ArchetypeId };
  goals: Omit<Goal, "id" | "status" | "reviewDate">[];
  away: [number, number];
  favourites: string[];
};

function build(spec: SampleSpec, today: string): Profile {
  const prefs: Prefs = {
    ...defaultPrefs(),
    ...spec.prefs,
    theme: archetypes[spec.prefs.archetype].theme,
    modules: defaultModules(spec.prefs.archetype),
  };
  const p = emptyProfile(spec.id, prefs, true);
  p.favourites = spec.favourites;
  const rand = seeded(spec.seed);
  const pool = library.filter(
    (a) => prefs.domains.includes(a.domain) && a.minutes <= prefs.sessionMinutes + 20,
  );
  const weighted = pool.flatMap((a) =>
    a.domain === prefs.primary ? [a, a, a] : prefs.secondary.includes(a.domain) ? [a, a] : [a],
  );
  const completions: Completion[] = [];
  for (let back = 27; back >= 1; back--) {
    const r = rand();
    if (back >= spec.away[0] && back <= spec.away[1]) continue;
    if (r < 0.24) continue;
    const n = 1 + (rand() > 0.5 ? 1 : 0) + (rand() > 0.82 ? 1 : 0);
    const date = addDays(today, -back);
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) {
      const a = weighted[Math.floor(rand() * weighted.length)];
      if (!a || seen.has(a.id)) continue;
      seen.add(a.id);
      completions.push({
        id: `${spec.id}-${back}-${i}`,
        activityId: a.id,
        title: a.title,
        domain: a.domain,
        minutes: a.minutes,
        xp: xpFor(a.minutes, a.effort),
        date,
        at: keyToDate(date).getTime() + (i + 1) * 3600000,
      });
    }
  }
  p.completions = completions;
  const plan = buildPlan(library, ctxFor(p, today));
  p.plan[today] = plan;
  const first = library.find((a) => a.id === plan[0]);
  if (first) {
    p.completions.push({
      id: `${spec.id}-today`,
      activityId: first.id,
      title: first.title,
      domain: first.domain,
      minutes: first.minutes,
      xp: xpFor(first.minutes, first.effort),
      date: today,
      at: keyToDate(today).getTime() + 9 * 3600000,
    });
  }
  p.goals = spec.goals.map((g, i) => ({
    ...g,
    id: `${spec.id}-g${i}`,
    status: "active",
    reviewDate: addDays(today, 9 + i * 5),
  }));
  return p;
}

export const sampleOrder = ["scholar", "athlete", "creator"];

export function makeSamples(today = dayKey(new Date())): Record<string, Profile> {
  const specs: SampleSpec[] = [
    {
      id: "scholar",
      seed: 11,
      away: [15, 20],
      favourites: ["ac-recall"],
      prefs: {
        name: "Maya",
        ageBand: "16to17",
        archetype: "scholar",
        domains: ["academics", "focus", "sleep", "wellbeing"],
        primary: "academics",
        secondary: ["focus", "sleep"],
        levels: { academics: "building", focus: "new", sleep: "new", wellbeing: "new" },
        dailyMinutes: 60,
        sessionMinutes: 25,
        sessionsPerWeek: 6,
        effort: 2,
        pace: 3,
        motivations: ["mastery", "structure"],
        obstacles: ["distractions"],
        density: "expressive",
      },
      goals: [
        {
          title: "Feel prepared for my chemistry mock",
          domain: "academics",
          outcome: "All six past papers done, with corrections marked",
          nextAction: "Timed section of Paper 2",
          perWeek: 4,
        },
        {
          title: "Keep my phone out of study time",
          domain: "focus",
          outcome: "Five study sessions a week with the phone in another room",
          nextAction: "One phone-free hour tonight",
          perWeek: 5,
        },
      ],
    },
    {
      id: "athlete",
      seed: 29,
      away: [9, 10],
      favourites: ["fi-strength", "sl-rest"],
      prefs: {
        name: "Jonas",
        ageBand: "18to24",
        archetype: "athlete",
        domains: ["fitness", "sleep", "nutrition", "hobbies"],
        primary: "fitness",
        secondary: ["sleep", "nutrition"],
        levels: { fitness: "experienced", sleep: "building", nutrition: "new", hobbies: "new" },
        dailyMinutes: 75,
        sessionMinutes: 45,
        sessionsPerWeek: 5,
        effort: 3,
        pace: 4,
        motivations: ["progress", "competition"],
        obstacles: ["energy"],
        density: "data",
      },
      goals: [
        {
          title: "Run 10 km comfortably",
          domain: "fitness",
          outcome: "Finish 10 km at a pace where I can still talk",
          nextAction: "Easy-hard intervals on Thursday",
          perWeek: 3,
        },
        {
          title: "One real rest day a week",
          domain: "sleep",
          outcome: "A full day off training every week for a month",
          nextAction: "Choose this week's rest day",
          perWeek: 1,
        },
      ],
    },
    {
      id: "creator",
      seed: 47,
      away: [21, 23],
      favourites: ["cr-sketch"],
      prefs: {
        name: "Inés",
        ageBand: "25plus",
        archetype: "creator",
        domains: ["creativity", "career", "growth", "social"],
        primary: "creativity",
        secondary: ["career"],
        levels: { creativity: "building", career: "building", growth: "new", social: "new" },
        dailyMinutes: 45,
        sessionMinutes: 30,
        sessionsPerWeek: 4,
        effort: 2,
        pace: 3,
        motivations: ["creativity", "exploration"],
        obstacles: ["time"],
        density: "expressive",
      },
      goals: [
        {
          title: "Finish a ten-piece illustration portfolio",
          domain: "creativity",
          outcome: "Ten finished pieces written up with a sample each",
          nextAction: "Move piece four forward for an hour",
          perWeek: 3,
        },
        {
          title: "Show my work to one person a week",
          domain: "social",
          outcome: "Feedback from four people this month",
          nextAction: "Send piece three to Tomás",
          perWeek: 1,
        },
      ],
    },
  ];
  return Object.fromEntries(specs.map((s) => [s.id, build(s, today)]));
}
