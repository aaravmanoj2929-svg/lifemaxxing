import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import type { StepGuidance } from "@/lib/activity-guide-types";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Props = {
  steps: string[];
  stepHelp: StepGuidance[];
  fallbackStuckTip: string;
  fallbackEasier: string;
};

/** One-step-at-a-time walkthrough with per-step "I'm stuck" tip, "Easier version", and optional full list toggle. */
export function StepByStep({ steps, stepHelp, fallbackStuckTip, fallbackEasier }: Props) {
  const c = useThemeColors();
  const [index, setIndex] = useState(0);
  const [doneSteps, setDoneSteps] = useState<Set<number>>(new Set());
  const [showStuck, setShowStuck] = useState(false);
  const [showEasier, setShowEasier] = useState(false);
  const [showAll, setShowAll] = useState(false);

  if (!steps.length) return null;

  const clampedIndex = Math.min(index, steps.length - 1);
  const currentStep = steps[clampedIndex];
  const help = stepHelp[clampedIndex] ?? { stuckTip: fallbackStuckTip, easier: fallbackEasier };
  const isDone = doneSteps.has(clampedIndex);

  const toggleDone = (i: number) => {
    setDoneSteps((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const goTo = (nextIdx: number) => {
    setIndex(Math.max(0, Math.min(steps.length - 1, nextIdx)));
    setShowStuck(false);
    setShowEasier(false);
  };

  return (
    <View className="mt-group" style={{ gap: 12 }}>
      <View className="flex-row items-end justify-between">
        <T size={22} display caps accessibilityRole="header">
          Steps
        </T>
        <Pressable
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => setShowAll((v) => !v)}
          className="active:opacity-60"
        >
          <T size={14} tone="primary" weight="600">
            {showAll ? "One at a time" : "Show all steps"}
          </T>
        </Pressable>
      </View>

      {showAll ? (
        <View className="rounded-card bg-card p-inset" style={{ gap: 10 }}>
          {steps.map((s, i) => {
            const checked = doneSteps.has(i);
            return (
              <Pressable
                key={i}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                onPress={() => toggleDone(i)}
                className="flex-row items-start gap-item py-1 active:opacity-70"
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    borderWidth: checked ? 0 : 1.5,
                    borderColor: c.mutedForeground,
                    backgroundColor: checked ? c.primary : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: 1,
                  }}
                >
                  {checked ? <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} /> : null}
                </View>
                <T style={{ flex: 1, textDecorationLine: checked ? "line-through" : "none" }} tone={checked ? "muted" : "default"}>
                  {s}
                </T>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View className="rounded-card bg-card p-inset" style={{ gap: 14 }}>
          <View className="flex-row items-center justify-between">
            <T size={13} tone="muted" weight="600" tabular>
              Step {clampedIndex + 1} of {steps.length}
            </T>
            <View className="flex-row" style={{ gap: 5 }}>
              {steps.map((_, i) => (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={`Go to step ${i + 1}`}
                  onPress={() => goTo(i)}
                  hitSlop={6}
                  style={{
                    width: i === clampedIndex ? 22 : 8,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor:
                      doneSteps.has(i) || i === clampedIndex ? c.primary : c.secondary,
                    opacity: doneSteps.has(i) && i !== clampedIndex ? 0.55 : 1,
                  }}
                />
              ))}
            </View>
          </View>

          <T size={18} weight="500" style={{ lineHeight: 26 }}>
            {currentStep}
          </T>

          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showStuck }}
              onPress={() => {
                setShowStuck((v) => !v);
                setShowEasier(false);
              }}
              className={`min-h-[40px] justify-center rounded-full px-3 active:opacity-70 ${showStuck ? "bg-primary" : "bg-secondary"}`}
            >
              <T size={13} weight="600" tone={showStuck ? "onPrimary" : "default"}>
                I'm stuck
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showEasier }}
              onPress={() => {
                setShowEasier((v) => !v);
                setShowStuck(false);
              }}
              className={`min-h-[40px] justify-center rounded-full px-3 active:opacity-70 ${showEasier ? "bg-primary" : "bg-secondary"}`}
            >
              <T size={13} weight="600" tone={showEasier ? "onPrimary" : "default"}>
                Easier version
              </T>
            </Pressable>
          </View>

          {showStuck ? (
            <View className="rounded-control bg-secondary p-3" style={{ gap: 3 }}>
              <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1 }}>
                IF YOU'RE STUCK
              </T>
              <T size={15}>{help.stuckTip}</T>
            </View>
          ) : null}

          {showEasier ? (
            <View className="rounded-control bg-secondary p-3" style={{ gap: 3 }}>
              <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1 }}>
                EASIER VERSION
              </T>
              <T size={15}>{help.easier}</T>
            </View>
          ) : null}

          <View className="flex-row" style={{ gap: 8, paddingTop: 2 }}>
            {clampedIndex > 0 ? (
              <QuietButton label="Back" onPress={() => goTo(clampedIndex - 1)} />
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                toggleDone(clampedIndex);
                if (!isDone && clampedIndex < steps.length - 1) {
                  goTo(clampedIndex + 1);
                }
              }}
              className={`min-h-[48px] flex-1 flex-row items-center justify-center gap-stack rounded-control px-inset active:opacity-80 ${isDone ? "bg-secondary" : "bg-primary"}`}
            >
              <SymbolView
                {...symbolProps("checkmark")}
                size={16}
                tintColor={isDone ? c.foreground : c.primaryForeground}
              />
              <T size={15} weight="600" tone={isDone ? "default" : "onPrimary"}>
                {isDone
                  ? "Step done"
                  : clampedIndex < steps.length - 1
                    ? "Done, next step"
                    : "Mark last step done"}
              </T>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}
