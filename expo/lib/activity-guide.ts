import { guideGroups } from "./activity-guide-index";
import type {
  ActivityGuide,
  AreaGuide,
  ExerciseCard,
  GuideInput,
  PersonalizedGuide,
} from "./activity-guide-types";
import type { Activity, Domain, Level } from "./types";

// Static require paths let Metro include each group while deferring evaluation
// until a guide from that group is requested.
function loadGuideGroup(group: number): Record<string, ActivityGuide> {
  if (group === 0) return (require("./activity-guide-one") as typeof import("./activity-guide-one")).guidesOne;
  if (group === 1) return (require("./activity-guide-two") as typeof import("./activity-guide-two")).guidesTwo;
  return (require("./activity-guide-three") as typeof import("./activity-guide-three")).guidesThree;
}

export const ALL_ACTIVITY_GUIDES: Record<string, ActivityGuide> = Object.create(null);
for (const [id, group] of Object.entries(guideGroups)) {
  Object.defineProperty(ALL_ACTIVITY_GUIDES, id, {
    enumerable: true,
    get: () => loadGuideGroup(group)[id],
  });
}

/** One plain sentence explaining what each area helps with, plus a real concrete example. */
export const AREA_GUIDES: Record<string, AreaGuide> = {
  academics: {
    helpsWith: "Helps you study in ways that stick, using recall and spaced practice instead of rereading.",
    example: "Blank-page recall: close your notes and write what you remember before checking gaps.",
  },
  fitness: {
    helpsWith: "Helps you build everyday strength, mobility, and stamina at a pace that suits your body.",
    example: "Bodyweight strength circuit: squats, wall or floor push-ups, and a short plank.",
  },
  nutrition: {
    helpsWith: "Helps you cook simply, eat regularly, and understand food without strict diets or numbers.",
    example: "Build a balanced plate using one veg/fruit, one protein, and one starchy food.",
  },
  sleep: {
    helpsWith: "Helps you wind down consistently, anchor sleep timing, and treat recovery as real progress.",
    example: "Thirty-minute wind-down: dim lights, charge phone out of reach, and read calmly.",
  },
  wellbeing: {
    helpsWith: "Helps you steady yourself, name what you feel, and build supportive everyday check-ins.",
    example: "Name what you feel in three specific words and pick one small step for the next hour.",
  },
  focus: {
    helpsWith: "Helps you protect attention, narrow priorities, and start tasks you have been putting off.",
    example: "One focused block: pick one task, move your phone away, and work for 25 minutes.",
  },
  social: {
    helpsWith: "Helps you keep friendships warm, listen more closely, and set kind, clear boundaries.",
    example: "Practise a kind no: draft a polite one-sentence refusal without over-explaining.",
  },
  creativity: {
    helpsWith: "Helps you keep making things regularly without waiting for perfect inspiration.",
    example: "Ten-minute sketch: draw one nearby object twice, first fast and then slower.",
  },
  career: {
    helpsWith: "Helps you explore realistic paths, share clear work, and build practical leadership skills.",
    example: "Explore one role: compare two descriptions to spot three skills they share.",
  },
  finance: {
    helpsWith: "Helps you see where your money goes, compare options, and plan purchases calmly.",
    example: "Plan one purchase: compare two prices, pick a weekly amount, and note a target date.",
  },
  lifeskills: {
    helpsWith: "Helps you stay on top of everyday chores, admin, and decisions with less fuss.",
    example: "Decide with two columns: list what matters most, score options, and pick a first step.",
  },
  digital: {
    helpsWith: "Helps you build practical tech skills, protect accounts, and check online claims.",
    example: "Check a claim before sharing by finding its first publisher and one independent source.",
  },
  community: {
    helpsWith: "Helps you care for where you live and offer small, useful help to people around you.",
    example: "One-bin audit: check your top three waste items and swap one easily.",
  },
  hobbies: {
    helpsWith: "Helps you protect time for curiosity, play, and activities you do purely for enjoyment.",
    example: "Explore a new route for 15 minutes and notice one thing worth sharing.",
  },
  growth: {
    helpsWith: "Helps you clarify what matters to you and turn broad wishes into small next steps.",
    example: "Turn a wish into a next step by pairing an outcome with one tiny action and a day.",
  },
};

export function getAreaGuide(domain: Domain, domainActivities: Activity[] = []): AreaGuide {
  const known = AREA_GUIDES[domain.id];
  if (known) return known;
  const sample = domainActivities[0];
  return {
    helpsWith: domain.blurb || "A custom area focused on the habits you choose.",
    example: sample
      ? `${sample.title}: ${firstPlainSentence(sample.steps[0] ?? sample.benefit)}`
      : "Add one small activity you want to return to regularly.",
  };
}

function firstPlainSentence(text: string): string {
  const clean = text.trim();
  if (!clean) return "";
  const match = clean.match(/^[^.!?]+[.!?]?/);
  return (match ? match[0] : clean).trim();
}

function fallbackInteractionFor(activity: Activity): ActivityGuide["interaction"] {
  if (activity.interaction?.mode === "quiz") return "recall";
  if (activity.interaction?.mode === "breath") return "breath";
  if (activity.interaction?.mode === "focus") return "focus";
  if (activity.interaction?.mode === "reflection") return "reflection";
  if (activity.interaction?.mode === "checklist") return "checklist";
  // Never default fitness to breathing.
  if (activity.domain === "fitness") return "movement";
  if (activity.domain === "academics") return "recall";
  if (activity.domain === "sleep") return "wind-down";
  if (activity.domain === "focus") return "focus";
  if (activity.reflect) return "reflection";
  return "checklist";
}

