import { Stack } from "expo-router";
import { Platform } from "react-native";

import { platformStackOptions } from "@/components/native";
import { useThemeColors, useThemeStyle } from "@/lib/theme";

/**
 * One tab's own stack: the native bar with a large title that compacts as the screen scrolls. `clear` makes the bar
 * see-through, for a screen that draws its own ground edge to edge and clears the bar itself.
 */
export function TabStack({ title, clear }: { title: string; clear?: boolean }) {
  const c = useThemeColors();
  const t = useThemeStyle();
  const solid = Platform.OS === "web" ? { backgroundColor: c.background } : undefined;
  return (
    <Stack
      screenOptions={{
        ...platformStackOptions,
        headerShown: true,
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
        headerTransparent: clear ? true : undefined,
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerLargeTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerStyle: clear ? { backgroundColor: "transparent" } : solid,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
