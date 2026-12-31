import type { Domain } from "./types";

const d = (
  id: string,
  name: string,
  short: string,
  symbol: Domain["symbol"],
  android: string,
  blurb: string,
  includes: string[],
  goals: string[],
  note?: Domain["note"],
): Domain => ({ id, name, short, symbol, android, blurb, includes, goals, note });

export const domains: Domain[] = [
  d(
    "academics",
    "Academics & learning",
    "Learning",
    "graduationcap",
    "school",
    "Study in ways that stick, and learn how you learn.",
    [
      "Exam preparation",
      "Reading",
      "Memory",
      "Note-taking",
      "Languages",
      "Writing",
      "Mathematics",
      "Research",
    ],
    [
      "Feel prepared for my next exam",
      "Read one book a month",
      "Hold a basic conversation in a new language",
    ],
    {
      text: "Testing yourself and spreading practice over days tends to beat rereading and one long session.",
      source: "learning",
    },
  ),
  d(
    "fitness",
    "Physical health & fitness",
    "Movement",
    "figure.run",
    "directions_run",
    "Move in ways you enjoy, at a level that suits your body.",
    ["Strength", "Cardio", "Mobility", "Coordination", "Sport", "Posture", "Outdoor movement"],
    [
      "Move most days in a way I enjoy",
      "Build strength for everyday life",
      "Walk or run 5 km comfortably",
    ],
    {
      text: "Any movement counts, and variety with rest days helps you keep going. No gym or body type assumed.",
      source: "who",
    },
  ),
  d(
    "nutrition",
    "Nutrition & everyday health",
    "Food",
    "fork.knife",
    "restaurant",
    "Cook, eat regularly and understand food. No diets, no numbers.",
    ["Balanced meals", "Cooking", "Hydration", "Food knowledge", "Regular routines"],
    [
      "Cook three dinners a week",
      "Drink water regularly through the day",
      "Learn five reliable recipes",
    ],
    {
      text: "This area is educational and body-neutral. It never prescribes restriction.",
      source: "who",
    },
  ),
  d(
    "sleep",
    "Sleep & recovery",
    "Rest",
    "moon.zzz",
    "bedtime",
    "Wind down, rest well and treat recovery as real progress.",
    ["Sleep routines", "Wind-down habits", "Rest days", "Managing workload"],
    [
      "Keep a steady bedtime on weeknights",
      "Take one real rest day a week",
      "Wind down without a screen",
    ],
    {
      text: "Rest is an activity in its own right here, and it earns progress like any other.",
      source: "nih",
    },
  ),
  d(
    "wellbeing",
    "Mental wellbeing",
    "Wellbeing",
    "heart",
    "favorite",
    "Notice how you feel, steady yourself and know when to reach out.",
    ["Stress management", "Emotional awareness", "Reflection", "Mindfulness", "Self-compassion"],
    [
      "Have a go-to way to steady myself",
      "Reflect for five minutes most days",
      "Talk to someone I trust each week",
    ],
    {
      text: "These activities support everyday wellbeing. They do not diagnose or treat anything; for a serious concern, talk to a qualified professional or a trusted adult.",
      source: "nih",
    },
  ),
  d(
    "focus",
    "Focus & productivity",
    "Focus",
    "timer",
    "timer",
    "Protect attention, plan realistically and start before you feel ready.",
    [
      "Deep work",
      "Time management",
      "Prioritising",
      "Procrastination",
      "Organisation",
      "Digital distractions",
    ],
    [
      "Do one focused block every weekday",
      "Plan my week every Sunday",
      "Keep my phone out of study time",
    ],
  ),
  d(
    "social",
    "Social skills & relationships",
    "People",
    "person.2",
    "group",
    "Listen well, speak up kindly and look after your people.",
    ["Communication", "Listening", "Empathy", "Confidence", "Friendship", "Teamwork", "Boundaries"],
    [
      "Reach out to one friend a week",
      "Feel calmer starting conversations",
      "Practise saying no kindly",
    ],
    {
      text: "Feeling connected to other people is one of the needs that keeps motivation going.",
      source: "sdt",
    },
  ),
  d(
    "creativity",
    "Creativity & expression",
    "Making",
    "paintpalette",
    "palette",
    "Make things regularly, for the making as much as the result.",
    ["Art", "Design", "Music", "Photography", "Writing", "Storytelling", "Experiments"],
    [
      "Finish one small piece a week",
      "Practise my instrument four times a week",
      "Build a portfolio of ten pieces",
    ],
  ),
  d(
    "career",
    "Career, business & leadership",
    "Career",
    "briefcase",
    "work",
    "Explore paths, build professional skills and lead small things well.",
    [
      "Career exploration",
      "Public speaking",
      "Project management",
      "Entrepreneurship",
      "Leadership",
      "Portfolio",
    ],
    ["Give a talk without notes", "Ship one portfolio project", "Have three career conversations"],
  ),
  d(
    "finance",
    "Financial literacy & independence",
    "Money",
    "banknote",
    "payments",
    "Understand money, plan purchases and build steady habits.",
    ["Budgeting basics", "Saving", "Planning purchases", "Consumer awareness"],
    [
      "Know where my money goes each month",
      "Save toward one planned purchase",
      "Compare before I buy",
    ],
    {
      text: "General education only. This is not personalised investment or debt advice.",
      source: "cfpb",
    },
  ),
  d(
    "lifeskills",
    "Life skills & independence",
    "Life skills",
    "hammer",
    "build",
    "Handle everyday responsibilities with less fuss.",
    ["Cooking", "Organisation", "Decision-making", "Problem-solving", "Practical skills"],
    [
      "Run my own weekly reset",
      "Fix three small things myself",
      "Make decisions without spiralling",
    ],
  ),
  d(
    "digital",
    "Digital skills & technology",
    "Digital",
    "keyboard",
    "keyboard",
    "Code, create and use technology on your own terms.",
    ["Coding", "AI literacy", "Online safety", "Research skills", "Digital creation"],
    ["Build one small program", "Secure my important accounts", "Check sources before I share"],
  ),
  d(
    "community",
    "Environment & community",
    "Community",
    "leaf",
    "eco",
    "Help where you live and make responsible everyday choices.",
    ["Volunteering", "Sustainability", "Local involvement", "Helping others"],
    ["Volunteer once a month", "Cut one source of waste at home", "Know my neighbourhood better"],
  ),
  d(
    "hobbies",
    "Hobbies, adventure & personal interests",
    "Hobbies",
    "map",
    "map",
    "Do things purely because you like them.",
    ["Sport", "Games", "Music", "Reading", "Travel preparation", "Exploration"],
    ["Try one new thing a month", "Plan a small trip", "Give my hobby two hours a week"],
  ),
  d(
    "growth",
    "Personal growth & self-direction",
    "Growth",
    "sparkles",
    "auto_awesome",
    "Know your values, set your own direction and try new things.",
    ["Values", "Confidence", "Self-knowledge", "Goal setting", "Reflection", "Consistency"],
    [
      "Write down what matters to me",
      "Review my goals every month",
      "Do one thing that scares me a little",
    ],
    {
      text: "Goals you choose yourself, at a level you can manage, are the ones that last.",
      source: "sdt",
    },
  ),
];

