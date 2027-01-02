// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import Constants from "expo-constants";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme, vars } from "nativewind";
import { useEffect, useLayoutEffect, useMemo } from "react";
import { Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import { isEmbeddedWeb, LovablePreviewSafeArea } from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { serifFonts } from "../lib/fonts";
import { ReduceMotionSync, setAppReduceMotion, useEntranceReady } from "../lib/motion";
import { ensureToday, useProfile, useReady } from "../lib/store";
import { useAppColorScheme, useNavigationTheme, useThemeColors } from "../lib/theme";
import { tokenVars } from "../lib/themes";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: { classList: { toggle(token: string, force?: boolean): void } };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context("./", true, /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/)
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`)) ? group : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const ready = useReady();
  // A font that fails to load falls back to the system face rather than holding the app on a blank screen.
  const [fontsLoaded, fontsError] = useFonts(serifFonts);
  const { appearance, reduceMotion } = useProfile().prefs;
  const colors = useThemeColors();
  const navigationTheme = useNavigationTheme();
  // The person's theme as CSS variables, so every `bg-background`, `text-primary`… below follows it.
  const themeVars = useMemo(() => vars(tokenVars(colors)), [colors]);
  const web = Platform.OS === "web";
  const pushed = {
    headerShown: true,
    headerBackButtonDisplayMode: "minimal" as const,
    headerShadowVisible: false,
    headerTintColor: colors.primary,
    headerTitleStyle: { color: colors.foreground },
    headerStyle: web ? { backgroundColor: colors.background } : undefined,
    contentStyle: { backgroundColor: colors.background },
  };
  const sheet = {
    ...pushed,
    presentation: "formSheet" as const,
    sheetGrabberVisible: true,
    sheetAllowedDetents: [0.75, 1],
    sheetCornerRadius: 28,
  };

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    if (Platform.OS !== "web") return;
    colorScheme.set(userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  useLayoutEffect(() => {
    // Light and Dark pin the appearance; System and High Contrast follow the phone.
    if (!ready) return;
    colorScheme.set(appearance === "light" ? "light" : appearance === "dark" ? "dark" : "system");
  }, [appearance, ready]);

  useEffect(() => {
    setAppReduceMotion(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    if (ready) ensureToday();
  }, [ready]);

  if (!entranceReady || !ready || (!fontsLoaded && !fontsError)) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationTheme}>
               <View style={[{ flex: 1, backgroundColor: colors.background }, themeVars]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <StatusBar style="auto" />
                <ExpandHost>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      ...platformStackOptions,
                    }}
                  >
                    <Stack.Screen name="index" />
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
                    <Stack.Screen name="tour" options={{ gestureEnabled: false }} />
                    <Stack.Screen name="activity/[id]" options={{ ...pushed, title: "" }} />
                    <Stack.Screen name="domain/[id]" options={{ ...pushed, title: "" }} />
                    <Stack.Screen name="lesson/[id]" options={{ ...pushed, title: "Lesson" }} />
                    <Stack.Screen name="plan" options={{ ...pushed, title: "My plan" }} />
                    <Stack.Screen name="appearance" options={{ ...pushed, title: "Appearance" }} />
                    <Stack.Screen name="typography" options={{ ...pushed, title: "Typography" }} />
                    <Stack.Screen name="colors" options={{ ...pushed, title: "Accent colors" }} />
                    <Stack.Screen name="arrange" options={{ ...pushed, title: "Today layout" }} />
                    <Stack.Screen name="goals" options={{ ...pushed, title: "Goals" }} />
                    <Stack.Screen name="review" options={{ ...pushed, title: "Weekly review" }} />
                    <Stack.Screen name="evidence" options={{ ...pushed, title: "How it works" }} />
                    <Stack.Screen name="sign-in" options={{ ...pushed, title: "Account" }} />
                    <Stack.Screen name="goal" options={{ ...sheet, title: "Goal" }} />
                    <Stack.Screen name="add" options={{ ...sheet, title: "Add your own" }} />
                    <Stack.Screen name="ai/goal-to-chapter" options={{ ...sheet, title: "Goal to chapter" }} />
                    <Stack.Screen name="ai/unstick" options={{ ...sheet, title: "Unstick / Replan" }} />
                    <Stack.Screen name="ai/brain-dump" options={{ ...sheet, title: "Brain dump" }} />
                    <Stack.Screen name="ai/teach-back" options={{ ...sheet, title: "Teach it back" }} />
                    <Stack.Screen name="ai/practice-room" options={{ ...sheet, title: "Practice room" }} />
                    <Stack.Screen name="ai/photo-to-plan" options={{ ...sheet, title: "Photo to plan" }} />
                    <Stack.Screen name="ai/snap-to-tasks" options={{ ...sheet, title: "Snap to tasks" }} />
                    <Stack.Screen name="ai/room-reset" options={{ ...sheet, title: "Room tidy" }} />
                  </Stack>
                </ExpandHost>
                <ToastHost />
               </View>
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
