import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, { LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { PressScale } from "@/components/PressScale";
import { innerRadius, radius } from "@/lib/radius";
import { success, tick } from "@/lib/haptics";
import { tempo, useReduceMotion } from "@/lib/motion";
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
  /** A second line that changes what the person does: why it is suggested. */
  note?: string;
  /** Leads with the area's picture: the next thing to do, or a row in a library. */
  picture?: boolean;
  strong?: boolean;
  trailing?: string;
};

/** One activity as a row, the same construction wherever an activity appears. */
export function QuestRow({ activity, done, onToggle, note, picture, strong, trailing }: Props) {
  const c = useThemeColors();
  const p = useProfile();
  const domain = domainOf(p, activity.domain);
  const reduceMotion = useReduceMotion();
  const checkScale = useSharedValue(done ? 1 : 0);
  const checkStyle = useAnimatedStyle(() => ({
    opacity: checkScale.value,
    transform: [{ scale: 0.78 + checkScale.value * 0.22 }],
  }));

  useEffect(() => {
    const target = done ? 1 : 0;
    checkScale.value = reduceMotion ? target : withSpring(target, { dampingRatio: 0.72, duration: tempo.press });
  }, [checkScale, done, reduceMotion]);

  const toggle = () => {
    if (done) tick();
    else success();
    onToggle?.();
  };

  return (
    <Animated.View layout={LinearTransition.springify().damping(18).stiffness(180)} className="flex-row items-center">
      {onToggle ? (
        <PressScale
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!done }}
          accessibilityLabel={`${activity.title}, ${done ? "done" : "not done"}`}
          onPress={toggle}
          className="h-[60px] w-[44px] items-start justify-center"
        >
          <View
            style={{ width: 28, height: 28, borderRadius: 14, borderWidth: done ? 0 : 1.5, borderColor: c.mutedForeground, backgroundColor: done ? c.primary : "transparent", alignItems: "center", justifyContent: "center" }}
          >
            <Animated.View style={checkStyle}>
              <SymbolView {...symbolProps("checkmark")} size={16} tintColor={c.primaryForeground} />
            </Animated.View>
          </View>
        </PressScale>
      ) : null}
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${activity.title}, ${minutesText(activity.minutes)}, ${domain.short}`}
        onPress={() => router.push({ pathname: "/activity/[id]", params: { id: activity.id } })}
        className="min-h-[60px] flex-1 flex-row items-center gap-item py-2"
      >
        {picture ? <DomainArt domain={domain} rounded={innerRadius(radius.card, 8)} style={{ width: 56, height: 56 }} /> : null}
        <View style={{ flex: 1, gap: 3 }}>
          <T size={strong ? 19 : 17} weight={strong ? "700" : "600"} tone={done ? "muted" : "default"} style={done ? { textDecorationLine: "line-through" } : undefined}>
            {activity.title}
          </T>
          <T size={14} tone="muted">{note ?? domain.short}</T>
        </View>
        <T size={15} tone="muted" tabular>{trailing ?? minutesText(activity.minutes)}</T>
      </PressScale>
    </Animated.View>
  );
}
