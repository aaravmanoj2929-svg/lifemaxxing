import { Text, type TextProps } from "react-native";

import { useProfile } from "@/lib/store";
import { useThemeColors, useThemeStyle } from "@/lib/theme";

type Tone = "default" | "muted" | "primary" | "onPrimary" | "destructive";

export type TProps = TextProps & {
  /** Point size from the app's scale: 13, 15, 17, 22, 28 or 34. */
  size?: number;
  tone?: Tone;
  weight?: "300" | "400" | "500" | "600" | "700" | "800";
  /** Set in the theme's serif title face: headings, greetings, display figures. */
  display?: boolean;
  /** Running text in the theme's serif: reflections and journal lines. */
  serif?: boolean;
  italic?: boolean;
  /** Small capitals with tracking, where the theme sets section titles that way. */
  caps?: boolean;
  tabular?: boolean;
};

/** All text in the app: theme lettering, the person's larger-text setting and the color roles in one place. */
export function T({ size = 18, tone = "default", weight, display, serif, italic, caps, tabular, style, ...props }: TProps) {
  const c = useThemeColors();
  const t = useThemeStyle();
  const larger = useProfile().prefs.largerText;
  const fontSize = Math.round(size * (larger ? 1.15 : 1));
  const color =
    tone === "muted" ? c.mutedForeground : tone === "primary" ? c.primary : tone === "onPrimary" ? c.primaryForeground : tone === "destructive" ? c.destructive : c.foreground;
  const upper = caps && t.caps;
  // A loaded face carries its own weight; asking for one on top makes Android draw a false bold.
  const running = serif || !display;
  const family = upper
    ? undefined
    : italic
      ? t.fonts.italic
      : display
        ? t.fonts.title
        : running
          ? Number(weight ?? 400) >= 600 ? t.fonts.strong : t.fonts.text
          : undefined;
  return (
    <Text
      {...props}
      style={[
        {
          fontSize: upper ? Math.round(fontSize * 0.82) : fontSize,
          lineHeight: Math.round(fontSize * (display && size >= 22 ? 1.2 : 1.42)),
          color,
          fontWeight: family ? "normal" : (weight ?? (upper ? "600" : "400")),
          fontFamily: family,
          letterSpacing: upper ? 1.1 : display && size >= 28 ? -0.5 : 0,
          textTransform: upper ? "uppercase" : undefined,
          fontVariant: tabular ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    />
  );
}
