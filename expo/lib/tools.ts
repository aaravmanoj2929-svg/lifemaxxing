import type { SFSymbol } from "expo-symbols";

import { formatDistanceLabel, type ActiveRunState, type Run } from "./run-math";
import { formatSleepDuration } from "./sleep";
import type { Profile } from "./types";

export type ToolId = "run" | "study" | "wind-down" | "money" | "reset" | "project";

export type ToolDef = {
  id: ToolId;
  name: string;
  purpose: string;
  route: string;
  symbol: SFSymbol;
  android: string;
  /** Only finished tools are rendered on Tools home (no stubs or fake records). */
  ready: boolean;
};

/** Exact catalog of LifeMaxxing tools. Flip `ready: true` as each phase ships. */
export const TOOLS: readonly ToolDef[] = [
  {
    id: "run",
    name: "Run tracker",
    purpose: "Track outdoor runs and walks with live GPS, distance and pace.",
    route: "/tools/run",
    symbol: "figure.run",
    android: "directions_run",
    ready: true,
  },
  {
    id: "study",
    name: "Study room",
    purpose: "Plan exams, track topic confidence and run a 25/5 focus timer.",
    route: "/tools/study",
    symbol: "book",
    android: "menu_book",
    ready: true,
  },
  {
    id: "wind-down",
    name: "Wind-down",
    purpose: "Run an evening checklist, wind-down timer and manual sleep log.",
    route: "/tools/wind-down",
    symbol: "moon.zzz",
    android: "bedtime",
    ready: true,
  },
  {
    id: "money",
    name: "Money planner",
    purpose: "Track spending, monthly totals and one savings goal in exact cents.",
    route: "/tools/money",
    symbol: "banknote",
    android: "payments",
    ready: true,
  },
  {
    id: "reset",
    name: "Reset",
    purpose: "Take a 1, 3 or 5 minute breathing break with a private reflection.",
    route: "/tools/reset",
    symbol: "wind",
    android: "air",
    ready: true,
  },
  {
    id: "project",
    name: "Project desk",
    purpose: "Focus on one goal with its outcome, next action, checklist and timer.",
    route: "/tools/project",
    symbol: "checklist",
    android: "checklist",
    ready: true,
  },
] as const;

const TOOL_BY_ID = new Map<ToolId, ToolDef>(TOOLS.map((t) => [t.id, t]));

/** Maps any built-in or custom domain ID to its corresponding tool per spec section 3. */
export function toolIdForArea(domainId: string): ToolId {
  switch (domainId) {
    case "fitness":
      return "run";
    case "academics":
    case "focus":
      return "study";
    case "sleep":
      return "wind-down";
    case "finance":
      return "money";
    case "wellbeing":
      return "reset";
    default:
      // All other built-in areas and custom areas open Project desk.
      return "project";
  }
}

export function toolForArea(domainId: string): ToolDef {
  return TOOL_BY_ID.get(toolIdForArea(domainId))!;
}

/**
 * Splits finished tools into "For you" (main focus first, then other selected areas)
 * and "All tools" (everything else). When no areas are chosen, all finished tools are
 * returned under `all` with `forYou` empty.
 */
export function splitToolsForProfile(
  profile: Pick<Profile, "prefs">,
  catalog: readonly ToolDef[] = TOOLS,
): { forYou: ToolDef[]; all: ToolDef[] } {
  const readyTools = catalog.filter((t) => t.ready);
  const readyById = new Map(readyTools.map((t) => [t.id, t]));

  const orderedAreas = [
    ...(profile.prefs.primary ? [profile.prefs.primary] : []),
    ...profile.prefs.secondary.filter((id) => id !== profile.prefs.primary),
    ...profile.prefs.domains.filter((id) => id !== profile.prefs.primary && !profile.prefs.secondary.includes(id)),
  ];

  if (orderedAreas.length === 0) {
    return { forYou: [], all: readyTools };
  }

  const seen = new Set<ToolId>();
  const forYou: ToolDef[] = [];
  for (const domainId of orderedAreas) {
    const id = toolIdForArea(domainId);
    if (seen.has(id)) continue;
    const def = readyById.get(id);
    if (def) {
      seen.add(id);
      forYou.push(def);
    }
  }

  const all = readyTools.filter((t) => !seen.has(t.id));
  return { forYou, all };
}

