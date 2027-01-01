import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";

import { useReduceMotion } from "@/lib/motion";
import { domainOf, useProfile } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import type { Activity } from "@/lib/types";
import { minutesText } from "@/lib/words";

import { DomainArt } from "./parts";
import { T } from "./T";

type Props = {
  activity: Activity;
  done?: boolean;
  /** The check control; without it the row only opens the activity. */
  onToggle?: () => void;
  /** Optional override for pressing the row body (e.g., interactive onboarding demos). */
  onPress?: () => void;
  /** Optional quick swap control for replacing a suggested activity. */
  onSwap?: () => void;
  /** A second line that changes what the person does: why it is suggested. */
  note?: string;
  /** Leads with the area's picture: the next thing to do, or a row in a library. */
  picture?: boolean;
  strong?: boolean;
  trailing?: string;
};

/** One activity as a row, the same construction wherever an activity appears. */
export function QuestRow({ activity, done, onToggle, onPress, onSwap, note, picture, strong, trailing }: Props) {
  const c = useThemeColors();
  const p = useProfile();
  const still = useReduceMotion();
  const domain = domainOf(p, activity.domain);
  const checkScale = useSharedValue(1);

  useEffect(() => {
    if (still) return;
    if (done) {
      checkScale.value = withSequence(
        withTiming(0.84, { duration: 90 }),
        withSpring(1, { dampingRatio: 0.65, duration: 240 }),
      );
    } else {
      checkScale.value = withSpring(1, { dampingRatio: 0.9, duration: 180 });
    }
  }, [checkScale, done, still]);

  const checkAnim = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
  }));

  return (
    <View className="flex-row items-center">
      {onToggle ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!done }}
          accessibilityLabel={`${activity.title}, ${done ? "done" : "not done"}`}
          onPress={onToggle}
          className="h-[52px] w-[44px] items-start justify-center active:opacity-60"
        >
          <Animated.View
            style={[
              { width: 28, height: 28, borderRadius: 14, borderWidth: done ? 0 : 1.5, borderColor: c.mutedForeground, backgroundColor: done ? c.primary : "transparent", alignItems: "center", justifyContent: "center" },
              checkAnim,
            ]}
          >
            {done ? <SymbolView {...symbolProps("checkmark")} size={16} tintColor={c.primaryForeground} /> : null}
          </Animated.View>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${activity.title}, ${minutesText(activity.minutes)}, ${domain.short}`}
        onPress={onPress ?? (() => router.push({ pathname: "/activity/[id]", params: { id: activity.id } }))}
        className="min-h-[52px] flex-1 flex-row items-center gap-item py-item active:opacity-60"
      >
        {picture ? <DomainArt domain={domain} rounded={12} style={{ width: 56, height: 56 }} /> : null}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <T weight={strong ? "600" : "400"} tone={done ? "muted" : "default"} style={done ? { textDecorationLine: "line-through" } : undefined}>
            {activity.title}
          </T>
          <T size={13} tone="muted">{note ?? domain.short}</T>
        </View>
        <T size={15} tone="muted" tabular style={{ flexShrink: 0 }}>{trailing ?? minutesText(activity.minutes)}</T>
      </Pressable>
      {onSwap && !done ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Swap ${activity.title} for another`}
          hitSlop={4}
          onPress={onSwap}
          className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
        >
          <SymbolView {...symbolProps("arrow.triangle.2.circlepath")} size={18} tintColor={c.mutedForeground} />
        </Pressable>
      ) : null}
    </View>
  );
}
