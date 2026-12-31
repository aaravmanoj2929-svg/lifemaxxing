import { Stack } from "expo-router";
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
        headerTransparent: true,
        headerLargeTitleEnabled: true,
        headerShadowVisible: false,
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerLargeTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerStyle: { backgroundColor: "transparent" },
        contentStyle: { backgroundColor: "transparent" },
      }}
    >
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