function fallbackExercises(activity: Activity): ExerciseCard[] {
  return [
    {
      id: `${activity.id}-1`,
      name: "Gentle warm-up",
      figure: "armcircle",
      cue: "Move joints gently before starting your main effort.",
      durationSeconds: 60,
      safety: "Stop if anything feels sharp or pinched.",
    },
    {
      id: `${activity.id}-2`,
      name: activity.title,
      figure: "walk",
      cue: activity.steps[0] ?? "Move at a steady, controlled pace.",
      durationSeconds: Math.max(60, (activity.minutes - 2) * 60),
      safety: "Keep effort comfortable and stop for dizziness or sharp pain.",
    },
    {
      id: `${activity.id}-3`,
      name: "Easy cool-down",
      figure: "stretch",
      cue: "Slow down gradually and stretch lightly without bouncing.",
      durationSeconds: 60,
      safety: "Ease into stretches gently.",
    },
  ];
}

/** Returns a complete guide for any built-in or user-created custom activity. */
export function getActivityGuide(activity: Activity): ActivityGuide {
  const known = ALL_ACTIVITY_GUIDES[activity.id];
  if (known) return known;

  const interaction = fallbackInteractionFor(activity);
  const firstStep = activity.steps[0] ?? activity.title;
  return {
    whatYouDo: firstPlainSentence(firstStep),
    whyItHelps: firstPlainSentence(activity.benefit || "Consistent small practice builds comfort and familiarity over time."),
    example: `Set aside ${activity.minutes} minutes for "${activity.title}". Start with: ${firstPlainSentence(firstStep)}${activity.done ? ` Finish when: ${firstPlainSentence(activity.done)}` : ""}`,
    stepHelp: activity.steps.map(() => ({
      stuckTip: "Shrink this step until it takes under 2 minutes to begin.",
      easier: "Do half the time or half the amount today and still count it.",
    })),
    stuckTip: "Start with just the first two minutes — you can stop or adjust after starting.",
    easierVersion: `Spend ${Math.max(2, Math.round(activity.minutes / 2))} minutes on just the core step.`,
    interaction,
    exercises: interaction === "movement" ? fallbackExercises(activity) : undefined,
    safetyNote:
      interaction === "movement"
        ? "Move in a pain-free range and stop if you feel sharp pain, dizziness, or pinching."
        : undefined,
    focusMinutes: interaction === "focus" ? Math.max(2, activity.interaction?.workMinutes ?? activity.minutes) : undefined,
    reflectionPrompt: activity.reflect ?? activity.interaction?.prompt ?? "What did you notice while doing this?",
    checklistItems: activity.interaction?.steps?.length ? activity.interaction.steps : activity.steps,
    recallPrompts:
      interaction === "recall"
        ? [
            { id: "r1", question: "Write what you remember before checking your notes.", hint: "Rough fragments count." },
            { id: "r2", question: "Check your notes: what one gap should you revisit next?", hint: "Keep it to one gap." },
          ]
        : undefined,
  };
}

/** Scales base reps gently to the user's experience level in that area. */
export function scaleRepsForLevel(baseReps: number, level: Level): number {
  if (level === "new") return Math.max(3, Math.round(baseReps * 0.75));
  if (level === "experienced") return Math.round(baseReps * 1.25);
  return baseReps;
}

/** Formats seconds as MM:SS for focus, movement, and breathing timers. */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60).toString().padStart(2, "0");
  const s = (safe % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

/** Formats a single exercise card's target (reps or timer) cleanly for the user's level. */
export function formatExerciseTarget(ex: ExerciseCard, level: Level): string {
  const roundPrefix = ex.rounds && ex.rounds > 1 ? `${ex.rounds}× ` : "";
  if (ex.durationSeconds != null) {
    const mins = Math.floor(ex.durationSeconds / 60);
    const secs = ex.durationSeconds % 60;
    const base =
      mins > 0 && secs === 0
        ? `${mins} min`
        : mins > 0
          ? `${mins}m ${secs}s`
          : `${secs}s`;
    return `${roundPrefix}${base}`;
  }
  if (ex.reps != null) {
    const scaled = scaleRepsForLevel(ex.reps, level);
    return `${roundPrefix}${scaled} ${ex.repLabel ?? "reps"}`;
  }
  return ex.rounds && ex.rounds > 1 ? `${ex.rounds} rounds` : "At your pace";
}

/** Combines a guide with the user's real prefs without ever guessing missing personal details. */
export function personalizeActivityGuide(input: GuideInput): PersonalizedGuide {
  const { activity, prefs, activeGoals } = input;
  const base = getActivityGuide(activity);
  const level: Level = prefs.levels[activity.domain] ?? "new";

  const budget = Math.min(
    prefs.dailyMinutes > 0 ? prefs.dailyMinutes : activity.minutes,
    prefs.sessionMinutes > 0 ? prefs.sessionMinutes : activity.minutes,
  );
  const shorterThanDefault = budget > 0 && activity.minutes > budget;
  const suggestedMinutes = shorterThanDefault ? Math.max(2, budget) : (base.focusMinutes ?? activity.minutes);

  const domainGoal = activeGoals.find((g) => g.domain === activity.domain) ?? null;
  const subjects = prefs.studyFocus ?? [];

  const scaledExercises = (base.exercises ?? []).map((ex) => ({
    ...ex,
    targetText: formatExerciseTarget(ex, level),
  }));

  return {
    ...base,
    level,
    suggestedMinutes,
    shorterThanDefault,
    subjects,
    matchingGoal: domainGoal,
    scaledExercises,
  };
}
