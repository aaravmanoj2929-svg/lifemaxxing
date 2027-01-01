import { daysBetween } from "./engine";
import type { ChapterKeepsake, ChapterLength, ChapterState, Completion, Goal } from "./types";

export const DEFAULT_CHAPTER_LENGTH: ChapterLength = 10;
export const CHAPTER_LENGTHS: readonly ChapterLength[] = [5, 10, 20];

/** Plain-language countdown for an optional goal deadline (YYYY-MM-DD). */
export function goalDeadlineText(deadline: string | undefined, today: string): string | null {
  if (!deadline || !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return null;
  const days = daysBetween(today, deadline);
  if (days > 1) return `${days} days left`;
  if (days === 1) return "1 day left";
  if (days === 0) return "Due today";
  const overdue = Math.abs(days);
  return overdue === 1 ? "1 day past" : `${overdue} days past`;
}

export function normalizeChapterLength(value?: number): ChapterLength {
  if (value === 5 || value === 10 || value === 20) return value;
  return DEFAULT_CHAPTER_LENGTH;
}

/**
 * Returns chronologically ordered unique completions linked to `goalId`.
 * Never counts the same completion id or tool `source` twice.
 */
export function dedupeLinkedCompletions(completions: Completion[], goalId: string): Completion[] {
  const seenIds = new Set<string>();
  const seenSources = new Set<string>();
  const filtered: Completion[] = [];

  for (const c of completions) {
    if (c.goalId !== goalId) continue;
    if (seenIds.has(c.id)) continue;
    const sourceKey = c.source ? `${c.source.kind}:${c.source.id}` : null;
    if (sourceKey && seenSources.has(sourceKey)) continue;
    seenIds.add(c.id);
    if (sourceKey) seenSources.add(sourceKey);
    filtered.push(c);
  }

  return filtered.sort((a, b) => a.at - b.at || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

/**
 * Computes a goal's current chapter and step strictly from deduplicated linked completions.
 * Undoing a completion immediately steps back and removes any keepsake that is no longer earned.
 */
export function getGoalChapterState(goal: Goal, completions: Completion[]): ChapterState {
  const chapterLength = normalizeChapterLength(goal.chapterLength);
  const linked = dedupeLinkedCompletions(completions, goal.id);
  const totalLinked = linked.length;
  const completedChapters = Math.floor(totalLinked / chapterLength);
  const chapterNumber = completedChapters + 1;
  const stepInChapter = totalLinked % chapterLength;
  const start = completedChapters * chapterLength;
  const chapterSteps = linked.slice(start, start + chapterLength);

  return {
    goalId: goal.id,
    chapterNumber,
    stepInChapter,
    chapterLength,
    totalLinked,
    completedChapters,
    chapterSteps,
  };
}

/** Human-readable chapter label shown on Today and in Goals. */
export function formatChapterLabel(state: Pick<ChapterState, "chapterNumber" | "stepInChapter" | "chapterLength">): string {
  return `Chapter ${state.chapterNumber} · step ${state.stepInChapter} of ${state.chapterLength}`;
}

/**
 * Builds keepsake cards for every finished chapter across all goals.
 * Because keepsakes are derived from deduplicated linked completions, undo and
 * chapter length changes stay exact without orphan cards or lost progress.
 */
export function getChapterKeepsakes(goals: Goal[], completions: Completion[]): ChapterKeepsake[] {
  const keepsakes: ChapterKeepsake[] = [];
  for (const goal of goals) {
    const chapterLength = normalizeChapterLength(goal.chapterLength);
    const linked = dedupeLinkedCompletions(completions, goal.id);
    const count = Math.floor(linked.length / chapterLength);
    for (let ch = 1; ch <= count; ch++) {
      const slice = linked.slice((ch - 1) * chapterLength, ch * chapterLength);
      const last = slice[slice.length - 1];
      if (!last) continue;
      keepsakes.push({
        id: `${goal.id}:ch:${ch}:${chapterLength}`,
        goalId: goal.id,
        goalTitle: goal.title,
        domain: goal.domain,
        chapterNumber: ch,
        steps: chapterLength,
        completedOn: last.date,
        stepTitles: slice.map((s) => s.title),
      });
    }
  }
  return keepsakes.sort((a, b) => b.completedOn.localeCompare(a.completedOn) || b.chapterNumber - a.chapterNumber);
}

/** Resolves which active goal should receive a completion for `domain`. */
export function resolveGoalIdForDomain(goals: Goal[], domain: string, explicitGoalId?: string): string | undefined {
  if (explicitGoalId) {
    return goals.some((g) => g.id === explicitGoalId) ? explicitGoalId : undefined;
  }
  return goals.find((g) => g.status === "active" && g.domain === domain)?.id;
}
