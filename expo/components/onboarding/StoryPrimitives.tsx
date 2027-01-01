import { LinearGradient } from "expo-linear-gradient";
import { type ReactNode, useEffect, useState } from "react";
import { Platform, Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { T } from "@/components/T";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { splitWords } from "@/lib/onboarding-story";
import {
  ONBOARDING_BURNT,
  ONBOARDING_CARD_BORDER,
  ONBOARDING_CARD_SURFACE,
  ONBOARDING_CARD_SURFACE_STRONG,
  ONBOARDING_GRADIENT_COLORS,
  ONBOARDING_GRADIENT_LOCATIONS,
} from "@/lib/theme";

const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

/** Onboarding-only vertical sunset-to-obsidian gradient with a slow seamless drift. Static under Reduce Motion. */
export function OnboardingBackdrop() {
  const still = useReduceMotion();
  const driftA = useSharedValue(0);
  const driftB = useSharedValue(0);

  useEffect(() => {
    if (still) {
      cancelAnimation(driftA);
      cancelAnimation(driftB);
      driftA.value = 0;
      driftB.value = 0;
      return;
    }
    driftA.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 6000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    driftB.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 6750, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 6750, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(driftA);
      cancelAnimation(driftB);
    };
  }, [driftA, driftB, still]);

  const layerAStyle = useAnimatedStyle(() => ({
    opacity: 0.38 + driftA.value * 0.24,
    transform: [
      { translateX: (driftA.value - 0.5) * 34 },
      { translateY: (driftA.value - 0.5) * 28 },
      { scale: 1.06 + driftA.value * 0.05 },
    ],
  }));

  const layerBStyle = useAnimatedStyle(() => ({
    opacity: 0.24 + driftB.value * 0.22,
    transform: [
      { translateX: (0.5 - driftB.value) * 30 },
      { translateY: (driftB.value - 0.5) * 32 },
      { scale: 1.08 + (1 - driftB.value) * 0.05 },
    ],
  }));

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden", pointerEvents: "none" }]}>
      <LinearGradient
        colors={[...ONBOARDING_GRADIENT_COLORS]}
        locations={[...ONBOARDING_GRADIENT_LOCATIONS]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <AnimatedGradient
        colors={[
          ONBOARDING_GRADIENT_COLORS[0],
          ONBOARDING_GRADIENT_COLORS[2],
          ONBOARDING_GRADIENT_COLORS[3],
          ONBOARDING_GRADIENT_COLORS[4],
        ]}
        locations={[0, 0.38, 0.72, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={[
          {
            position: "absolute",
            top: "-22%",
            left: "-22%",
            right: "-22%",
            bottom: "-22%",
          },
          layerAStyle,
        ]}
      />
      <AnimatedGradient
        colors={[
          ONBOARDING_GRADIENT_COLORS[1],
          ONBOARDING_GRADIENT_COLORS[2],
          ONBOARDING_GRADIENT_COLORS[0],
          ONBOARDING_GRADIENT_COLORS[4],
        ]}
        locations={[0, 0.32, 0.65, 1]}
        start={{ x: 0.85, y: 0.05 }}
        end={{ x: 0.15, y: 0.95 }}
        style={[
          {
            position: "absolute",
            top: "-24%",
            left: "-24%",
            right: "-24%",
            bottom: "-24%",
          },
          layerBStyle,
        ]}
      />
    </View>
  );
}

/** High-contrast dark translucent frosted card used strictly inside onboarding. */
export function DarkCard({
  children,
  highlighted,
  strong,
  style,
}: {
  children: ReactNode;
  highlighted?: boolean;
  strong?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        {
          borderRadius: 22,
          padding: 18,
          backgroundColor: strong ? ONBOARDING_CARD_SURFACE_STRONG : ONBOARDING_CARD_SURFACE,
          borderWidth: highlighted ? 1.5 : 1,
          borderColor: highlighted ? "#FFB37A" : ONBOARDING_CARD_BORDER,
          shadowColor: "#000",
          shadowOpacity: 0.28,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 10 },
          elevation: 6,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Reveals an explanation calmly one word at a time. Settles immediately under Reduce Motion. */
export function WordByWordText({
  text,
  active,
  delay = 220,
  stepMs = 75,
  size = 16,
  style,
}: {
  text: string;
  active: boolean;
  delay?: number;
  stepMs?: number;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const still = useReduceMotion();
  const words = splitWords(text);
  const [shownCount, setShownCount] = useState(still && active ? words.length : 0);

  useEffect(() => {
    if (!active) {
      setShownCount(0);
      return;
    }
    if (still) {
      setShownCount(words.length);
      return;
    }
    setShownCount(0);
    let current = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const kick = () => {
      current += 1;
      setShownCount(current);
      if (current < words.length) {
        timer = setTimeout(kick, stepMs);
      }
    };
    timer = setTimeout(kick, delay);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [active, delay, stepMs, still, text, words.length]);

  return (
    <View
      accessible
      accessibilityLabel={text}
      style={[{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 5, rowGap: 2 }, style]}
    >
      {words.map((word, i) => (
        <WordToken key={`${i}-${word}`} word={word} visible={i < shownCount} still={still} size={size} />
      ))}
    </View>
  );
}

function WordToken({ word, visible, still, size }: { word: string; visible: boolean; still: boolean; size: number }) {
  const opacity = useSharedValue(visible && still ? 1 : 0);
  const shiftY = useSharedValue(visible && still ? 0 : 6);

  useEffect(() => {
    if (!visible) {
      opacity.value = 0;
      shiftY.value = 6;
      return;
    }
    if (still) {
      opacity.value = 1;
      shiftY.value = 0;
      return;
    }
    opacity.value = withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) });
    shiftY.value = withSpring(0, { dampingRatio: 1, duration: 280 });
  }, [opacity, shiftY, still, visible]);

  const anim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: shiftY.value }],
  }));

  return (
    <Animated.View style={anim}>
      <T
        size={size}
        serif
        italic
        style={{
          color: "rgba(255, 246, 236, 0.94)",
          textShadowColor: "rgba(0,0,0,0.45)",
          textShadowOffset: { width: 0, height: 1 },
          textShadowRadius: 4,
        }}
      >
        {word}
      </T>
    </Animated.View>
  );
}

