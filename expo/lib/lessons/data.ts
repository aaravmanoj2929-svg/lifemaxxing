import type { LessonDefinition, LessonId } from "./types";

export const LESSONS: LessonDefinition[] = [
  {
    id: "money-purchase",
    domainId: "finance",
    activityId: "mo-goal",
    title: "Plan a purchase",
    shortTitle: "Plan a purchase",
    estimatedMinutes: "2–3 min",
    introLine: "Turn a price tag into a calm weekly saving date.",
    seeSteps: [
      {
        id: "target",
        label: "1. Start with the real price",
        caption: "Write down what the item actually costs, not a rough guess.",
        focus: "start",
      },
      {
        id: "weekly",
        label: "2. Pick a steady weekly amount",
        caption: "Choose an amount you can set aside most weeks without squeezing essentials.",
        focus: "parts",
      },
      {
        id: "weeks",
        label: "3. Divide price by weekly saving",
        caption: "Round up to whole weeks so you always reach the full amount before buying.",
        focus: "mechanism",
      },
      {
        id: "compare",
        label: "4. Compare a second option",
        caption: "A slightly lower price or a little more each week can bring the date closer.",
        focus: "result",
      },
    ],
    defaults: {
      currency: "$",
      price: 120,
      weeklySaving: 15,
      comparePrice: 120,
      compareWeeklySaving: 25,
    },
    checkQuestions: [
      {
        id: "money-q1",
        prompt: "A pair of headphones costs 90 and you save 20 each week. How many whole weeks does it take?",
        options: [
          {
            id: "a",
            label: "4 weeks",
            correct: false,
            explanation: "After 4 weeks you have 80 — still 10 short of 90.",
          },
          {
            id: "b",
            label: "5 weeks",
            correct: true,
            explanation: "90 ÷ 20 = 4.5, so rounding up gives 5 whole weeks (with 10 left over).",
          },
          {
            id: "c",
            label: "6 weeks",
            correct: false,
            explanation: "At 20 a week, 6 weeks saves 120 — one week past when you already have enough.",
          },
        ],
      },
      {
        id: "money-q2",
        prompt: "What happens if you increase your weekly saving by a small amount?",
        options: [
          {
            id: "a",
            label: "The finish date comes sooner",
            correct: true,
            explanation: "Each week covers a larger slice of the price, so you need fewer weeks overall.",
          },
          {
            id: "b",
            label: "The total price goes down",
            correct: false,
            explanation: "Saving faster changes the timeline, not what the seller charges.",
          },
          {
            id: "c",
            label: "It takes longer to finish",
            correct: false,
            explanation: "Setting aside more each week shrinks the wait rather than stretching it.",
          },
        ],
      },
      {
        id: "money-q3",
        prompt: "Why keep this plan simple and check real prices?",
        options: [
          {
            id: "a",
            label: "Simple math ignores real-world extras",
            correct: false,
            explanation: "This timeline assumes 0% interest and no fees, so adding taxes or delivery keeps your plan honest.",
          },
          {
            id: "b",
            label: "Prices, fees, or income weeks can shift",
            correct: true,
            explanation: "Checking two sellers and factoring in taxes or skipped weeks keeps your target realistic.",
          },
        ],
      },
    ],
    useTitle: "Ready to plan one real purchase?",
    useSummary: "Simple math assumes 0% interest and no extra fees. Adjust your plan anytime if a price or weekly amount changes.",
    tryButtonLabel: "Try it for real",
  },
  {
    id: "learning-memory",
    domainId: "academics",
    activityId: "ac-recall",
    title: "How memory sticks",
    shortTitle: "Memory & recall",
    estimatedMinutes: "3 min",
    introLine: "Why pulling ideas out of memory beats reading them again.",
    seeSteps: [
      {
        id: "familiar",
        label: "1. Rereading feels smooth",
        caption: "Seeing the same words again feels familiar right now, which can trick you into feeling ready.",
        focus: "start",
      },
      {
        id: "fade",
        label: "2. Familiarity fades fast",
        caption: "Without checking from memory, details slip away much sooner after you close the page.",
        focus: "parts",
      },
      {
        id: "pull",
        label: "3. Self-testing feels harder",
        caption: "Closing your notes and trying to recall takes effort — that effort is what strengthens memory.",
        focus: "mechanism",
      },
      {
        id: "space",
        label: "4. Space short checks over days",
        caption: "Testing yourself briefly across a few days helps knowledge hold steadier when you need it.",
        focus: "result",
      },
    ],
    recallItems: [
      { id: "keys", label: "House keys", isTarget: true },
      { id: "lemon", label: "Lemon", isTarget: true },
      { id: "umbrella", label: "Umbrella", isTarget: true },
      { id: "notebook", label: "Blue notebook", isTarget: true },
      { id: "kettle", label: "Kettle", isTarget: true },
      { id: "spoon", label: "Wooden spoon", isTarget: false },
      { id: "scarf", label: "Green scarf", isTarget: false },
      { id: "mug", label: "Tea mug", isTarget: false },
      { id: "candle", label: "Candle", isTarget: false },
    ],
    checkQuestions: [
      {
        id: "learn-q1",
        prompt: "Why does rereading notes often feel easier than self-testing?",
        options: [
          {
            id: "a",
            label: "Because the words already look familiar",
            correct: true,
            explanation: "Recognising text on a page feels smooth, even when you could not explain it from memory.",
          },
          {
            id: "b",
            label: "Because rereading builds stronger memory",
            correct: false,
            explanation: "Research shows passive rereading usually lags behind active recall for later retention.",
          },
          {
            id: "c",
            label: "Because self-testing only works for exams",
            correct: false,
            explanation: "Recalling works for everyday facts, languages, music, and practical skills too.",
          },
        ],
      },
      {
        id: "learn-q2",
        prompt: "If you draw a blank while testing yourself, what does that mean?",
        options: [
          {
            id: "a",
            label: "The method is not working for you",
            correct: false,
            explanation: "Struggling briefly is normal — it simply shows what to look up next.",
          },
          {
            id: "b",
            label: "You found a useful gap to revisit",
            correct: true,
            explanation: "Spotting exactly what you missed lets you focus your next few minutes where it matters.",
          },
        ],
      },
      {
        id: "learn-q3",
        prompt: "Which habit usually holds up best a week later?",
        options: [
          {
            id: "a",
            label: "Three short self-checks on different days",
            correct: true,
            explanation: "Combining retrieval practice with spacing across days beats one long rereading session.",
          },
          {
            id: "b",
            label: "Highlighting every sentence once",
            correct: false,
            explanation: "Highlighting keeps you looking at the page instead of pulling ideas from memory.",
          },
        ],
      },
    ],
    useTitle: "Try blank-page recall on a real topic",
    useSummary: "Pick one thing you learned recently, close your notes, write what you remember, and circle just two gaps to check.",
    tryButtonLabel: "Try it for real",
  },
  {
    id: "movement-squat",
    domainId: "fitness",
    activityId: "fi-strength",
    title: "Bodyweight squat",
    shortTitle: "Bodyweight squat",
    estimatedMinutes: "2–3 min",
    introLine: "Explore steady alignment from standing to your comfortable depth.",
    seeSteps: [
      {
        id: "stance",
        label: "1. Ground your feet",
        caption: "Stand roughly shoulder-width apart with toes turned slightly outward and weight across your whole foot.",
        focus: "start",
      },
      {
        id: "hinge",
        label: "2. Send hips back first",
        caption: "Think of sitting back toward a chair while keeping your chest lifted and spine neutral.",
        focus: "parts",
      },
      {
        id: "knees",
        label: "3. Keep knees tracking smoothly",
        caption: "Let your knees bend in line with your toes rather than collapsing inward, with heels resting on the floor.",
        focus: "mechanism",
      },
      {
        id: "rise",
        label: "4. Stop at your comfortable depth",
        caption: "Lower only as far as your back stays flat and heels stay planted, then press steadily back up.",
        focus: "result",
      },
    ],
    presets: [
      { label: "Stand", depth: 0 },
      { label: "Half", depth: 50 },
      { label: "Bottom", depth: 100 },
    ],
    checkQuestions: [
      {
        id: "squat-q1",
        prompt: "Which cue helps you stay steady as you lower into a squat?",
        options: [
          {
            id: "a",
            label: "Lift onto your toes immediately",
            correct: false,
            explanation: "Keeping your heels planted gives you a steady base and reduces forward tip.",
          },
          {
            id: "b",
            label: "Send your hips back with heels planted",
            correct: true,
            explanation: "Hinging back while keeping your whole foot grounded balances the weight across hips and legs.",
          },
          {
            id: "c",
            label: "Round your lower back to go lower",
            correct: false,
            explanation: "If your lower back rounds, that is your cue to stop a little higher where posture stays neutral.",
          },
        ],
      },
      {
        id: "squat-q2",
        prompt: "How deep do you need to squat for it to count?",
        options: [
          {
            id: "a",
            label: "As deep as feels smooth with a flat back",
            correct: true,
            explanation: "Comfortable depth varies by body and mobility — a shallower or chair-supported squat still works.",
          },
          {
            id: "b",
            label: "All the way to the floor every time",
            correct: false,
            explanation: "Forcing depth past your mobility can lift your heels or round your back.",
          },
        ],
      },
      {
        id: "squat-q3",
        prompt: "What should you do if you feel sharp pain in a knee or your lower back?",
        options: [
          {
            id: "a",
            label: "Push faster through the set",
            correct: false,
            explanation: "Rushing through joint pain can make irritation worse.",
          },
          {
            id: "b",
            label: "Stop, rest, and reduce depth or seek advice",
            correct: true,
            explanation: "Mild muscle effort is normal; sharp joint pain is a signal to pause and adjust.",
          },
        ],
      },
    ],
    useTitle: "Take it into a calm circuit",
    useSummary: "Move slowly, breathe steadily, and stop a couple of reps before form breaks down. Chair support is always a good option.",
    safetyNote: "Educational movement cues only, not medical or physiotherapy advice. Stop right away if you feel sharp joint pain.",
    tryButtonLabel: "Try it for real",
  },
];

const byId = new Map<LessonId, LessonDefinition>(LESSONS.map((l) => [l.id, l]));
const byDomain = new Map<string, LessonDefinition>(LESSONS.map((l) => [l.domainId, l]));
const byActivity = new Map<string, LessonDefinition>(LESSONS.map((l) => [l.activityId, l]));

export function getLessonById(id: string | undefined): LessonDefinition | undefined {
  if (!id) return undefined;
  return byId.get(id as LessonId);
}

export function getLessonForDomain(domainId: string | undefined): LessonDefinition | undefined {
  if (!domainId) return undefined;
  return byDomain.get(domainId);
}

export function getLessonForActivity(activityId: string | undefined): LessonDefinition | undefined {
  if (!activityId) return undefined;
  return byActivity.get(activityId);
}
