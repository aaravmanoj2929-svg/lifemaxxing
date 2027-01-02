export type LessonId = "money-purchase" | "learning-memory" | "movement-squat";

export type CurrencySymbol = "$" | "£" | "€";

export const CURRENCY_OPTIONS: CurrencySymbol[] = ["$", "£", "€"];

export type SeeStep = {
  id: string;
  label: string;
  caption: string;
  /** Which diagram focus highlights at this step. */
  focus: "start" | "parts" | "mechanism" | "result";
};

export type CheckOption = {
  id: string;
  label: string;
  correct: boolean;
  explanation: string;
};

export type CheckQuestion = {
  id: string;
  prompt: string;
  options: CheckOption[];
};

export type EverydayRecallItem = {
  id: string;
  label: string;
  isTarget: boolean;
};

export type LessonBase = {
  id: LessonId;
  domainId: string;
  activityId: string;
  title: string;
  shortTitle: string;
  estimatedMinutes: string;
  introLine: string;
  seeSteps: SeeStep[];
  checkQuestions: CheckQuestion[];
  useTitle: string;
  useSummary: string;
  safetyNote?: string;
  tryButtonLabel: string;
};

export type MoneyLesson = LessonBase & {
  id: "money-purchase";
  defaults: {
    currency: CurrencySymbol;
    price: number;
    weeklySaving: number;
    comparePrice: number;
    compareWeeklySaving: number;
  };
};

export type LearningLesson = LessonBase & {
  id: "learning-memory";
  recallItems: EverydayRecallItem[];
};

export type MovementLesson = LessonBase & {
  id: "movement-squat";
  presets: { label: string; depth: number }[];
};

export type LessonDefinition = MoneyLesson | LearningLesson | MovementLesson;