/** Blinking cursor bar for the Page 1 typewriter card. */
export function BlinkingCursor({ active }: { active: boolean }) {
  const still = useReduceMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (!active || still) {
      opacity.value = active ? 1 : 0;
      return;
    }
    opacity.value = withRepeat(
      withSequence(withTiming(1, { duration: 180 }), withDelay(260, withTiming(0.15, { duration: 180 }))),
      -1,
      true,
    );
  }, [active, opacity, still]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[
        {
          width: 3,
          height: 30,
          borderRadius: 1.5,
          backgroundColor: "#FFB37A",
          marginLeft: 3,
        },
        style,
      ]}
    />
  );
}

/** Gentle press-scale spring wrapper for premium tactile buttons. */
export function PressScale({
  children,
  onPress,
  disabled,
  accessibilityLabel,
  accessibilityState,
  style,
}: {
  children: ReactNode;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { disabled?: boolean; selected?: boolean };
  style?: StyleProp<ViewStyle>;
}) {
  const still = useReduceMotion();
  const scale = useSharedValue(1);

  const anim = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[anim, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState ?? { disabled: !!disabled }}
        onPressIn={() => {
          if (still) return;
          scale.value = withSpring(0.96, { dampingRatio: 0.9, duration: 120 });
        }}
        onPressOut={() => {
          if (still) return;
          scale.value = withSpring(1, { dampingRatio: 0.78, duration: 220 });
        }}
        onPress={onPress}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** Premium soft-glass bottom dock with warm-gradient Next button and gentle press effect. */
export function SoftGlassDock({
  bottomInset,
  showBack,
  onBack,
  isFinal,
  unlocked,
  hint,
  nextLabel,
  onNext,
}: {
  bottomInset: number;
  showBack: boolean;
  onBack: () => void;
  isFinal: boolean;
  unlocked: boolean;
  hint: string;
  nextLabel: string;
  onNext: () => void;
}) {
  const webGlass =
    Platform.OS === "web"
      ? ({
          backdropFilter: "blur(24px) saturate(160%)",
          WebkitBackdropFilter: "blur(24px) saturate(160%)",
        } as ViewStyle)
      : null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 14,
        right: 14,
        bottom: bottomInset + 14,
        alignItems: "center",
      }}
    >
      <View
        style={[
          readable,
          {
            borderRadius: 32,
            padding: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            backgroundColor: "rgba(24, 14, 15, 0.68)",
            borderWidth: 1,
            borderColor: "rgba(255, 232, 212, 0.22)",
            shadowColor: "#000",
            shadowOpacity: 0.42,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
            elevation: 12,
          },
          webGlass,
        ]}
      >
        {showBack ? (
          <PressScale onPress={onBack} accessibilityLabel="Back">
            <View
              style={{
                minHeight: 52,
                paddingHorizontal: 18,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(255, 255, 255, 0.10)",
                borderWidth: 1,
                borderColor: "rgba(255, 255, 255, 0.18)",
              }}
            >
              <T size={16} weight="600" style={{ color: "#FFF7F0" }}>
                Back
              </T>
            </View>
          </PressScale>
        ) : null}

        {!isFinal ? (
          <View style={{ flex: 1, minWidth: 0, paddingHorizontal: 4 }}>
            <T
              size={13}
              numberOfLines={2}
              style={{
                color: unlocked ? ONBOARDING_BURNT : "rgba(255, 240, 224, 0.78)",
                textAlign: showBack ? "center" : "left",
              }}
            >
              {hint}
            </T>
          </View>
        ) : null}

        <PressScale
          onPress={onNext}
          accessibilityLabel={nextLabel}
          accessibilityState={{ disabled: !unlocked }}
          style={isFinal ? { flex: 1 } : undefined}
        >
          <View
            style={{
              minHeight: 52,
              minWidth: isFinal ? undefined : 104,
              borderRadius: 24,
              overflow: "hidden",
              borderWidth: 1,
              borderColor: unlocked ? "rgba(255, 224, 188, 0.48)" : "rgba(255, 255, 255, 0.14)",
            }}
          >
            {unlocked ? (
              <LinearGradient
                colors={["#F29A44", "#E06F2C", "#B8481F"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  minHeight: 52,
                  paddingHorizontal: 24,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <T size={16} weight="700" style={{ color: "#FFFBF7" }}>
                  {nextLabel}
                </T>
              </LinearGradient>
            ) : (
              <View
                style={{
                  minHeight: 52,
                  paddingHorizontal: 24,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "rgba(255, 255, 255, 0.08)",
                }}
              >
                <T size={16} weight="600" style={{ color: "rgba(255, 240, 224, 0.48)" }}>
                  {nextLabel}
                </T>
              </View>
            )}
          </View>
        </PressScale>
      </View>
    </View>
  );
}
