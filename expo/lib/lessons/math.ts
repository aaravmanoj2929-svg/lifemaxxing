import type { CurrencySymbol, EverydayRecallItem } from "./types";

export function formatCurrency(amount: number, currency: CurrencySymbol): string {
  const rounded = Math.round(amount);
  return `${currency}${rounded.toLocaleString()}`;
}

export type SavingsTimelineResult = {
  price: number;
  weeklySaving: number;
  weeks: number;
  totalSavedAtFinish: number;
  leftover: number;
  approxMonths: number;
  milestones: { label: string; week: number; ratio: number }[];
};

/** Pure arithmetic: whole weeks needed with 0% interest and no fees. */
export function computeSavingsTimeline(price: number, weeklySaving: number): SavingsTimelineResult {
  const safePrice = Math.max(1, Math.round(price));
  const safeWeekly = Math.max(1, Math.round(weeklySaving));
  const weeks = Math.ceil(safePrice / safeWeekly);
  const totalSavedAtFinish = weeks * safeWeekly;
  const leftover = Math.max(0, totalSavedAtFinish - safePrice);
  const approxMonths = Math.round((weeks / 4.33) * 10) / 10;

  const milestones: { label: string; week: number; ratio: number }[] = [
    { label: "Start", week: 0, ratio: 0 },
  ];
  if (weeks >= 2) {
    const midWeek = Math.ceil(weeks / 2);
    milestones.push({ label: "Half", week: midWeek, ratio: midWeek / weeks });
  }
  milestones.push({ label: `Wk ${weeks}`, week: weeks, ratio: 1 });

  return {
    price: safePrice,
    weeklySaving: safeWeekly,
    weeks,
    totalSavedAtFinish,
    leftover,
    approxMonths,
    milestones,
  };
}

export function compareSavingsOptions(
  a: { price: number; weeklySaving: number },
  b: { price: number; weeklySaving: number },
) {
  const optionA = computeSavingsTimeline(a.price, a.weeklySaving);
  const optionB = computeSavingsTimeline(b.price, b.weeklySaving);
  const weeksSaved = optionA.weeks - optionB.weeks;
  return {
    optionA,
    optionB,
    weeksSaved,
    fasterLabel:
      weeksSaved > 0
        ? `Option B finishes ${weeksSaved} ${weeksSaved === 1 ? "week" : "weeks"} sooner.`
        : weeksSaved < 0
          ? `Option A finishes ${Math.abs(weeksSaved)} ${Math.abs(weeksSaved) === 1 ? "week" : "weeks"} sooner.`
          : "Both options finish in the same week.",
  };
}

/** Simple illustrative retention shapes (not exact universal percentages) for visual comparison. */
export function retentionCurvePoints(mode: "reread" | "self-test", dayIndex: number): number {
  // dayIndex in [0..7] -> relative recall strength in [0.18..0.95]
  const d = Math.max(0, Math.min(7, dayIndex));
  if (mode === "reread") {
    return Number((0.92 * Math.exp(-0.28 * d) + 0.06).toFixed(3));
  }
  return Number((0.88 * Math.exp(-0.08 * d) + 0.09).toFixed(3));
}

export function scoreRecallSelection(items: EverydayRecallItem[], selectedIds: string[]) {
  const selected = new Set(selectedIds);
  const targets = items.filter((i) => i.isTarget);
  const hits = targets.filter((i) => selected.has(i.id));
  const missed = targets.filter((i) => !selected.has(i.id));
  const extraPicks = items.filter((i) => !i.isTarget && selected.has(i.id));
  return {
    totalTargets: targets.length,
    hits,
    missed,
    extraPicks,
  };
}

export type Point2D = { x: number; y: number };

