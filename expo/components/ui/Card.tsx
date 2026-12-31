import { View, type ViewProps, type ViewStyle } from "react-native";

import { radius } from "@/lib/radius";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function Card({ className, children, ...props }: ViewProps) {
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
      {children}
    </View>
  );
}
