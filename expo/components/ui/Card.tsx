import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View, type ViewProps, type ViewStyle } from "react-native";

import { radius } from "@/lib/radius";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function Card({ className, children, ...props }: ViewProps) {
  const isDark = useAppColorScheme() === "dark";
  const { shadow } = useThemeColors();
  const { style, ...viewProps } = props;
  const depthStyle = { ...shadow } as ViewStyle;

  return (
    <View
      className={cn(
        "overflow-hidden rounded-card border border-border bg-card",
        className,
      )}
      {...viewProps}
      style={[depthStyle, { borderRadius: radius.card }, style]}
    >
      {isDark && (
        <LinearGradient
          colors={["#211C18", "#161311"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
      )}
      {children}
    </View>
  );
}
