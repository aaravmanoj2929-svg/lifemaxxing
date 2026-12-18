import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { View } from "react-native";

import { useProfile } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";

import type { GlassProps } from "./Glass";

export function Glass({ style, children }: GlassProps) {
  const c = useThemeColors();
  const { reduceTransparency, glass } = useProfile().prefs;
  if (reduceTransparency) {
    return <View style={[{ backgroundColor: c.card, borderWidth: 0.5, borderColor: c.border }, style]}>{children}</View>;
  }
  if (isLiquidGlassAvailable()) {
    return (
      <GlassView glassEffectStyle={glass} style={style}>
        {children}
      </GlassView>
    );
  }
  return (
    <BlurView tint={glass === "clear" ? "systemUltraThinMaterial" : "systemThinMaterial"} style={[{ overflow: "hidden" }, style]}>
      {children}
    </BlurView>
  );
}
