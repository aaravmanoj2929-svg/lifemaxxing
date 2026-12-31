import type { RitualSession } from "./types";

const SHORT_BREAK_SECONDS = 5 * 60;

export function ritualRemainingSeconds(session: RitualSession, now = Date.now()): number {
  if (session.phase === "done") return 0;
  if (session.paused || session.phaseEndsAt === null) return Math.max(0, session.remainingSeconds);
  return Math.max(0, Math.ceil((session.phaseEndsAt - now) / 1000));
}

export function ritualElapsedSeconds(session: RitualSession, now = Date.now()): number {
  if (session.phase !== "focus" || session.paused || session.phaseEndsAt === null) {
    return Math.max(0, session.focusElapsedSeconds);
  }
  const remaining = ritualRemainingSeconds(session, now);
  return Math.max(0, session.focusElapsedSeconds + session.phaseDurationSeconds - remaining);
}

/** Advances every phase whose deadline passed while the app was open or away. */
export function advanceRitualSession(session: RitualSession, now = Date.now()): RitualSession | null {
  if (session.paused || session.phase === "done" || session.phaseEndsAt === null) return null;
  let next = session;
  let changed = false;

  while (next.phaseEndsAt !== null && next.phaseEndsAt <= now && next.phase !== "done") {
    const endedAt = next.phaseEndsAt;
    if (next.phase === "settle") {
      next = {
        ...next,
        phase: "focus",
        phaseStartedAt: endedAt,
        phaseDurationSeconds: next.focusTargetSeconds,
        phaseEndsAt: endedAt + next.focusTargetSeconds * 1000,
        remainingSeconds: next.focusTargetSeconds,
      };
    } else if (next.phase === "focus") {
      next = {
        ...next,
        phase: "break",
        phaseStartedAt: endedAt,
        phaseDurationSeconds: SHORT_BREAK_SECONDS,
        phaseEndsAt: endedAt + SHORT_BREAK_SECONDS * 1000,
        remainingSeconds: SHORT_BREAK_SECONDS,
        focusElapsedSeconds: next.focusTargetSeconds,
      };
    } else {
      next = {
        ...next,
        phase: "done",
        phaseStartedAt: endedAt,
        phaseDurationSeconds: 0,
        phaseEndsAt: null,
        remainingSeconds: 0,
        shortBreakCompleted: true,
      };
    }
    changed = true;
  }

  return changed ? next : null;
}
