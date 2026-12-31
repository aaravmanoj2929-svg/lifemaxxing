import { View, type ViewProps } from "react-native";

import { cn } from "@/lib/utils";

export function Card({ className, children, ...props }: ViewProps) {
  return (
    <View className={cn("overflow-hidden rounded-card border border-border bg-card", className)} {...props}>
      {children}
    </View>
  );
}
