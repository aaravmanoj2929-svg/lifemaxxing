import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View, type ViewProps } from "react-native";

import { useAppColorScheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function Card({ className, children, ...props }: ViewProps) {
  const isDark = useAppColorScheme() === "dark";

  return (
    <View
      className={cn(
        "overflow-hidden rounded-card border border-border bg-card",
        className,
      )}
      {...props}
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
