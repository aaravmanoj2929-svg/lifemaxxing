import {
  PRACTICE_MAX_TURNS,
  type BrainDumpResponse,
  type GoalToChapterResponse,
  type PhotoToPlanResponse,
  type PracticeRoomResponse,
  type PracticeScenario,
  type RoomResetResponse,
  type SnapToTasksResponse,
  type TeachBackResponse,
  type UnstickResponse,
} from "./types";

export const SAMPLE_GOAL_TO_CHAPTER: GoalToChapterResponse = {
  title: "Chemistry exam",
  steps: [
    { text: "List the topics", minutes: 10 },
    { text: "Highlight the 2 hardest chapters", minutes: 10 },
    { text: "Make 5 quick recall cards", minutes: 15 },
    { text: "Try 3 practice questions without notes", minutes: 15 },
    { text: "Check mistakes and retry one question", minutes: 10 },
  ],
};

export const SAMPLE_UNSTICK: UnstickResponse = {
  summary: "Today looks heavier than your energy right now. Start with one tiny step and switch today to a lighter plan.",
  suggestion: "lighter-day",
  smallerStep: {
    text: "Open your notes and write down the first heading",
    minutes: 5,
  },
  keepStarted: [],
};

export const SAMPLE_BRAIN_DUMP: BrainDumpResponse = {
  now: [
    { text: "Reply to Alex about study notes", minutes: 5 },
    { text: "Pick one maths problem to start", minutes: 10 },
  ],
  later: [
    "Tidy desk drawer this weekend",
    "Look up next month's train timetable",
  ],
  letGo: [
    "Worrying about finishing everything in one afternoon",
  ],
};

export const SAMPLE_TEACH_BACK: TeachBackResponse = {
  questions: [
    "What is the main rule or cause behind this idea?",
    "Can you give one simple example from everyday life?",
    "What would change if one key part were removed?",
  ],
  gaps: [
    "The link between the cause and the final result could be clearer.",
    "Adding one concrete example would make it easier to remember under pressure.",
  ],
  summary: "You have the core idea in your own words. A quick example and clearer cause-and-effect link would tighten it up.",
  suggestedConfidence: "shaky",
  disclaimer: "Feedback may be wrong. You decide whether to mark this topic Shaky.",
};

export function samplePracticeTurn(scenario: PracticeScenario, turn: number): PracticeRoomResponse {
  const safeTurn = Math.max(1, Math.min(PRACTICE_MAX_TURNS, turn));
  const done = safeTurn >= PRACTICE_MAX_TURNS;

  if (scenario === "interview") {
    const prompts: Record<number, string> = {
      1: "Thanks for coming in. Tell me about a recent project or task you finished and what you learned.",
      2: "What was the trickiest obstacle during that work, and what did you try first?",
      3: "If you had to explain your approach to someone new, which two steps would you highlight?",
      4: "How do you decide what to do first when several deadlines sit close together?",
      5: "Great work finishing all five turns. Here is a quick look at what landed well and what to sharpen next.",
    };
    return {
      turn: safeTurn,
      done,
      reply: prompts[safeTurn],
      ...(done
        ? {
            strength: "You gave concrete examples instead of staying vague.",
            improvement: "Lead with the result in your first sentence, then share the details.",
          }
        : {}),
    };
  }

  const speechPrompts: Record<number, string> = {
    1: "Good opening. Say your main point in one plain sentence so the audience knows why it matters.",
    2: "Nice clarity. Now try one short story or example to make that point stick.",
    3: "Pause and try trimming filler words. How would you say that same point in half the time?",
    4: "What is the one thing you want the audience to do or remember after you finish?",
    5: "Practice complete. Here is one thing that worked well and one thing to try next time.",
  };
  return {
    turn: safeTurn,
    done,
    reply: speechPrompts[safeTurn],
    ...(done
      ? {
          strength: "Your main message stayed focused and easy to follow.",
          improvement: "End with one clear takeaway line instead of trailing off.",
        }
      : {}),
  };
}

export const SAMPLE_PHOTO_TO_PLAN: PhotoToPlanResponse = {
  subject: "Chemistry",
  dates: [
    {
      title: "Atomic structure quiz",
      date: "2027-01-18",
      topics: ["Protons, neutrons and electrons", "Isotopes"],
    },
    {
      title: "Midterm exam",
      date: "2027-02-04",
      topics: ["Bonding", "Balancing equations", "Acids and bases"],
    },
  ],
};

export function sampleGoalToChapter(goalText: string): GoalToChapterResponse {
  const clean = goalText.trim();
  if (!clean) return SAMPLE_GOAL_TO_CHAPTER;
  return {
    ...SAMPLE_GOAL_TO_CHAPTER,
    title: clean.slice(0, 80),
  };
}

export function sampleUnstickFor(startedTasks: string[]): UnstickResponse {
  return {
    ...SAMPLE_UNSTICK,
    keepStarted: startedTasks.slice(0, 12),
  };
}

export const SAMPLE_SNAP_TO_TASKS: SnapToTasksResponse = {
  title: "Whiteboard & desk notes",
  tasks: [
    { text: "Finish outline for chapter 4 summary", minutes: 15, area: "Study" },
    { text: "Email group partner with revised slides", minutes: 5, area: "Communication" },
    { text: "Return overdue library book before 5 pm", minutes: 10, area: "Errands" },
    { text: "Order notebook refills", minutes: 5, area: "Desk" },
  ],
};

export const SAMPLE_ROOM_RESET: RoomResetResponse = {
  summary: "Start with one tiny clear patch on the desk so the rest feels noticeably lighter right away.",
  starterStep: {
    text: "Grab mugs, glasses, and loose wrappers and set them by the door",
    minutes: 2,
  },
  steps: [
    { text: "Stack loose papers into one neat pile on the corner", minutes: 2, impact: "visual-impact" },
    { text: "Put pens, earbuds, and chargers into one tray or drawer", minutes: 2, impact: "quick-win" },
    { text: "Gather laundry or draped clothes into the hamper", minutes: 3, impact: "visual-impact" },
    { text: "Place books upright on the shelf or back of the desk", minutes: 2, impact: "quick-win" },
    { text: "Wipe the clear surface with a damp cloth", minutes: 2, impact: "visual-impact" },
  ],
};
