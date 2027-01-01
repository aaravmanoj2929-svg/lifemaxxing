import { router, Stack } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { readable } from "@/lib/layout";
import { useBurnt } from "@/lib/theme";

export default function RunTrackerWeb() {
  const burnt = useBurnt();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

  return (
    <ScrollView
      className="bg-background"
      contentContainerStyle={[
        readable,
        {
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: clearance + insets.bottom + 32,
        },
      ]}
    >
      <Stack.Screen options={{ title: "Run tracker" }} />
      <View className="rounded-card bg-card p-inset" style={{ gap: 12 }}>
        <T size={28} display accessibilityRole="header" style={{ color: burnt }}>
          Available in the phone app
        </T>
        <T size={15} tone="muted">
          Outdoor GPS route tracking runs strictly on your phone so routes never leave your device. Open LifeMaxxing on iPhone or Android to record runs and walks.
        </T>
        <PrimaryButton label="Back to Tools" onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}
