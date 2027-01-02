import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Group, PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useRemainingToday } from "@/lib/ai/client";
import { AI_STUDIO_CARDS, type AIStudioCardDef, HERO_VISION_MODES } from "@/lib/ai/media";
import { deleteScanList, toggleScanItemDone, useSavedScans } from "@/lib/ai/scans-store";
import { isAIFeaturesVisible } from "@/lib/ai/types";
import { useAccount } from "@/lib/auth";
import { tick } from "@/lib/haptics";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { getRunsSnapshot, useRunHistory, useRunResumeKey } from "@/lib/runs-store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import { getLatestToolRecord, getResumeEntry, splitToolsForProfile, type ToolDef } from "@/lib/tools";

function StudioCard({
  card,
  width,
}: {
  card: AIStudioCardDef;
  width: `${number}%` | number;
}) {
  const c = useThemeColors();
  const burnt = useBurnt();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.title}. ${card.subtitle}`}
      onPress={() => {
        tick();
        router.push(card.route as never);
      }}
      style={({ pressed }) => ({
        width,
        borderRadius: 20,
        backgroundColor: c.card,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: c.border,
        opacity: pressed ? 0.9 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
      })}
    >
      <View style={{ position: "relative", width: "100%", aspectRatio: 4 / 3, backgroundColor: c.secondary }}>
        <Image
          source={card.image}
          accessibilityIgnoresInvertColors
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
        />
        <LinearGradient
          colors={["rgba(20, 13, 10, 0)", "rgba(20, 13, 10, 0.32)"]}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 52 }}
        />
        <View
          style={{
            position: "absolute",
            top: 10,
            left: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingHorizontal: 9,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: card.kind === "camera" ? "rgba(143, 58, 11, 0.92)" : "rgba(38, 29, 24, 0.78)",
          }}
        >
          <SymbolView
            {...symbolProps(card.kind === "camera" ? "camera.fill" : (card.symbol as never), {
              android: (card.kind === "camera" ? "photo_camera" : card.android) as never,
            })}
            size={11}
            tintColor="#FFF8F0"
          />
          <T size={11} weight="700" style={{ color: "#FFF8F0", letterSpacing: 0.2 }}>
            {card.kindLabel}
          </T>
        </View>
      </View>

      <View style={{ padding: 14, gap: 4 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
          <T size={18} display style={{ color: burnt, flex: 1 }} numberOfLines={1}>
            {card.title}
          </T>
          <SymbolView {...symbolProps("arrow.up.right")} size={14} tintColor={c.primary} />
        </View>
        <T size={13} tone="muted" numberOfLines={2} style={{ lineHeight: 18 }}>
          {card.subtitle}
        </T>
      </View>
    </Pressable>
  );
}

export default function ToolsHome() {
  const { p, all } = useDay();
  const c = useThemeColors();
  const burntColor = useBurnt();
  const account = useAccount();
  const remainingToday = useRemainingToday();
  const savedScans = useSavedScans();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { width: screenWidth } = useWindowDimensions();

  const [heroModeIdx, setHeroModeIdx] = useState(0);
  const heroMode = HERO_VISION_MODES[heroModeIdx] ?? HERO_VISION_MODES[0];

  const aiVisible = isAIFeaturesVisible();
  const twoCol = screenWidth >= 600;
  const runs = useRunHistory();
  const resumeKey = useRunResumeKey();
  const { forYou, all: otherTools } = useMemo(() => splitToolsForProfile(p), [p]);
  const titleById = useMemo(() => new Map(all.map((a) => [a.id, a.title])), [all]);
  const resume = useMemo(
    () => getResumeEntry(p, titleById, getRunsSnapshot().activeRun),
    [resumeKey, p, titleById],
  );

  const openHeroScanner = (launch: "camera" | "library") => {
    tick();
    router.push({ pathname: heroMode.route as never, params: { launch } } as never);
  };

  const renderClassicRow = (tool: ToolDef) => {
    const record = getLatestToolRecord(tool.id, p, runs);
    return (
      <Pressable
        key={tool.id}
        accessibilityRole="button"
        accessibilityLabel={`${tool.name}${record ? `. ${record}` : `. ${tool.purpose}`}`}
        onPress={() => router.push(tool.route as never)}
        className="min-h-[56px] flex-row items-center gap-item px-inset py-item active:bg-secondary"
      >
        <View className="h-[38px] w-[38px] items-center justify-center rounded-[12px] bg-secondary">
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
    <View className="flex-1 bg-background">
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: clearance + insets.bottom + 36,
            gap: 24,
          },
        ]}
      >
        {/* 1. Featured Camera Scanner Hero Card */}
        {aiVisible ? (
          <View
            style={{
              borderRadius: 24,
              overflow: "hidden",
              backgroundColor: "#241914",
              borderWidth: 1,
              borderColor: c.border,
            }}
          >
            <View style={{ width: "100%", minHeight: twoCol ? 320 : 300, position: "relative" }}>
              <Image
                source={heroMode.image}
                accessibilityIgnoresInvertColors
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }}
                resizeMode="cover"
              />
              <LinearGradient
                colors={[
                  "rgba(24, 15, 11, 0.22)",
                  "rgba(24, 15, 11, 0.56)",
                  "rgba(24, 15, 11, 0.90)",
                ]}
                locations={[0, 0.45, 1]}
                style={{
                  flex: 1,
                  paddingHorizontal: 18,
                  paddingTop: 16,
                  paddingBottom: 18,
                  justifyContent: "space-between",
                  gap: 16,
                }}
              >
                {/* Top badge + quota row */}
                <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 999,
                      backgroundColor: "rgba(255, 246, 236, 0.18)",
                      borderWidth: 1,
                      borderColor: "rgba(255, 246, 236, 0.28)",
                    }}
                  >
                    <SymbolView {...symbolProps("camera.viewfinder")} size={12} tintColor="#FFF6EC" />
                    <T size={11} weight="700" style={{ color: "#FFF6EC", letterSpacing: 1 }}>
                      AI CAMERA STUDIO
                    </T>
                  </View>

                  {account.status === "signedIn" ? (
                    <T size={12} weight="600" tabular style={{ color: "rgba(255, 244, 230, 0.9)" }}>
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
                    >
                      <T size={12} weight="700" style={{ color: "#FFE0C2", textDecorationLine: "underline" }}>
                        Sign in to run
                      </T>
                    </Pressable>
                  )}
                </View>

                {/* Copy, quick mode selector, and primary camera CTAs */}
                <View style={{ gap: 12 }}>
                  <View style={{ gap: 4 }}>
                    <T size={28} display style={{ color: "#FFF9F2", lineHeight: 33 }}>
                      {heroMode.headline}
                    </T>
                    <T size={14} style={{ color: "rgba(255, 244, 230, 0.88)", lineHeight: 20 }}>
                      {heroMode.caption}
                    </T>
                  </View>

                  {/* Mode pills */}
                  <View className="flex-row flex-wrap" style={{ gap: 6 }}>
                    {HERO_VISION_MODES.map((mode, idx) => {
                      const active = idx === heroModeIdx;
                      return (
                        <Pressable
                          key={mode.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            tick();
                            setHeroModeIdx(idx);
                          }}
                          style={{
                            minHeight: 34,
                            paddingHorizontal: 12,
                            borderRadius: 999,
                            justifyContent: "center",
                            backgroundColor: active ? "#FFF6EC" : "rgba(255, 246, 236, 0.16)",
                            borderWidth: 1,
                            borderColor: active ? "#FFF6EC" : "rgba(255, 246, 236, 0.28)",
                          }}
                        >
                          <T
                            size={12.5}
                            weight="700"
                            style={{ color: active ? "#2B180F" : "#FFF6EC" }}
                          >
                            {mode.label}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>

                  {/* Camera CTA row */}
                  <View className="flex-row items-center" style={{ gap: 10 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Scan ${heroMode.label} with camera`}
                      onPress={() => openHeroScanner("camera")}
                      style={({ pressed }) => ({
                        flex: 1,
                        minHeight: 48,
                        borderRadius: 14,
                        backgroundColor: c.primary,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        paddingHorizontal: 14,
                        opacity: pressed ? 0.88 : 1,
                      })}
                    >
                      <SymbolView {...symbolProps("camera.fill")} size={16} tintColor={c.primaryForeground} />
                      <T size={15} weight="700" tone="onPrimary">
                        Scan with camera
                      </T>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Choose photo for ${heroMode.label}`}
                      onPress={() => openHeroScanner("library")}
                      style={({ pressed }) => ({
                        minHeight: 48,
                        borderRadius: 14,
                        paddingHorizontal: 14,
                        backgroundColor: "rgba(255, 246, 236, 0.18)",
                        borderWidth: 1,
                        borderColor: "rgba(255, 246, 236, 0.34)",
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        opacity: pressed ? 0.8 : 1,
                      })}
                    >
                      <SymbolView {...symbolProps("photo")} size={15} tintColor="#FFF6EC" />
                      <T size={13.5} weight="600" style={{ color: "#FFF6EC" }}>
                        Photo
                      </T>
                    </Pressable>
                  </View>
                </View>
              </LinearGradient>
            </View>
          </View>
        ) : null}

        {/* 2. Saved local camera checklists (strictly inside Tools) */}
        {savedScans.length > 0 ? (
          <View style={{ gap: 10 }}>
            <View className="flex-row items-baseline justify-between" style={{ paddingHorizontal: 4 }}>
              <T size={13} weight="700" style={{ letterSpacing: 1.2, color: burntColor }}>
                SAVED SCANS
              </T>
              <T size={12.5} tone="muted" tabular>
                {savedScans.length} {savedScans.length === 1 ? "list" : "lists"}
              </T>
            </View>

            {savedScans.map((list) => {
              const doneCount = list.items.filter((i) => i.done).length;
              return (
                <View
                  key={list.id}
                  style={{
                    borderRadius: 18,
                    backgroundColor: c.card,
                    borderWidth: 1,
                    borderColor: c.border,
                    padding: 15,
                    gap: 10,
                  }}
                >
                  <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <T size={17} display style={{ color: burntColor }} numberOfLines={1}>
                        {list.title}
                      </T>
                      <T size={12} tone="muted" tabular>
                        {doneCount} of {list.items.length} done · {list.kind === "room-reset" ? "Room tidy" : "Scanned tasks"}
                      </T>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${list.title}`}
                      onPress={() => {
                        tick();
                        deleteScanList(list.id);
                      }}
                      hitSlop={8}
                      className="min-h-[34px] justify-center px-2 active:opacity-70"
                    >
                      <T size={12.5} tone="muted">
                        Remove
                      </T>
                    </Pressable>
                  </View>

                  <View style={{ gap: 6 }}>
                    {list.items.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: item.done }}
                        onPress={() => {
                          tick();
                          toggleScanItemDone(list.id, item.id);
                        }}
                        className="min-h-[38px] flex-row items-center gap-3 active:opacity-75"
                      >
                        <View
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 6,
                            borderWidth: 1.5,
                            borderColor: item.done ? c.primary : c.mutedForeground,
                            backgroundColor: item.done ? c.primary : "transparent",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {item.done ? (
                            <T size={11} weight="700" tone="onPrimary">
                              ✓
                            </T>
                          ) : null}
                        </View>
                        <T
                          size={14}
                          style={{
                            flex: 1,
                            textDecorationLine: item.done ? "line-through" : "none",
                            opacity: item.done ? 0.58 : 1,
                          }}
                        >
                          {item.text}
                        </T>
                        <T size={12} tone="muted" tabular>
                          {item.minutes}m
                        </T>
                      </Pressable>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}

        {/* 3. Full AI Studio Gallery */}
        {aiVisible ? (
          <View style={{ gap: 12 }}>
            <View className="flex-row items-baseline justify-between" style={{ paddingHorizontal: 4 }}>
              <View style={{ gap: 2 }}>
                <T size={22} display style={{ color: burntColor }}>
                  AI Studio
                </T>
                <T size={13} tone="muted">
                  Camera vision and smart helpers — you approve every step.
                </T>
              </View>
            </View>

            <View
              style={{
                flexDirection: twoCol ? "row" : "column",
                flexWrap: twoCol ? "wrap" : "nowrap",
                gap: 12,
                justifyContent: "space-between",
              }}
            >
              {AI_STUDIO_CARDS.map((card) => (
                <StudioCard
                  key={card.id}
                  card={card}
                  width={twoCol ? "48.8%" : "100%"}
                />
              ))}
            </View>
          </View>
        ) : null}

        {/* 4. Classic Tools cleanly arranged below */}
        <View style={{ gap: 16 }}>
          <View style={{ gap: 2, paddingHorizontal: 4 }}>
            <T size={20} display style={{ color: burntColor }}>
              Classic tools
            </T>
            <T size={13} tone="muted">
              Offline timers, logs, and trackers with zero account needed.
            </T>
          </View>

          {resume ? (
            <View className="rounded-card bg-card p-inset" style={{ gap: 10 }}>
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
            <View>
              <T size={14} tone="muted" style={{ marginBottom: 8, marginLeft: 16 }}>
                For you
              </T>
              <Group>{forYou.map(renderClassicRow)}</Group>
            </View>
          ) : null}

          {otherTools.length > 0 ? (
            <View>
              <T size={14} tone="muted" style={{ marginBottom: 8, marginLeft: 16 }}>
                All tools
              </T>
              <Group>{otherTools.map(renderClassicRow)}</Group>
            </View>
          ) : null}
        </View>
      </ScrollView>
      <Wash behind />
    </View>
  );
}
