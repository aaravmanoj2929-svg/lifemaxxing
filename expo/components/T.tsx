import { Text, type TextProps } from "react-native";

import { useProfile } from "@/lib/store";
import { useThemeColors, useThemeStyle } from "@/lib/theme";

type Tone = "default" | "muted" | "primary" | "onPrimary" | "destructive";

export type TProps = TextProps & {
  /** Point size from the app's scale: 13, 15, 17, 22, 28 or 34. */
  size?: number;
  tone?: Tone;
  weight?: "300" | "400" | "500" | "600" | "700" | "800";
  /** Set in the theme's own lettering and title weight. */
  display?: boolean;
  /** Small capitals with tracking, where the theme sets section titles that way. */
  caps?: boolean;
  tabular?: boolean;
};

/** All text in the app: theme lettering, the person's larger-text setting and the color roles in one place. */
export function T({ size = 17, tone = "default", weight, display, caps, tabular, style, ...props }: TProps) {
  const c = useThemeColors();
  const t = useThemeStyle();
  const larger = useProfile().prefs.largerText;
  const fontSize = Math.round(size * (larger ? 1.15 : 1));
  const color =
    tone === "muted" ? c.mutedForeground : tone === "primary" ? c.primary : tone === "onPrimary" ? c.primaryForeground : tone === "destructive" ? c.destructive : c.foreground;
  const upper = caps && t.caps;
  return (
    <Text
      {...props}
      style={[
        {
          fontSize: upper ? Math.round(fontSize * 0.82) : fontSize,
          lineHeight: Math.round(fontSize * (display && size >= 22 ? 1.2 : 1.32)),
          color,
          fontWeight: weight ?? (display ? t.titleWeight : "400"),
          fontFamily: display ? t.family : undefined,
          letterSpacing: upper ? 1.1 : display && size >= 28 ? -0.5 : 0,
          textTransform: upper ? "uppercase" : undefined,
          fontVariant: tabular ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    />
  );
}
