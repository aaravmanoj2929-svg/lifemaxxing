import { View } from "react-native";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { T } from "@/components/T";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import type { ToolId } from "@/lib/tools";

const COPY: Record<ToolId, { title: string; body: string }> = {
  run: {
    title: "Your first route will appear here",
    body: "Routes are measured live with GPS and stay strictly on this device.",
  },
  study: {
    title: "Your exam & topic map lives here",
    body: "Add an exam date to get automatic next-topic picks and a 25/5 focus timer.",
  },
  "wind-down": {
    title: "Start logging calm evenings",
    body: "Save bedtime and wake times to see your last 7 nights at a glance.",
  },
  money: {
    title: "Your spending picture starts with one entry",
    body: "Amounts are tracked in exact cents with zero bank connections required.",
  },
  reset: {
    title: "A quiet space for notes",
    body: "Save a short private reflection after a 1, 3 or 5 minute breathing break.",
  },
  project: {
    title: "One goal, one clear desk",
    body: "Add a goal to pair its outcome, next action, checklist and focus timer.",
  },
};

function PreviewArtwork({ toolId }: { toolId: ToolId }) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";

  if (toolId === "run") {
    const mapBg = dark ? "#24211E" : "#EFE8DA";
    const park = dark ? "#2B3328" : "#D9E2CE";
    const grid = dark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.72)";
    const casing = dark ? "#1C1917" : "#FFFFFF";
    return (
      <Svg width={216} height={74} viewBox="0 0 216 74">
        <Defs>
          <ClipPath id="emptyRunClip">
            <Rect x={0} y={0} width={216} height={74} rx={12} />
          </ClipPath>
        </Defs>
        <G clipPath="url(#emptyRunClip)">
          <Rect x={0} y={0} width={216} height={74} fill={mapBg} />
          <Path
            d="M 118 0 L 216 0 L 216 44 C 186 40, 162 50, 134 34 C 122 26, 120 12, 118 0 Z"
            fill={park}
            opacity={0.75}
          />
          <Path
            d="M 36 0 L 28 74 M 88 0 L 98 74 M 156 0 L 148 74 M 0 24 L 216 20 M 0 48 L 216 44"
            stroke={grid}
            strokeWidth={1.4}
          />
          <Path
            d="M 142 14 C 160 5, 184 10, 200 22 C 188 32, 158 28, 142 14 Z"
            stroke={c.mutedForeground}
            strokeWidth={0.7}
            fill="none"
            opacity={0.28}
          />
          {/* Route casing + dashed preview */}
          <Path
            d="M 22 54 C 50 18, 82 58, 114 30 C 142 6, 168 44, 194 20"
            stroke={casing}
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
            opacity={0.8}
          />
          <Path
            d="M 22 54 C 50 18, 82 58, 114 30 C 142 6, 168 44, 194 20"
            stroke={c.primary}
            strokeWidth={2.8}
            strokeDasharray="4 5"
            strokeLinecap="round"
            fill="none"
            opacity={0.85}
          />
          <Circle cx={22} cy={54} r={7} fill={c.primary} opacity={0.18} />
          <Circle cx={22} cy={54} r={4} fill={c.card} stroke={c.primary} strokeWidth={2} />
          <Circle cx={194} cy={20} r={8} fill={c.primary} opacity={0.2} />
          <Circle cx={194} cy={20} r={4.5} fill={c.primary} stroke={casing} strokeWidth={1.8} />
        </G>
        <Rect x={0.5} y={0.5} width={215} height={73} rx={11.5} stroke={c.border} strokeWidth={1} fill="none" />
      </Svg>
    );
  }

  if (toolId === "study") {
    const ticks = Array.from({ length: 12 }, (_, i) => {
      const a = (i * 30 - 90) * (Math.PI / 180);
      const major = i % 3 === 0;
      return {
        x1: 38 + Math.cos(a) * (major ? 22 : 24),
        y1: 38 + Math.sin(a) * (major ? 22 : 24),
        x2: 38 + Math.cos(a) * 26.5,
        y2: 38 + Math.sin(a) * 26.5,
        major,
      };
    });
    const endA = (-90 + 0.66 * 360) * (Math.PI / 180);
    const bx = 38 + Math.cos(endA) * 31;
    const by = 38 + Math.sin(endA) * 31;
    const circ = 2 * Math.PI * 31;
    return (
      <Svg width={76} height={76} viewBox="0 0 76 76">
        <Circle cx={38} cy={39.5} r={32} fill="#000" opacity={dark ? 0.25 : 0.07} />
        <Circle cx={38} cy={38} r={31} fill={c.card} stroke={c.border} strokeWidth={5} />
        <Circle cx={38} cy={38} r={27} fill="none" stroke={c.border} strokeWidth={0.75} opacity={0.7} />
        {ticks.map((t, i) => (
          <Line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.major ? c.foreground : c.mutedForeground}
            strokeWidth={t.major ? 1.5 : 0.9}
            strokeLinecap="round"
            opacity={t.major ? 0.65 : 0.4}
          />
        ))}
        <Line x1={38} y1={38} x2={38} y2={24} stroke={c.foreground} strokeWidth={1.8} strokeLinecap="round" opacity={0.7} />
        <Line x1={38} y1={38} x2={29} y2={42} stroke={c.mutedForeground} strokeWidth={1.3} strokeLinecap="round" opacity={0.7} />
        <Circle cx={38} cy={38} r={2.2} fill={c.primary} />
        <Circle
          cx={38}
          cy={38}
          r={31}
          stroke={c.primary}
          strokeWidth={4.5}
          strokeDasharray={`${circ}`}
          strokeDashoffset={`${circ * 0.34}`}
          strokeLinecap="round"
          fill="none"
          opacity={0.85}
          transform="rotate(-90 38 38)"
        />
        <Circle cx={bx} cy={by} r={5.5} fill={c.primary} opacity={0.2} />
        <Circle cx={bx} cy={by} r={3} fill={c.card} stroke={c.primary} strokeWidth={1.8} />
      </Svg>
    );
  }

  if (toolId === "money") {
    const bars = [
      { x: 26, h: 32, op: 0.38 },
      { x: 64, h: 46, op: 0.62 },
      { x: 102, h: 24, op: 0.32 },
      { x: 140, h: 38, op: 0.85 },
    ];
    return (
      <Svg width={196} height={66} viewBox="0 0 196 66">
        {/* Baseline & faint guides */}
        {[14, 34, 54].map((y) => (
          <Line
            key={y}
            x1={14}
            y1={y}
            x2={182}
            y2={y}
            stroke={c.border}
            strokeWidth={1}
            strokeDasharray={y === 54 ? undefined : "3 4"}
            opacity={y === 54 ? 0.95 : 0.7}
          />
        ))}
        {bars.map((b, i) => (
          <G key={i}>
            <Rect x={b.x} y={54 - b.h} width={22} height={b.h} rx={6} fill={c.primary} opacity={b.op} />
            <Rect x={b.x + 3} y={54 - b.h + 3} width={16} height={3} rx={1.5} fill="#FFFFFF" opacity={0.24} />
          </G>
        ))}
      </Svg>
    );
  }

  if (toolId === "wind-down") {
    return (
      <Svg width={180} height={68} viewBox="0 0 180 68">
        <Defs>
          <LinearGradient id="emptyNight" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={dark ? "#2E2839" : "#3E344B"} />
            <Stop offset="100%" stopColor={dark ? "#1E1A26" : "#282132"} />
          </LinearGradient>
        </Defs>
        {/* Horizon hill */}
        <Rect x={6} y={6} width={168} height={56} rx={14} fill="url(#emptyNight)" />
        <Path
          d="M 6 48 Q 52 34, 96 44 T 174 42 L 174 62 L 6 62 Z"
          fill="#000000"
          opacity={0.22}
        />
        {/* Crescent moon & soft glow */}
        <Circle cx={54} cy={28} r={18} fill="#F7E3BE" opacity={0.1} />
        <Path
          d="M 59 17 A 11.5 11.5 0 1 0 64.5 34.5 A 9 9 0 1 1 59 17 Z"
          fill="#F7E3BE"
        />
        {/* Soft stars */}
        <Circle cx={94} cy={20} r={1.6} fill="#F7E3BE" opacity={0.9} />
        <Circle cx={118} cy={28} r={1.2} fill="#F7E3BE" opacity={0.65} />
        <Circle cx={142} cy={18} r={1.4} fill="#F7E3BE" opacity={0.8} />
        <Circle cx={152} cy={32} r={1} fill="#F7E3BE" opacity={0.55} />
      </Svg>
    );
  }

  if (toolId === "reset") {
    return (
      <Svg width={150} height={68} viewBox="0 0 150 68">
        <Circle cx={75} cy={34} r={30} fill={c.primary} opacity={0.08} />
        <Circle cx={75} cy={34} r={22} fill={c.primary} opacity={0.13} stroke={c.primary} strokeWidth={0.8} strokeOpacity={0.25} />
        <Circle cx={75} cy={34} r={14} fill={c.primary} opacity={0.22} />
        <Path
          d="M 24 34 C 42 18, 58 50, 75 34 C 92 18, 108 50, 126 34"
          stroke={c.primary}
          strokeWidth={2.4}
          strokeLinecap="round"
          fill="none"
          opacity={0.78}
        />
        <Circle cx={75} cy={34} r={5} fill={c.primary} stroke={c.card} strokeWidth={1.8} />
      </Svg>
    );
  }

  // project: layered goal desk cards
  return (
    <Svg width={186} height={68} viewBox="0 0 186 68">
      <Rect x={26} y={6} width={134} height={44} rx={10} fill={c.card} stroke={c.border} strokeWidth={1} opacity={0.55} />
      <Rect x={20} y={13} width={146} height={46} rx={10} fill={c.card} stroke={c.border} strokeWidth={1} opacity={0.82} />
      <Rect x={14} y={20} width={158} height={44} rx={11} fill={c.card} stroke={c.border} strokeWidth={1.2} />
      <Circle cx={32} cy={35} r={6} fill={c.primary} opacity={0.88} />
      <Path d="M 29.5 35 L 31.3 36.8 L 34.8 33.2" stroke={c.card} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x={45} y={31.5} width={76} height={7} rx={3.5} fill={c.foreground} opacity={0.2} />
      <Circle cx={32} cy={51} r={5.5} fill="none" stroke={c.border} strokeWidth={1.5} />
      <Rect x={45} y={48} width={96} height={6} rx={3} fill={c.mutedForeground} opacity={0.18} />
    </Svg>
  );
}

/**
 * Calm, honest empty-state preview illustration shown when a tool has no saved entries yet.
 * Never creates or persists fake user records.
 */
export function ToolEmptyPreview({ toolId }: { toolId: ToolId }) {
  const c = useThemeColors();
  const copy = COPY[toolId];

  return (
    <View
      style={{
        borderRadius: 18,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: c.border,
        backgroundColor: c.secondary,
        paddingHorizontal: 16,
        paddingVertical: 16,
        alignItems: "center",
        gap: 10,
      }}
    >
      <T size={10} weight="700" tone="muted" style={{ letterSpacing: 1.4 }}>
        PREVIEW
      </T>

      <PreviewArtwork toolId={toolId} />

      <View style={{ gap: 3, alignItems: "center" }}>
        <T size={14} weight="600" style={{ textAlign: "center" }}>
          {copy.title}
        </T>
        <T size={12.5} tone="muted" style={{ textAlign: "center" }}>
          {copy.body}
        </T>
      </View>
    </View>
  );
}

