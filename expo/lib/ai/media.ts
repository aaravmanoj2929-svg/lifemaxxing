import type { ImageSourcePropType } from "react-native";

import type { AIFeatureId } from "./types";

/**
 * Bundled warm editorial photography for the AI Tools Studio (offline-ready, zero external URLs).
 */
export const AI_IMAGES = {
  heroCamera: require("../../assets/images/ai-hero-camera.jpg") as ImageSourcePropType,
  whiteboardTasks: require("../../assets/images/ai-whiteboard-tasks.jpg") as ImageSourcePropType,
  roomTidy: require("../../assets/images/ai-room-tidy.jpg") as ImageSourcePropType,
  goalBlueprint: require("../../assets/images/ai-goal-blueprint.jpg") as ImageSourcePropType,
  studyTable: require("../../assets/images/ai-study-table.jpg") as ImageSourcePropType,
  calmReset: require("../../assets/images/ai-calm-reset.jpg") as ImageSourcePropType,
};

export const AI_FEATURE_IMAGE: Record<AIFeatureId, ImageSourcePropType> = {
  "snap-to-tasks": AI_IMAGES.whiteboardTasks,
  "room-reset": AI_IMAGES.roomTidy,
  "photo-to-plan": AI_IMAGES.studyTable,
  "goal-to-chapter": AI_IMAGES.goalBlueprint,
  unstick: AI_IMAGES.calmReset,
  "brain-dump": AI_IMAGES.heroCamera,
  "teach-back": AI_IMAGES.studyTable,
  "practice-room": AI_IMAGES.calmReset,
};

export type AIStudioFilter = "all" | "camera" | "planning" | "study" | "reset";

export type AIStudioCardDef = {
  id: AIFeatureId;
  title: string;
  subtitle: string;
  route: string;
  kind: "camera" | "text";
  category: Exclude<AIStudioFilter, "all">;
  kindLabel: string;
  timeHint: string;
  /** Subtle overlay tint so reused photos look distinct inside the gallery. */
  tint?: string;
  image: ImageSourcePropType;
  symbol: string;
  android: string;
};

/** Ordered gallery of all 8 AI tools inside the Tools tab AI Studio. */
export const AI_STUDIO_CARDS: AIStudioCardDef[] = [
  {
    id: "snap-to-tasks",
    title: "Snap to tasks",
    subtitle: "Whiteboard, desk, or handwritten list to editable checklist",
    route: "/ai/snap-to-tasks",
    kind: "camera",
    category: "camera",
    kindLabel: "Camera",
    timeHint: "Editable list",
    image: AI_IMAGES.whiteboardTasks,
    symbol: "camera.viewfinder",
    android: "document_scanner",
  },
  {
    id: "room-reset",
    title: "Room tidy",
    subtitle: "Messy room or desk photo to calm 2-minute starter steps",
    route: "/ai/room-reset",
    kind: "camera",
    category: "camera",
    kindLabel: "Camera",
    timeHint: "2-min timer",
    image: AI_IMAGES.roomTidy,
    symbol: "sparkles",
    android: "cleaning_services",
  },
  {
    id: "photo-to-plan",
    title: "Photo to plan",
    subtitle: "Timetable or syllabus photo straight to Study room dates",
    route: "/ai/photo-to-plan",
    kind: "camera",
    category: "study",
    kindLabel: "Camera",
    timeHint: "Study dates",
    tint: "rgba(92, 48, 22, 0.14)",
    image: AI_IMAGES.studyTable,
    symbol: "calendar.badge.plus",
    android: "event_note",
  },
  {
    id: "goal-to-chapter",
    title: "Goal to chapter",
    subtitle: "Turn a big goal into small, editable chapter steps",
    route: "/ai/goal-to-chapter",
    kind: "text",
    category: "planning",
    kindLabel: "Planner",
    timeHint: "3–10 steps",
    image: AI_IMAGES.goalBlueprint,
    symbol: "flag",
    android: "flag",
  },
  {
    id: "brain-dump",
    title: "Brain dump",
    subtitle: "Sort loose thoughts into Now, Later, and Let go",
    route: "/ai/brain-dump",
    kind: "text",
    category: "planning",
    kindLabel: "Sort",
    timeHint: "Quick triage",
    tint: "rgba(42, 30, 22, 0.18)",
    image: AI_IMAGES.heroCamera,
    symbol: "tray.full",
    android: "inbox",
  },
  {
    id: "unstick",
    title: "Unstick today",
    subtitle: "Pick one tiny next step when energy or time feels tight",
    route: "/ai/unstick",
    kind: "text",
    category: "reset",
    kindLabel: "Reset",
    timeHint: "5-min step",
    image: AI_IMAGES.calmReset,
    symbol: "arrow.uturn.left.circle",
    android: "replay",
  },
  {
    id: "teach-back",
    title: "Teach it back",
    subtitle: "Explain a topic simply to uncover recall questions",
    route: "/ai/teach-back",
    kind: "text",
    category: "study",
    kindLabel: "Study",
    timeHint: "Up to 3 Qs",
    tint: "rgba(34, 48, 42, 0.18)",
    image: AI_IMAGES.studyTable,
    symbol: "lightbulb",
    android: "lightbulb",
  },
  {
    id: "practice-room",
    title: "Practice room",
    subtitle: "Rehearse a speech or interview in up to 5 short turns",
    route: "/ai/practice-room",
    kind: "text",
    category: "study",
    kindLabel: "Coach",
    timeHint: "5 turns max",
    tint: "rgba(62, 34, 24, 0.22)",
    image: AI_IMAGES.calmReset,
    symbol: "bubble.left.and.bubble.right",
    android: "forum",
  },
];

export const AI_STUDIO_FILTERS: { id: AIStudioFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "camera", label: "Camera" },
  { id: "planning", label: "Planning" },
  { id: "study", label: "Study" },
  { id: "reset", label: "Reset" },
];

export type HeroVisionMode = {
  id: "snap-to-tasks" | "room-reset" | "photo-to-plan";
  label: string;
  headline: string;
  caption: string;
  route: string;
  image: ImageSourcePropType;
};

export const HERO_VISION_MODES: HeroVisionMode[] = [
  {
    id: "snap-to-tasks",
    label: "List / Board",
    headline: "Turn what’s in front of you into tasks",
    caption: "Snap a whiteboard, sticky notes, or written list to review an editable checklist.",
    route: "/ai/snap-to-tasks",
    image: AI_IMAGES.heroCamera,
  },
  {
    id: "room-reset",
    label: "Room tidy",
    headline: "Make a messy space easy to start",
    caption: "Point your camera at a cluttered desk or room for calm 2-minute starter steps.",
    route: "/ai/room-reset",
    image: AI_IMAGES.roomTidy,
  },
  {
    id: "photo-to-plan",
    label: "Timetable",
    headline: "Scan dates right into Study room",
    caption: "Capture an exam sheet or syllabus and confirm every date before saving.",
    route: "/ai/photo-to-plan",
    image: AI_IMAGES.studyTable,
  },
];
