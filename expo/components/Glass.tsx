import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";

import { innerRadius, radius } from "@/lib/radius";
import { useProfile } from "@/lib/store";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

export type GlassProps = { style?: StyleProp<ViewStyle>; children: ReactNode; inset?: number };

/**
 * The control layer's material. Web view: a CSS approximation of Liquid Glass (blur, a faint edge, a soft shadow).
 * Glass.native.tsx uses the system's Liquid Glass on iOS 26 and the system blur elsewhere. Reduce Transparency
 * swaps both for a solid surface.
 */
export function Glass({ style, children, inset = 0 }: GlassProps) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const depth = c.shadow;
  const depthStyle = { ...depth } as ViewStyle;
  const cornerRadius = innerRadius(radius.hero, inset);
  const { reduceTransparency, glass } = useProfile().prefs;
  if (reduceTransparency) {
    return <View style={[{ backgroundColor: c.card, borderRadius: cornerRadius, ...depthStyle }, style]}>{children}</View>;
  }
  const clear = glass === "clear";
  const tint = `${c.card}${clear ? dark ? "99" : "b8" : dark ? "cc" : "d9"}`;
  const material = {
    backgroundColor: tint,
    borderWidth: depth.borderWidth,
    borderColor: depth.borderColor,
    borderRadius: cornerRadius,
    borderTopWidth: 1,
    borderTopColor: dark ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.72)",
    shadowColor: depth.shadowColor,
    shadowOpacity: depth.shadowOpacity,
    shadowRadius: depth.shadowRadius,
    shadowOffset: depth.shadowOffset,
    elevation: depth.elevation,
    backdropFilter: `blur(${clear ? 10 : 22}px) saturate(170%)`,
    WebkitBackdropFilter: `blur(${clear ? 10 : 22}px) saturate(170%)`,
    boxShadow: depth.boxShadow,
  } as ViewStyle;
  return <View style={[material, style]}>{children}</View>;
}
