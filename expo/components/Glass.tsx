import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";

import { useProfile } from "@/lib/store";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

export type GlassProps = { style?: StyleProp<ViewStyle>; children: ReactNode };

/**
 * The control layer's material. Web view: a CSS approximation of Liquid Glass (blur, a faint edge, a soft shadow).
 * Glass.native.tsx uses the system's Liquid Glass on iOS 26 and the system blur elsewhere. Reduce Transparency
 * swaps both for a solid surface.
 */
export function Glass({ style, children }: GlassProps) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const { reduceTransparency, glass } = useProfile().prefs;
  if (reduceTransparency) {
    return <View style={[{ backgroundColor: c.card, borderWidth: 0.5, borderColor: c.border }, style]}>{children}</View>;
  }
  const clear = glass === "clear";
  const material = {
    backgroundColor: dark ? `rgba(40,40,44,${clear ? 0.42 : 0.72})` : `rgba(255,255,255,${clear ? 0.4 : 0.74})`,
    borderWidth: 0.5,
    borderColor: dark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.07)",
    backdropFilter: `blur(${clear ? 10 : 22}px) saturate(170%)`,
    WebkitBackdropFilter: `blur(${clear ? 10 : 22}px) saturate(170%)`,
    boxShadow: dark ? "0 8px 24px rgba(0,0,0,0.4)" : "0 8px 24px rgba(0,0,0,0.10)",
  } as ViewStyle;
  return <View style={[material, style]}>{children}</View>;
}
