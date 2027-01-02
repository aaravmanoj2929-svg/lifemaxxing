import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Group, PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { useRemainingToday } from "@/lib/ai/client";
import { isAIFeaturesVisible } from "@/lib/ai/types";
import { useAccount } from "@/lib/auth";
import { tick } from "@/lib/haptics";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { getRunsSnapshot, useRunHistory, useRunResumeKey } from "@/lib/runs-store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import { getLatestToolRecord, getResumeEntry, splitToolsForProfile, type ToolDef } from "@/lib/tools";

export default function ToolsHome() {
  const { p, all } = useDay();
  const c = useThemeColors();
  const burntColor = useBurnt();
  const account = useAccount();
  const remainingToday = useRemainingToday();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

  const runs = useRunHistory();
  const resumeKey = useRunResumeKey();
  const { forYou, all: otherTools } = useMemo(() => splitToolsForProfile(p), [p]);
  const titleById = useMemo(() => new Map(all.map((a) => [a.id, a.title])), [all]);
  const resume = useMemo(() => getResumeEntry(p, titleById, getRunsSnapshot().activeRun), [resumeKey, p, titleById]);

  const renderRow = (tool: ToolDef) => {
    const record = getLatestToolRecord(tool.id, p, runs);
    return (
      <Pressable
        key={tool.id}
        accessibilityRole="button"
        accessibilityLabel={`${tool.name}${record ? `. ${record}` : `. ${tool.purpose}`}`}
        onPress={() => router.push(tool.route as never)}
        className="min-h-[56px] flex-row items-center gap-item px-inset py-item active:bg-secondary"
      >
        <View
          className="h-[38px] w-[38px] items-center justify-center rounded-[12px] bg-secondary"
        >
          <SymbolView {...symbolProps(tool.symbol, { android: tool.android as never })} size={19} tintColor={c.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <T weight="600">{tool.name}</T>
          {record ? (
            <T size={13} tone="muted" numberOfLines={1}>
              {record}
            </T>
          ) : null}
        </View>
        <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
      </Pressable>
    );
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="bg-background"
      contentContainerStyle={[
        readable,
        {
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: clearance + insets.bottom + 32,
        },
      ]}
    >
      {resume ? (
        <View className="mb-group rounded-card bg-card p-inset" style={{ gap: 10 }}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burntColor }}>
            IN PROGRESS
          </T>
          <View style={{ gap: 2 }}>
            <T size={22} display style={{ color: burntColor }}>
              {resume.title}
            </T>
            <T size={14} tone="muted">
              {resume.detail}
            </T>
          </View>
          <PrimaryButton label="Resume" icon="play.fill" onPress={() => router.push(resume.route as never)} />
        </View>
      ) : null}

      {forYou.length > 0 ? (
        <View className={resume ? undefined : "mt-2"}>
          <T size={15} tone="muted" style={{ marginBottom: 8, marginLeft: 16 }}>
            For you
          </T>
          <Group>{forYou.map(renderRow)}</Group>
        </View>
      ) : null}

      {otherTools.length > 0 ? (
        <View className={forYou.length > 0 ? "mt-group" : resume ? undefined : "mt-2"}>
          <T size={15} tone="muted" style={{ marginBottom: 8, marginLeft: 16 }}>
            All tools
          </T>
          <Group>{otherTools.map(renderRow)}</Group>
        </View>
      ) : null}

      {isAIFeaturesVisible() ? (
        <View className="mt-group">
          <View className="flex-row items-baseline justify-between" style={{ marginBottom: 8, paddingHorizontal: 16 }}>
            <T size={15} tone="muted">
              AI helper
            </T>
            {account.status === "signedIn" ? (
              <T size={12.5} tone="muted" tabular>
                {remainingToday} left today
              </T>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  tick();
                  router.push("/sign-in");
                }}
                hitSlop={6}
                className="active:opacity-70"
              >
                <T size={12.5} weight="600" tone="primary">
                  Sign in to run
                </T>
              </Pressable>
            )}
          </View>
          <Group>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Practice room. Rehearse a speech or interview in up to 5 turns."
              onPress={() => {
                tick();
                router.push("/ai/practice-room");
              }}
              className="min-h-[56px] flex-row items-center gap-item px-inset py-item active:bg-secondary"
            >
              <View className="h-[38px] w-[38px] items-center justify-center rounded-[12px] bg-secondary">
                <SymbolView {...symbolProps("bubble.left.and.bubble.right", { android: "forum" as never })} size={19} tintColor={c.primary} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <T weight="600">Practice room</T>
                <T size={13} tone="muted" numberOfLines={1}>
                  Speech or interview · up to 5 turns
                </T>
              </View>
              <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
            </Pressable>
          </Group>
        </View>
      ) : null}
    </ScrollView>
  );
}
