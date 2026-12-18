import { Stack } from "expo-router";
import { Platform } from "react-native";

import { platformStackOptions } from "@/components/native";
import { useThemeColors, useThemeStyle } from "@/lib/theme";

/** One tab's own stack: the native bar with a large title that compacts as the screen scrolls. */
export function TabStack({ title }: { title: string }) {
  const c = useThemeColors();
  const t = useThemeStyle();
  return (
    <Stack
      screenOptions={{
        ...platformStackOptions,
        headerShown: true,
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerLargeTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerStyle: Platform.OS === "web" ? { backgroundColor: c.background } : undefined,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
