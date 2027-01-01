import { Stack } from "expo-router";
import { Platform } from "react-native";

import { platformStackOptions } from "@/components/native";
import { useThemeColors, useThemeStyle } from "@/lib/theme";

export default function Layout() {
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
        headerTransparent: true,
        headerTintColor: c.primary,
        headerTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerLargeTitleStyle: { color: c.foreground, fontFamily: t.family },
        headerStyle: { backgroundColor: "transparent" },
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Tools" }} />
      <Stack.Screen name="run" options={{ title: "Run tracker", headerLargeTitleEnabled: false, headerStyle: solid }} />
      <Stack.Screen name="study" options={{ title: "Study room", headerLargeTitleEnabled: false, headerStyle: solid }} />
      <Stack.Screen name="wind-down" options={{ title: "Wind-down", headerLargeTitleEnabled: false, headerStyle: solid }} />
      <Stack.Screen name="money" options={{ title: "Money planner", headerLargeTitleEnabled: false, headerStyle: solid }} />
      <Stack.Screen name="reset" options={{ title: "Reset", headerLargeTitleEnabled: false, headerStyle: solid }} />
      <Stack.Screen name="project" options={{ title: "Project desk", headerLargeTitleEnabled: false, headerStyle: solid }} />
    </Stack>
  );
}