export type SquatPose = {
  depth: number;
  phaseLabel: string;
  activeCue: string;
  head: Point2D;
  neck: Point2D;
  shoulder: Point2D;
  hip: Point2D;
  knee: Point2D;
  ankle: Point2D;
  toe: Point2D;
  heel: Point2D;
  elbow: Point2D;
  hand: Point2D;
  backKnee: Point2D;
  backAnkle: Point2D;
  backToe: Point2D;
  floorY: number;
  kneeOverToesOk: boolean;
  backNeutral: boolean;
  torsoAngleDeg: number;
  kneeAngleDeg: number;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smoothly eases hip/knee bend for anatomically convincing side-view squat proportions. */
export function computeSquatPose(rawDepth: number): SquatPose {
  const depth = Math.max(0, Math.min(100, rawDepth));
  const t = depth / 100;
  // Slightly nonlinear knee bend so hips initiate movement naturally
  const hipT = Math.pow(t, 0.94);
  const kneeT = Math.sin(t * Math.PI * 0.52);
  const floorY = 196;

  // Grounded front foot facing right (heel firmly planted on floor)
  const heel: Point2D = { x: 122, y: floorY - 2 };
  const ankle: Point2D = { x: 132, y: floorY - 11 };
  const toe: Point2D = { x: 162, y: floorY - 2 };

  // Rear leg subtly offset for 3D side-view depth
  const backAnkle: Point2D = { x: 141, y: floorY - 11 };
  const backToe: Point2D = { x: 169, y: floorY - 2 };

  // Knee travels gently forward over mid-foot/toes (never past toes)
  const knee: Point2D = {
    x: lerp(134, 156, kneeT),
    y: lerp(138, 145, t),
  };
  const backKnee: Point2D = {
    x: knee.x + 8,
    y: knee.y - 3,
  };

  // Hips glide backward and smoothly lower to parallel depth
  const hip: Point2D = {
    x: lerp(128, 92, hipT),
    y: lerp(100, 147, hipT),
  };

  // Neutral torso leans forward naturally so center of gravity stays over mid-foot
  const shoulder: Point2D = {
    x: lerp(129, 129, t) + Math.sin(t * Math.PI) * 5,
    y: lerp(52, 92, hipT),
  };
  const torsoDx = shoulder.x - hip.x;
  const torsoDy = hip.y - shoulder.y;
  const torsoLen = Math.hypot(torsoDx, torsoDy) || 1;
  const ux = torsoDx / torsoLen;
  const uy = -torsoDy / torsoLen;

  const neck: Point2D = {
    x: shoulder.x + ux * 8,
    y: shoulder.y + uy * 8,
  };
  const head: Point2D = {
    x: neck.x + ux * 11 + 1.5,
    y: neck.y + uy * 11,
  };

  // Arms swing smoothly forward as natural counterbalance
  const elbow: Point2D = {
    x: lerp(131, 159, t),
    y: lerp(80, 96, t),
  };
  const hand: Point2D = {
    x: lerp(134, 188, t),
    y: lerp(106, 91, t),
  };

  const torsoAngleDeg = Math.round((Math.atan2(torsoDx, torsoDy) * 180) / Math.PI);
  const thighAngle = Math.atan2(hip.y - knee.y, hip.x - knee.x);
  const shinAngle = Math.atan2(ankle.y - knee.y, ankle.x - knee.x);
  let kneeDeg = Math.abs(((thighAngle - shinAngle) * 180) / Math.PI);
  if (kneeDeg > 180) kneeDeg = 360 - kneeDeg;
  const kneeAngleDeg = Math.round(kneeDeg);

  let phaseLabel = "Standing tall";
  let activeCue = "Feet shoulder-width apart, toes slightly out, heels resting flat.";
  if (depth >= 20 && depth < 68) {
    phaseLabel = "Lowering with control";
    activeCue = "Send hips back first, keep chest lifted, and let knees follow your toes.";
  } else if (depth >= 68) {
    phaseLabel = "Comfortable bottom depth";
    activeCue = "Stop before your lower back rounds or heels lift, then press evenly back up.";
  }

  return {
    depth,
    phaseLabel,
    activeCue,
    head,
    neck,
    shoulder,
    hip,
    knee,
    ankle,
    toe,
    heel,
    elbow,
    hand,
    backKnee,
    backAnkle,
    backToe,
    floorY,
    kneeOverToesOk: knee.x <= toe.x + 8,
    backNeutral: true,
    torsoAngleDeg,
    kneeAngleDeg,
  };
}