const byId = new Map(domains.map((x) => [x.id, x]));

export const domainImageIds = new Set([
  "academics",
  "career",
  "community",
  "creativity",
  "digital",
  "finance",
  "fitness",
  "focus",
  "growth",
  "hobbies",
  "lifeskills",
  "nutrition",
  "sleep",
  "social",
  "wellbeing",
]);

export function domainImageUrl(id: string): string | null {
  return domainImageIds.has(id) ? `/domains/${id}.jpg` : null;
}

export function getDomain(id: string, custom: { id: string; name: string }[] = []): Domain {
  const known = byId.get(id);
  if (known) return known;
  const mine = custom.find((c) => c.id === id);
  const name = mine?.name ?? "My area";
  return {
    id,
    name,
    short: name,
    symbol: "star",
    android: "star",
    blurb: "An area you defined yourself.",
    includes: [],
    goals: [],
    custom: true,
  };
}

/** Domains where coming back after a gap is the method itself. */
export const spacedDomains = new Set(["academics", "digital", "creativity", "career"]);

export const sources: Record<string, { title: string; by: string; url: string }> = {
  oecd: {
    title: "How's Life? 2024",
    by: "OECD",
    url: "https://www.oecd.org/en/publications/2024/11/how-s-life-2024_bdcf2f9f/full-report/component-5.html",
  },
  who: {
    title: "Physical activity",
    by: "World Health Organization",
    url: "https://www.who.int/en/news-room/fact-sheets/detail/physical-activity",
  },
  nih: {
    title: "Emotional Wellness Toolkit",
    by: "National Institutes of Health",
    url: "https://www.nih.gov/health-information/your-healthiest-self-wellness-toolkits/emotional-wellness-toolkit",
  },
  habit: {
    title: "Digital habit formation: a systematic review",
    by: "PubMed",
    url: "https://pubmed.ncbi.nlm.nih.gov/38787601/",
  },
  learning: {
    title: "The science of effective learning with spacing and retrieval practice",
    by: "Carpenter, Pan & Butler, Nature Reviews Psychology",
    url: "https://www.nature.com/articles/s44159-022-00089-1",
  },
  sdt: {
    title: "Self-determination theory",
    by: "American Psychological Association",
    url: "https://www.apa.org/research-practice/conduct-research/self-determination-theory",
  },
  cfpb: {
    title: "Financial well-being",
    by: "Consumer Financial Protection Bureau",
    url: "https://www.consumerfinance.gov/consumer-tools/educator-tools/financial-well-being-resources/",
  },
  wcag: {
    title: "Web Content Accessibility Guidelines 2.2",
    by: "W3C",
    url: "https://www.w3.org/TR/wcag/",
  },
};
