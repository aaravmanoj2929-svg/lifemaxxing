import type { Activity, ArchetypeId, Level } from "./types";

export const layoutLabel: Record<ArchetypeId, string> = {
  scholar: "Study",
  athlete: "Fitness",
  creator: "Creative",
  builder: "Goals",
  explorer: "Explore",
  generalist: "Balanced",
  mix: "Custom",
};

export const layoutLine: Record<ArchetypeId, string> = {
  scholar: "Study plans and review come first.",
  athlete: "Training rhythm, variety, and rest come first.",
  creator: "Projects and practice sessions come first.",
  builder: "Goal steps and milestones come first.",
  explorer: "Trying new steps comes first.",
  generalist: "A balanced week across your areas.",
  mix: "Arrange Today however you like.",
};

export const effortName = ["", "Gentle", "Moderate", "Demanding"];
export const levelName: Record<Level, string> = { new: "New to it", building: "Building consistency", experienced: "Experienced" };
export const pathName: Record<Level, string> = { new: "Beginner", building: "Intermediate", experienced: "Advanced" };

export const minutesText = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

export function greeting(hour: number): string {
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** Clean trimmed first name for warm, non-repetitive greetings. */
export function firstName(name: string | undefined): string {
  const clean = (name ?? "").trim();
  if (!clean) return "";
  return clean.split(/\s+/)[0] ?? clean;
}

export function personalGreeting(hour: number, name: string | undefined): string {
  const who = firstName(name);
  const base = greeting(hour);
  return who ? `${base}, ${who}` : base;
}

export function possessiveLabel(name: string | undefined, noun: string, fallback: string): string {
  const who = firstName(name);
  if (!who) return fallback;
  return who.endsWith("s") || who.endsWith("S") ? `${who}’ ${noun}` : `${who}’s ${noun}`;
}

export function personalLine(name: string | undefined, text: string): string {
  const who = firstName(name);
  return who ? `${text}, ${who}` : text;
}

const calm = [
  "One small thing is enough to count today.",
  "You choose what better means. Start wherever feels right.",
  "Rest is part of the plan, not a break from it.",
  "A short session done beats a long one planned.",
  "Nothing here is owed. Pick what helps.",
  "Coming back after a gap is a skill too.",
  "Leave room today for something that is just for fun.",
];
/** A calm line for the day, the same all day. */
export const dailyMessage = (dayKey: string) => calm[Number(dayKey.slice(-2)) % calm.length];

export const levelsText = (a: Activity) => a.levels.map((l) => pathName[l]).join(", ");

export const motivations: { id: string; label: string }[] = [
  { id: "progress", label: "Visible progress" },
  { id: "mastery", label: "Mastery" },
  { id: "creativity", label: "Creativity" },
  { id: "competition", label: "Competing with myself" },
  { id: "structure", label: "Structure" },
  { id: "exploration", label: "Exploration" },
  { id: "accountability", label: "Accountability" },
  { id: "calm", label: "Calm routines" },
];
export const obstacles: { id: string; label: string }[] = [
  { id: "time", label: "Time" },
  { id: "energy", label: "Energy" },
  { id: "motivation", label: "Motivation" },
  { id: "uncertainty", label: "Not knowing where to start" },
  { id: "equipment", label: "Equipment or resources" },
  { id: "distractions", label: "Distractions" },
];
