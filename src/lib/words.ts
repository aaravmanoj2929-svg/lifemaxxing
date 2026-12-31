import type { Activity, Level } from "./types";

export const effortName = ["", "Gentle", "Moderate", "Demanding"];
export const levelName: Record<Level, string> = {
  new: "New to it",
  building: "Building consistency",
  experienced: "Experienced",
};
export const pathName: Record<Level, string> = {
  new: "Beginner",
  building: "Intermediate",
  experienced: "Advanced",
};

export const minutesText = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`;

export function greeting(hour: number): string {
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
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
export const dailyMessage = (dayKey: string) =>
  calm[Number(dayKey.slice(-2)) % calm.length] ?? calm[0]!;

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
