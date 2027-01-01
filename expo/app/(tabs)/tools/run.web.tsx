import { router, Stack } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { readable } from "@/lib/layout";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";

export default function RunTrackerWeb() {
  const c = useThemeColors();
  const burnt = useBurnt();
  const cardSurface = useCardSurface();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Run tracker", headerTransparent: true }} />
      <Wash />
      <ScrollView
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 20,
            paddingTop: 24,
            paddingBottom: clearance + insets.bottom + 32,
          },
        ]}
      >
        <View
          style={{
            backgroundColor: cardSurface,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: c.border,
            padding: 20,
            gap: 12,
          }}
        >
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
            RUN TRACKER
          </T>
          <T size={28} display accessibilityRole="header" style={{ color: burnt }}>
            Available in the phone app
          </T>
          <T size={15} tone="muted">
            Outdoor GPS route tracking runs strictly on your phone so routes never leave your device. Open LifeMaxxing on iPhone or Android to record runs and walks.
          </T>
          <PrimaryButton label="Back to Tools" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </View>
  );
}
