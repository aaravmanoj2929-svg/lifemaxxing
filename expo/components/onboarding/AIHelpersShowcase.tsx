import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { T } from "@/components/T";
import { type AIFeatureId } from "@/lib/ai/types";
import { useAccount } from "@/lib/auth";
import { tick } from "@/lib/haptics";
import { useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";

type HelperCard = {
  id: AIFeatureId;
  title: string;
  where: string;
  symbol: Parameters<typeof symbolProps>[0];
  inputLabel: string;
  inputSample: string;
  outputLabel: string;
  outputItems: string[];
};

const HELPERS: HelperCard[] = [
  {
    id: "goal-to-chapter",
    title: "Goal to chapter",
    where: "Goals & Today",
    symbol: "flag.fill",
    inputLabel: "You type",
    inputSample: "Feel ready for my biology exam in two weeks",
    outputLabel: "Draft you can edit",
    outputItems: ["Sort weakest chapters (10 min)", "Quiz 10 cell flashcards (12 min)", "Map 1 summary page (15 min)"],
  },
  {
    id: "unstick",
    title: "Unstick today",
    where: "Today",
    symbol: "sparkles",
    inputLabel: "What's in the way?",
    inputSample: "Tired after class, only have 10 minutes",
    outputLabel: "Lighter option",
    outputItems: ["Trim to one 5-minute starter", "Keep already-started work safe"],
  },
  {
    id: "brain-dump",
    title: "Brain dump",
    where: "Today",
    symbol: "list.bullet",
    inputLabel: "Messy list",
    inputSample: "Reply to Sam, essay outline, laundry, clean desk...",
    outputLabel: "Sorted into 3 calm piles",
    outputItems: ["Now: Essay outline (15 min)", "Later: Reply to Sam, laundry", "Let go: Reorganise folders"],
  },
  {
    id: "teach-back",
    title: "Teach it back",
    where: "Study room",
    symbol: "graduationcap.fill",
    inputLabel: "Your explanation",
    inputSample: "Photosynthesis uses light to turn CO2 into glucose...",
    outputLabel: "Quick check",
    outputItems: ["Up to 3 focused recall questions", "Spots missing links gently"],
  },
  {
    id: "practice-room",
    title: "Practice room",
    where: "Tools",
    symbol: "bubble.left.and.bubble.right.fill",
    inputLabel: "Choose a scene",
    inputSample: "Rehearse a class presentation or interview",
    outputLabel: "5-turn rehearsal",
    outputItems: ["One clear strength at the end", "One practical thing to tighten"],
  },
  {
    id: "photo-to-plan",
    title: "Photo to plan",
    where: "Study room",
    symbol: "camera.fill",
    inputLabel: "Pick a timetable photo",
    inputSample: "Snap or upload your exam schedule",
    outputLabel: "Editable exam dates",
    outputItems: ["Pulls subjects, dates & topics", "You review before anything saves"],
  },
];

const MINI = {
  bg: "#F7F1E6",
  card: "#FFFAF2",
  ink: "#2A2522",
  muted: "#6B5F54",
  burnt: "#8F3A0B",
  primary: "#934313",
  secondary: "#EFE5D3",
  border: "#E4D8C4",
  success: "#2E6A46",
};

/**
 * Interactive showcase of all 6 optional AI helpers for onboarding Screen 3,
 * with live sign-in status awareness and honest offline guarantees.
 */
export function AIHelpersShowcase({ onSignInPress }: { onSignInPress: () => void }) {
  const still = useReduceMotion();
  const account = useAccount();
  const [selectedId, setSelectedId] = useState<AIFeatureId>("goal-to-chapter");
  const active = HELPERS.find((h) => h.id === selectedId) ?? HELPERS[0];

  return (
    <View style={{ gap: 14 }}>
      {/* Sign-in requirement banner — crystal clear, zero surprise */}
      <View
        style={[
          styles.authBanner,
          account.status === "signedIn"
            ? { backgroundColor: "rgba(46, 106, 70, 0.28)", borderColor: "rgba(155, 224, 180, 0.45)" }
            : { backgroundColor: "rgba(24, 14, 15, 0.72)", borderColor: "rgba(255, 224, 194, 0.35)" },
        ]}
      >
        <SymbolView
          {...symbolProps(account.status === "signedIn" ? "checkmark.circle.fill" : "person.crop.circle.badge.exclamationmark")}
          size={20}
          tintColor={account.status === "signedIn" ? "#A8ECC0" : "#FFC899"}
        />
        <View style={{ flex: 1, gap: 1 }}>
          <T size={13} weight="700" style={{ color: "#FFFBF7" }}>
            {account.status === "signedIn"
              ? "Signed in — AI helpers are ready"
              : "Sign in required to run AI helpers"}
          </T>
          <T size={12} style={{ color: "rgba(255, 240, 224, 0.82)" }}>
            {account.status === "signedIn"
              ? "You always edit and approve every suggestion."
              : "Goals, Today, Explore, all 6 tools and Progress work completely offline without an account."}
          </T>
        </View>
        {account.status !== "signedIn" ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tick();
              onSignInPress();
            }}
            style={styles.signInPill}
          >
            <T size={11.5} weight="700" style={{ color: "#2B1505" }}>
              Sign in
            </T>
          </Pressable>
        ) : null}
      </View>

      {/* Interactive 6-helper chip grid */}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {HELPERS.map((helper) => {
          const selected = helper.id === selectedId;
          return (
            <Pressable
              key={helper.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                tick();
                setSelectedId(helper.id);
              }}
              style={[
                styles.helperChip,
                selected
                  ? { backgroundColor: "#FFE4C7", borderColor: "#FFE4C7" }
                  : { backgroundColor: "rgba(20, 12, 13, 0.58)", borderColor: "rgba(255, 232, 212, 0.24)" },
              ]}
            >
              <SymbolView
                {...symbolProps(helper.symbol)}
                size={13}
                tintColor={selected ? "#2B1505" : "#FFC899"}
              />
              <T size={12.5} weight="600" style={{ color: selected ? "#2B1505" : "#FFF3E8" }}>
                {helper.title}
              </T>
            </Pressable>
          );
        })}
      </View>

      {/* Live before -> editable draft preview card */}
      <Animated.View
        key={active.id}
        entering={still ? undefined : FadeIn.duration(220)}
        style={styles.previewCard}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <T size={16} display style={{ color: MINI.burnt }} allowFontScaling={false}>
            {active.title}
          </T>
          <View style={styles.whereBadge}>
            <T size={10} weight="700" style={{ color: MINI.primary }} allowFontScaling={false}>
              {active.where}
            </T>
          </View>
        </View>

        <View style={styles.ioBox}>
          <T size={9.5} weight="700" style={{ letterSpacing: 0.9, color: MINI.muted }} allowFontScaling={false}>
            {active.inputLabel.toUpperCase()}
          </T>
          <T size={12.5} style={{ color: MINI.ink, lineHeight: 17 }} allowFontScaling={false}>
            “{active.inputSample}”
          </T>
        </View>

        <View style={{ alignItems: "center" }}>
          <SymbolView {...symbolProps("arrow.down")} size={14} tintColor={MINI.primary} />
        </View>

        <View style={[styles.ioBox, { borderColor: MINI.primary, borderWidth: 1 }]}>
          <T size={9.5} weight="700" style={{ letterSpacing: 0.9, color: MINI.primary }} allowFontScaling={false}>
            {active.outputLabel.toUpperCase()}
          </T>
          <View style={{ gap: 5, marginTop: 2 }}>
            {active.outputItems.map((line) => (
              <View key={line} style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: MINI.primary }} />
                <T size={12} weight="500" style={{ color: MINI.ink, flex: 1 }} allowFontScaling={false}>
                  {line}
                </T>
              </View>
            ))}
          </View>
        </View>

        <T size={10.5} style={{ color: MINI.muted, textAlign: "center" }} allowFontScaling={false}>
          Preview example · Nothing saves until you edit and tap Approve.
        </T>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  authBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  signInPill: {
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: 99,
    backgroundColor: "#FFE4C7",
    alignItems: "center",
    justifyContent: "center",
  },
  helperChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: 99,
    borderWidth: 1,
  },
  previewCard: {
    borderRadius: 20,
    backgroundColor: MINI.card,
    borderWidth: 1,
    borderColor: "rgba(255, 224, 194, 0.45)",
    padding: 16,
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  whereBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: MINI.secondary,
  },
  ioBox: {
    borderRadius: 12,
    backgroundColor: MINI.bg,
    borderWidth: 0.5,
    borderColor: MINI.border,
    padding: 11,
    gap: 3,
  },
});