/** Formats metres cleanly for card subtitles (e.g. "2.4 km"). */
export function formatDistanceKm(metres: number): string {
  const km = Math.max(0, metres) / 1000;
  return `${km.toFixed(km >= 10 ? 1 : 2).replace(/\.?0+$/, (m) => (m === ".0" || m === ".00" ? "" : m))} km`;
}

function latestMatching<T extends { at: number }>(items: T[], matches: (item: T) => boolean = () => true): T | undefined {
  let latest: T | undefined;
  for (const item of items) if (matches(item) && (!latest || item.at > latest.at)) latest = item;
  return latest;
}

/** Returns the real latest-record line for a tool, or null when no real record exists yet. */
export function getLatestToolRecord(toolId: ToolId, profile: Profile, runs: Run[] = []): string | null {
  switch (toolId) {
    case "run": {
      const latest = runs[0];
      return latest ? `Last run: ${formatDistanceLabel(latest.metres)}` : null;
    }
    case "study": {
      const exams = profile.exams ?? [];
      if (exams.length > 0) {
        return `${exams.length} ${exams.length === 1 ? "exam" : "exams"} planned`;
      }
      const latest = latestMatching(profile.healthLogs ?? [], (x) => x.kind === "study");
      if (!latest?.minutes) return null;
      return `Last study log: ${latest.minutes} min`;
    }
    case "wind-down": {
      const latestEntry = (profile.sleepEntries ?? []).reduce<NonNullable<Profile["sleepEntries"]>[number] | undefined>(
        (latest, item) => !latest || item.date > latest.date || (item.date === latest.date && item.at > latest.at) ? item : latest,
        undefined,
      );
      if (latestEntry) return `Last sleep: ${formatSleepDuration(latestEntry.minutes)}`;
      const latest = latestMatching(profile.healthLogs ?? [], (x) => x.kind === "sleep");
      if (!latest?.minutes) return null;
      return `Last sleep: ${formatSleepDuration(latest.minutes)}`;
    }
    case "money": {
      const spending = profile.spendingEntries ?? [];
      if (spending.length > 0) {
        const latest = latestMatching(spending)!;
        const dollars = (latest.amountCents / 100).toFixed(2);
        return `Latest entry: $${dollars} (${latest.category})`;
      }
      if (profile.savingsGoal) {
        const saved = (profile.savingsGoal.savedCents / 100).toFixed(0);
        const target = (profile.savingsGoal.targetCents / 100).toFixed(0);
        return `Savings: $${saved} / $${target}`;
      }
      return null;
    }
    case "reset": {
      const latest = latestMatching(profile.completions, (c) => c.domain === "wellbeing");
      return latest ? `Last reset: ${latest.minutes} min` : null;
    }
    case "project": {
      const active = profile.goals.find((g) => g.status === "active");
      return active ? `Active goal: ${active.title}` : null;
    }
  }
}

export type ResumeEntry = {
  kind: "session" | "run" | "timer";
  title: string;
  detail: string;
  route: string;
};

/** Surfaces an unfinished run, tool timer, or activity session at the top of Tools home. */
export function getResumeEntry(
  profile: Profile,
  activityTitleById: Map<string, string>,
  activeRun: ActiveRunState | null = null,
): ResumeEntry | null {
  if (activeRun) {
    return {
      kind: "run",
      title: `Run in progress · ${formatDistanceLabel(activeRun.run.metres)}`,
      detail: activeRun.status === "paused" ? "Paused — ready to resume or finish" : "Recording GPS on this device",
      route: "/tools/run",
    };
  }
  if (profile.toolTimer) {
    const routeMap: Record<NonNullable<Profile["toolTimer"]>["kind"], string> = {
      study: "/tools/study",
      "wind-down": "/tools/wind-down",
      reset: "/tools/reset",
      project: "/tools/project",
    };
    return {
      kind: "timer",
      title: profile.toolTimer.label,
      detail: profile.toolTimer.running ? "Timer running" : "Timer paused",
      route: routeMap[profile.toolTimer.kind],
    };
  }
  if (profile.session) {
    const title = activityTitleById.get(profile.session.activityId) ?? "Activity in progress";
    return {
      kind: "session",
      title,
      detail: "Session in progress",
      route: `/activity/${profile.session.activityId}`,
    };
  }
  return null;
}
