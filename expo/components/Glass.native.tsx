import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { View, type ViewStyle } from "react-native";

import { innerRadius, radius } from "@/lib/radius";
import { useProfile } from "@/lib/store";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

import type { GlassProps } from "./Glass";

export function Glass({ style, children, inset = 0 }: GlassProps) {
  const c = useThemeColors();
  const { reduceTransparency, glass } = useProfile().prefs;
  const dark = useAppColorScheme() === "dark";
  const depth = c.shadow;
  const depthStyle = { ...depth } as ViewStyle;
  const cornerRadius = innerRadius(radius.hero, inset);
  if (reduceTransparency) {
    return <View style={[{ backgroundColor: c.card, borderRadius: cornerRadius, ...depthStyle }, style]}>{children}</View>;
  }
  if (isLiquidGlassAvailable()) {
    return (
      <GlassView glassEffectStyle={glass} tintColor={c.card} style={[{ borderRadius: cornerRadius, ...depthStyle }, style]}>
        {children}
      </GlassView>
    );
  }
  return (
    <BlurView tint={dark ? "dark" : "light"} style={[{ overflow: "hidden", borderRadius: cornerRadius, ...depthStyle }, style]}>
      {children}
    </BlurView>
  );
}
