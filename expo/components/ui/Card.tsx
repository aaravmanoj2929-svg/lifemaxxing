import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View, type ViewProps } from "react-native";

import { cn } from "@/lib/utils";

export function Card({ className, children, ...props }: ViewProps) {
  return (
    <View
      className={cn(
        "overflow-hidden rounded-card border border-[#33261F]/60 bg-[#1A1715]",
        className
      )}
      {...props}
    >
      <LinearGradient
        colors={["#211C18", "#161311"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}
