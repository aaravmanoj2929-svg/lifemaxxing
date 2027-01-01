import { router } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { useRunsState } from "@/lib/runs-store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";
import { getLatestToolRecord, getResumeEntry, splitToolsForProfile, type ToolDef } from "@/lib/tools";

export default function ToolsHome() {
  const { p, all } = useDay();
  const c = useThemeColors();
  const burntColor = useBurnt();
  const cardSurface = useCardSurface();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const header = useHeaderHeight();
  const top = Platform.OS === "ios" ? 8 : header + 8;

  const { runs, activeRun } = useRunsState();
  const { forYou, all: otherTools } = useMemo(() => splitToolsForProfile(p), [p]);
  const titleById = useMemo(() => new Map(all.map((a) => [a.id, a.title])), [all]);
  const resume = useMemo(() => getResumeEntry(p, titleById, activeRun), [activeRun, p, titleById]);
  const hasAnyTool = forYou.length > 0 || otherTools.length > 0;
  const noAreasChosen = !p.prefs.domains.length && !p.prefs.primary;

  const renderCard = (tool: ToolDef) => {
    const record = getLatestToolRecord(tool.id, p, runs);
    return (
      <Pressable
        key={tool.id}
        accessibilityRole="button"
        accessibilityLabel={`${tool.name}. ${tool.purpose}${record ? `. ${record}` : ""}`}
        onPress={() => router.push(tool.route as never)}
        style={{
          backgroundColor: cardSurface,
          borderRadius: 20,
          borderWidth: 1,
          borderColor: c.border,
          padding: 16,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
        className="active:opacity-80"
      >
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 14,
            backgroundColor: c.secondary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <SymbolView {...symbolProps(tool.symbol, { android: tool.android as never })} size={22} tintColor={c.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <T size={18} weight="600">
            {tool.name}
          </T>
          <T size={14} tone="muted">
            {tool.purpose}
          </T>
          {record ? (
            <T size={13} weight="600" style={{ color: burntColor, marginTop: 2 }}>
              {record}
            </T>
          ) : null}
        </View>
        <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-background">
      <Wash />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 20,
            paddingTop: top,
            paddingBottom: clearance + insets.bottom + 32,
            gap: 16,
          },
        ]}
      >
        {resume ? (
          <View
            style={{
              backgroundColor: cardSurface,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: c.primary,
              padding: 18,
              gap: 10,
            }}
          >
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burntColor }}>
              IN PROGRESS
            </T>
            <T size={22} display style={{ color: burntColor }}>
              {resume.title}
            </T>
            <T size={15} tone="muted">
              {resume.detail}
            </T>
            <PrimaryButton label="Resume" icon="play.fill" onPress={() => router.push(resume.route as never)} />
          </View>
        ) : null}

        <View
          style={{
            backgroundColor: cardSurface,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: c.border,
            padding: 18,
            gap: 6,
          }}
        >
          <T size={28} display accessibilityRole="header" style={{ color: burntColor }}>
            Tools
          </T>
          <T size={15} tone="muted">
            Practical spaces built around your areas. Only finished tools appear here — nothing faked.
          </T>
        </View>

        {!hasAnyTool ? (
          <View
            style={{
              backgroundColor: cardSurface,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: c.border,
              padding: 20,
              gap: 10,
            }}
          >
            <T size={22} display style={{ color: burntColor }}>
              Ready for Phase 2
            </T>
            <T size={15} tone="muted">
              Navigation and area matching are in place. Tools appear here as each one is completed: Run tracker next, followed by Study room, Wind-down, Money planner, Reset and Project desk.
            </T>
          </View>
        ) : null}

        {forYou.length > 0 ? (
          <View style={{ gap: 10 }}>
            <View
              style={{
                backgroundColor: cardSurface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: c.border,
                paddingHorizontal: 14,
                paddingVertical: 8,
                alignSelf: "flex-start",
              }}
            >
              <T size={20} display accessibilityRole="header" style={{ color: burntColor }}>
                For you
              </T>
            </View>
            {forYou.map(renderCard)}
          </View>
        ) : null}

        {otherTools.length > 0 ? (
          <View style={{ gap: 10 }}>
            <View
              style={{
                backgroundColor: cardSurface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: c.border,
                paddingHorizontal: 14,
                paddingVertical: 8,
                alignSelf: "flex-start",
              }}
            >
              <T size={20} display accessibilityRole="header" style={{ color: burntColor }}>
                {noAreasChosen || forYou.length === 0 ? "All tools" : "More tools"}
              </T>
            </View>
            {otherTools.map(renderCard)}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
