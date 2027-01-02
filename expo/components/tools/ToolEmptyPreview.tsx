import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { T } from "@/components/T";
import { useThemeColors } from "@/lib/theme";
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
        borderRadius: 16,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: c.border,
        backgroundColor: c.secondary,
        paddingHorizontal: 16,
        paddingVertical: 14,
        alignItems: "center",
        gap: 8,
      }}
    >
      <T size={10} weight="700" tone="muted" style={{ letterSpacing: 1.4 }}>
        PREVIEW
      </T>

      {toolId === "run" ? (
        <Svg width={180} height={54} viewBox="0 0 180 54">
          <Path
            d="M 14 40 C 44 10, 74 46, 102 22 C 128 2, 148 38, 166 16"
            stroke={c.primary}
            strokeWidth={3}
            strokeDasharray="4 6"
            strokeLinecap="round"
            fill="none"
            opacity={0.7}
          />
          <Circle cx={14} cy={40} r={4.5} fill={c.card} stroke={c.primary} strokeWidth={2} />
          <Circle cx={166} cy={16} r={5} fill={c.primary} opacity={0.85} />
        </Svg>
      ) : toolId === "study" ? (
        <Svg width={64} height={64} viewBox="0 0 64 64">
          <Circle cx={32} cy={32} r={24} stroke={c.border} strokeWidth={4} fill="none" />
          <Circle
            cx={32}
            cy={32}
            r={24}
            stroke={c.primary}
            strokeWidth={4}
            strokeDasharray="150"
            strokeDashoffset="52"
            strokeLinecap="round"
            fill="none"
            opacity={0.75}
            transform="rotate(-90 32 32)"
          />
        </Svg>
      ) : toolId === "money" ? (
        <View style={{ width: "80%", gap: 6 }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: c.card, overflow: "hidden" }}>
            <View style={{ width: "42%", height: "100%", borderRadius: 4, backgroundColor: c.primary, opacity: 0.65 }} />
          </View>
        </View>
      ) : (
        <Svg width={140} height={36} viewBox="0 0 140 36">
          <Path
            d="M 12 22 C 42 8, 98 8, 128 22"
            stroke={c.primary}
            strokeWidth={2.5}
            strokeDasharray="4 5"
            strokeLinecap="round"
            fill="none"
            opacity={0.65}
          />
          <Circle cx={28} cy={18} r={4} fill={c.primary} opacity={0.6} />
          <Circle cx={70} cy={12} r={5} fill={c.primary} opacity={0.85} />
          <Circle cx={112} cy={18} r={4} fill={c.border} />
        </Svg>
      )}

      <View style={{ gap: 2, alignItems: "center" }}>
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
