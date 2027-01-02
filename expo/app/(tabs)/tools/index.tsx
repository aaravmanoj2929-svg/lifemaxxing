import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useRemainingToday } from "@/lib/ai/client";
import {
  AI_STUDIO_CARDS,
  AI_STUDIO_FILTERS,
  type AIStudioCardDef,
  type AIStudioFilter,
  HERO_VISION_MODES,
} from "@/lib/ai/media";
import {
  addScanItem,
  clearDoneScanItems,
  deleteScanList,
  saveScanList,
  type SavedScanList,
  toggleScanItemDone,
  useSavedScans,
} from "@/lib/ai/scans-store";
import { AI_DAILY_LIMIT, isAIFeaturesVisible } from "@/lib/ai/types";
import { useAccount } from "@/lib/auth";
import { tick } from "@/lib/haptics";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { getRunsSnapshot, useRunHistory, useRunResumeKey } from "@/lib/runs-store";
import { newId } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import { getLatestToolRecord, getResumeEntry, splitToolsForProfile, type ToolDef } from "@/lib/tools";
import { possessiveLabel } from "@/lib/words";

/** Large editorial 4:3 showcase card used for Spotlight Camera cards and tablet grid. */
function FeaturedStudioCard({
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
        opacity: pressed ? 0.92 : 1,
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
        {card.tint ? (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: card.tint,
            }}
          />
        ) : null}
        <LinearGradient
          colors={["rgba(20, 13, 10, 0)", "rgba(20, 13, 10, 0.38)"]}
          style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 48 }}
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
            backgroundColor: card.kind === "camera" ? "rgba(143, 58, 11, 0.92)" : "rgba(38, 29, 24, 0.8)",
          }}
        >
          <SymbolView
            {...symbolProps(card.kind === "camera" ? "camera.fill" : (card.symbol as never), {
              android: (card.kind === "camera" ? "photo_camera" : card.android) as never,
            })}
            size={10.5}
            tintColor="#FFF8F0"
          />
          <T size={10.5} weight="700" style={{ color: "#FFF8F0", letterSpacing: 0.2 }}>
            {card.kindLabel}
          </T>
        </View>
        <View
          style={{
            position: "absolute",
            bottom: 8,
            right: 8,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: "rgba(255, 248, 240, 0.92)",
          }}
        >
          <T size={10.5} weight="700" style={{ color: "#3A2215" }}>
            {card.timeHint}
          </T>
        </View>
      </View>

      <View style={{ padding: 13, gap: 3 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 6 }}>
          <T size={17} display style={{ color: burnt, flex: 1 }} numberOfLines={1}>
            {card.title}
          </T>
          <SymbolView {...symbolProps("arrow.up.right")} size={13} tintColor={c.primary} />
        </View>
        <T size={12.5} tone="muted" numberOfLines={2} style={{ lineHeight: 17 }}>
          {card.subtitle}
        </T>
      </View>
    </Pressable>
  );
}

/** Sleek compact horizontal editorial card for fast scanning on phones. */
function CompactStudioRow({ card }: { card: AIStudioCardDef }) {
  const c = useThemeColors();
  const burnt = useBurnt();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.title}. ${card.subtitle}. ${card.timeHint}`}
      onPress={() => {
        tick();
        router.push(card.route as never);
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
        padding: 10,
        borderRadius: 18,
        backgroundColor: c.card,
        borderWidth: 1,
        borderColor: c.border,
        opacity: pressed ? 0.9 : 1,
        transform: [{ scale: pressed ? 0.99 : 1 }],
      })}
    >
      <View
        style={{
          width: 82,
          height: 76,
          borderRadius: 13,
          overflow: "hidden",
          backgroundColor: c.secondary,
          position: "relative",
        }}
      >
        <Image
          source={card.image}
          accessibilityIgnoresInvertColors
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
        />
        {card.tint ? (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: card.tint,
            }}
          />
        ) : null}
        <View
          style={{
            position: "absolute",
            top: 6,
            left: 6,
            width: 22,
            height: 22,
            borderRadius: 11,
            alignItems: "center",
            justifyContent: "center",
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
        </View>
      </View>

      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View className="flex-row items-center gap-2">
          <T size={17} display style={{ color: burnt, flexShrink: 1 }} numberOfLines={1}>
            {card.title}
          </T>
          <View
            style={{
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: c.secondary,
            }}
          >
            <T size={10.5} weight="600" tone="muted">
              {card.timeHint}
            </T>
          </View>
        </View>
        <T size={12.5} tone="muted" numberOfLines={2} style={{ lineHeight: 17 }}>
          {card.subtitle}
        </T>
      </View>

      <SymbolView
        {...symbolProps("chevron.right")}
        size={13}
        tintColor={c.mutedForeground}
        style={{ marginRight: 4 }}
      />
    </Pressable>
  );
}

/** Tactile 2-column classic offline tool tile with live record or concise description. */
function ClassicToolTile({
  tool,
  record,
  recommended,
  width,
}: {
  tool: ToolDef;
  record: string | null;
  recommended: boolean;
  width: `${number}%` | number;
}) {
  const c = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tool.name}${record ? `. ${record}` : `. ${tool.purpose}`}`}
      onPress={() => {
        tick();
        router.push(tool.route as never);
      }}
      style={({ pressed }) => ({
        width,
        minHeight: 120,
        borderRadius: 18,
        backgroundColor: c.card,
        borderWidth: 1,
        borderColor: c.border,
        padding: 14,
        justifyContent: "space-between",
        gap: 10,
        opacity: pressed ? 0.9 : 1,
        transform: [{ scale: pressed ? 0.985 : 1 }],
      })}
    >
      <View className="flex-row items-center justify-between">
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            backgroundColor: c.secondary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <SymbolView
            {...symbolProps(tool.symbol, { android: tool.android as never })}
            size={18}
            tintColor={c.primary}
          />
        </View>
        {recommended ? (
          <View
            style={{
              paddingHorizontal: 7,
              paddingVertical: 2.5,
              borderRadius: 999,
              backgroundColor: c.secondary,
            }}
          >
            <T size={10} weight="700" tone="primary" style={{ letterSpacing: 0.4 }}>
              FOR YOU
            </T>
          </View>
        ) : (
          <SymbolView {...symbolProps("chevron.right")} size={12} tintColor={c.mutedForeground} />
        )}
      </View>

      <View style={{ gap: 2 }}>
        <T size={15} weight="700" numberOfLines={1}>
          {tool.name}
        </T>
        <T
          size={12.5}
          tone={record ? "primary" : "muted"}
          weight={record ? "600" : "400"}
          numberOfLines={2}
          style={{ lineHeight: 16 }}
        >
          {record ?? tool.purpose}
        </T>
      </View>
    </Pressable>
  );
}

/** Interactive local checklist card inside Tools with progress bar, inline add, and clear done. */
function SavedScanCard({ list }: { list: SavedScanList }) {
  const c = useThemeColors();
  const burnt = useBurnt();
  const [expanded, setExpanded] = useState(list.items.length <= 4);
  const [adding, setAdding] = useState(false);
  const [newTask, setNewTask] = useState("");

  const doneCount = list.items.filter((i) => i.done).length;
  const totalCount = list.items.length;
  const progress = totalCount > 0 ? doneCount / totalCount : 0;
  const visibleItems = expanded ? list.items : list.items.slice(0, 4);
  const hiddenCount = totalCount - visibleItems.length;

  const submitItem = () => {
    const text = newTask.trim();
    if (!text) return;
    tick();
    addScanItem(list.id, { id: newId(), text, minutes: 5 });
    setNewTask("");
    setAdding(false);
    setExpanded(true);
  };

  const kindLabel =
    list.kind === "room-reset"
      ? "Room tidy"
      : list.kind === "manual"
        ? "Quick list"
        : "Scanned tasks";

  return (
    <View
      style={{
        borderRadius: 18,
        backgroundColor: c.card,
        borderWidth: 1,
        borderColor: c.border,
        padding: 15,
        gap: 11,
      }}
    >
      <View className="flex-row items-start justify-between" style={{ gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={17} display style={{ color: burnt }} numberOfLines={1}>
            {list.title}
          </T>
          <T size={12} tone="muted" tabular>
            {doneCount} of {totalCount} done · {kindLabel}
          </T>
        </View>
        <View className="flex-row items-center" style={{ gap: 4 }}>
          {doneCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Clear completed items from ${list.title}`}
              onPress={() => {
                tick();
                clearDoneScanItems(list.id);
              }}
              hitSlop={6}
              className="min-h-[32px] justify-center px-2 active:opacity-70"
            >
              <T size={12} weight="600" tone="primary">
                Clear done
              </T>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete ${list.title}`}
            onPress={() => {
              tick();
              deleteScanList(list.id);
            }}
            hitSlop={6}
            className="min-h-[32px] justify-center px-2 active:opacity-70"
          >
            <T size={12} tone="muted">
              Remove
            </T>
          </Pressable>
        </View>
      </View>

      {/* Progress bar */}
      <View
        style={{
          height: 5,
          borderRadius: 99,
          backgroundColor: c.secondary,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            height: "100%",
            width: `${Math.round(progress * 100)}%`,
            borderRadius: 99,
            backgroundColor: c.primary,
          }}
        />
      </View>

      {/* Checklist items */}
      <View style={{ gap: 4 }}>
        {visibleItems.map((item) => (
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
                opacity: item.done ? 0.55 : 1,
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

      {/* Expand/collapse + inline add item */}
      <View className="flex-row items-center justify-between" style={{ gap: 8, paddingTop: 2 }}>
        {hiddenCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setExpanded(true)}
            className="min-h-[32px] justify-center active:opacity-70"
          >
            <T size={12.5} weight="600" tone="primary">
              Show {hiddenCount} more
            </T>
          </Pressable>
        ) : totalCount > 4 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setExpanded(false)}
            className="min-h-[32px] justify-center active:opacity-70"
          >
            <T size={12.5} tone="muted">
              Collapse
            </T>
          </Pressable>
        ) : (
          <View />
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tick();
            setAdding((v) => !v);
          }}
          className="min-h-[32px] flex-row items-center gap-1 active:opacity-70"
        >
          <SymbolView {...symbolProps(adding ? "xmark" : "plus")} size={11.5} tintColor={c.primary} />
          <T size={12.5} weight="600" tone="primary">
            {adding ? "Cancel" : "Add item"}
          </T>
        </Pressable>
      </View>

      {adding ? (
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <TextInput
            accessibilityLabel={`Add item to ${list.title}`}
            value={newTask}
            onChangeText={setNewTask}
            onSubmitEditing={submitItem}
            returnKeyType="done"
            placeholder="Next quick step..."
            placeholderTextColor={c.mutedForeground}
            autoFocus
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: 11,
              paddingHorizontal: 12,
              backgroundColor: c.secondary,
              color: c.foreground,
              fontSize: 14,
            }}
          />
          <Pressable
            accessibilityRole="button"
            onPress={submitItem}
            disabled={!newTask.trim()}
            style={{
              minHeight: 40,
              paddingHorizontal: 14,
              borderRadius: 11,
              backgroundColor: c.primary,
              opacity: newTask.trim() ? 1 : 0.45,
              justifyContent: "center",
            }}
          >
            <T size={13} weight="700" tone="onPrimary">
              Add
            </T>
          </Pressable>
        </View>
      ) : null}
    </View>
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
  const [filter, setFilter] = useState<AIStudioFilter>("all");
  const [query, setQuery] = useState("");
  const [showNewList, setShowNewList] = useState(false);
  const [newListTitle, setNewListTitle] = useState("");
  const [newListTask, setNewListTask] = useState("");

  const heroMode = HERO_VISION_MODES[heroModeIdx] ?? HERO_VISION_MODES[0];
  const aiVisible = isAIFeaturesVisible();
  const isWide = screenWidth >= 600;
  const isTiny = screenWidth < 340;
  const runs = useRunHistory();
  const resumeKey = useRunResumeKey();
  const { forYou, all: otherTools } = useMemo(() => splitToolsForProfile(p), [p]);
  const forYouIds = useMemo(() => new Set(forYou.map((t) => t.id)), [forYou]);
  const titleById = useMemo(() => new Map(all.map((a) => [a.id, a.title])), [all]);
  const resume = useMemo(
    () => getResumeEntry(p, titleById, getRunsSnapshot().activeRun),
    [resumeKey, p, titleById],
  );

  const normQuery = query.trim().toLowerCase();

  const filteredAICards = useMemo(() => {
    return AI_STUDIO_CARDS.filter((card) => {
      if (filter !== "all" && card.category !== filter) return false;
      if (!normQuery) return true;
      return (
        card.title.toLowerCase().includes(normQuery) ||
        card.subtitle.toLowerCase().includes(normQuery) ||
        card.kindLabel.toLowerCase().includes(normQuery) ||
        card.category.includes(normQuery)
      );
    });
  }, [filter, normQuery]);

  const orderedClassicTools = useMemo(() => {
    const merged = [...forYou, ...otherTools];
    if (!normQuery) return merged;
    return merged.filter(
      (t) => t.name.toLowerCase().includes(normQuery) || t.purpose.toLowerCase().includes(normQuery),
    );
  }, [forYou, otherTools, normQuery]);

  const showSpotlightPair = filter === "all" && !normQuery && filteredAICards.length >= 2;
  const spotlightCards = showSpotlightPair ? filteredAICards.slice(0, 2) : [];
  const restAICards = showSpotlightPair ? filteredAICards.slice(2) : filteredAICards;

  const openHeroScanner = (launch: "camera" | "library" | "sample") => {
    tick();
    if (launch === "sample") {
      router.push({ pathname: heroMode.route as never, params: { sample: "1" } } as never);
      return;
    }
    router.push({ pathname: heroMode.route as never, params: { launch } } as never);
  };

  const handleCreateManualList = () => {
    const title = newListTitle.trim() || "Quick checklist";
    const first = newListTask.trim();
    tick();
    saveScanList({
      id: `manual-${newId()}`,
      kind: "manual",
      title,
      items: first ? [{ id: newId(), text: first, minutes: 5, done: false }] : [],
    });
    setNewListTitle("");
    setNewListTask("");
    setShowNewList(false);
  };

  const quotaFraction =
    account.status === "signedIn" ? Math.max(0, Math.min(1, remainingToday / AI_DAILY_LIMIT)) : 0;

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 16,
            paddingTop: 8,
            paddingBottom: clearance + insets.bottom + 36,
            gap: 22,
          },
        ]}
      >
        <View style={{ paddingHorizontal: 4, gap: 2 }}>
          <T size={24} display style={{ color: burntColor }}>
            {possessiveLabel(p.prefs.name, "studio", "Tools studio")}
          </T>
          <T size={13} tone="muted">
            Capture a space, clarify a thought, or settle into a quiet classic tool.
          </T>
        </View>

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
            <View style={{ width: "100%", minHeight: isWide ? 320 : 308, position: "relative" }}>
              <Image
                source={heroMode.image}
                accessibilityIgnoresInvertColors
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, width: "100%", height: "100%" }}
                resizeMode="cover"
              />
              <LinearGradient
                colors={[
                  "rgba(24, 15, 11, 0.24)",
                  "rgba(24, 15, 11, 0.56)",
                  "rgba(24, 15, 11, 0.92)",
                ]}
                locations={[0, 0.44, 1]}
                style={{
                  flex: 1,
                  paddingHorizontal: 18,
                  paddingTop: 16,
                  paddingBottom: 16,
                  justifyContent: "space-between",
                  gap: 16,
                }}
              >
                {/* Top status row */}
                <View className="flex-row items-center justify-between" style={{ gap: 10 }}>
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
                    <T size={10.5} weight="700" style={{ color: "#FFF6EC", letterSpacing: 1 }}>
                      AI CAMERA STUDIO
                    </T>
                  </View>

                  {account.status === "signedIn" ? (
                    <View style={{ alignItems: "flex-end", gap: 4 }}>
                      <T size={11.5} weight="600" tabular style={{ color: "rgba(255, 244, 230, 0.92)" }}>
                        {remainingToday} / {AI_DAILY_LIMIT} today
                      </T>
                      <View
                        style={{
                          width: 68,
                          height: 4,
                          borderRadius: 99,
                          backgroundColor: "rgba(255, 244, 230, 0.24)",
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            height: "100%",
                            width: `${Math.round(quotaFraction * 100)}%`,
                            borderRadius: 99,
                            backgroundColor: "#F6BE8F",
                          }}
                        />
                      </View>
                    </View>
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

                {/* Copy, mode selector, and actions */}
                <View style={{ gap: 11 }}>
                  <View style={{ gap: 4 }}>
                    <T size={27} display style={{ color: "#FFF9F2", lineHeight: 32 }}>
                      {heroMode.headline}
                    </T>
                    <T size={13.5} style={{ color: "rgba(255, 244, 230, 0.88)", lineHeight: 19 }}>
                      {heroMode.caption}
                    </T>
                  </View>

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
                            minHeight: 33,
                            paddingHorizontal: 12,
                            borderRadius: 999,
                            justifyContent: "center",
                            backgroundColor: active ? "#FFF6EC" : "rgba(255, 246, 236, 0.16)",
                            borderWidth: 1,
                            borderColor: active ? "#FFF6EC" : "rgba(255, 246, 236, 0.28)",
                          }}
                        >
                          <T size={12} weight="700" style={{ color: active ? "#2B180F" : "#FFF6EC" }}>
                            {mode.label}
                          </T>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View className="flex-row items-center" style={{ gap: 9 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Scan ${heroMode.label} with camera`}
                      onPress={() => openHeroScanner("camera")}
                      style={({ pressed }) => ({
                        flex: 1,
                        minHeight: 46,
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
                        minHeight: 46,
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

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Preview sample for ${heroMode.label}`}
                    onPress={() => openHeroScanner("sample")}
                    hitSlop={6}
                    style={{ alignSelf: "center", paddingTop: 1 }}
                    className="active:opacity-70"
                  >
                    <T
                      size={12.5}
                      weight="500"
                      style={{ color: "rgba(255, 240, 224, 0.85)", textDecorationLine: "underline" }}
                    >
                      Preview sample {heroMode.label.toLowerCase()}
                    </T>
                  </Pressable>
                </View>
              </LinearGradient>
            </View>
          </View>
        ) : null}

        {/* 2. Live Resume Banner (elevated right below hero when active) */}
        {resume ? (
          <View
            style={{
              borderRadius: 20,
              backgroundColor: c.card,
              borderWidth: 1,
              borderColor: c.primary,
              padding: 16,
              gap: 10,
            }}
          >
            <View className="flex-row items-center justify-between">
              <T size={11.5} weight="700" style={{ letterSpacing: 1.3, color: burntColor }}>
                IN PROGRESS
              </T>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: c.primary,
                }}
              />
            </View>
            <View style={{ gap: 2 }}>
              <T size={21} display style={{ color: burntColor }}>
                {resume.title}
              </T>
              <T size={13.5} tone="muted">
                {resume.detail}
              </T>
            </View>
            <PrimaryButton label="Resume" icon="play.fill" onPress={() => router.push(resume.route as never)} />
          </View>
        ) : null}

        {/* 3. Instant 1-tap quick actions strip (zero setup / works offline) */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            {
              label: "2-min reset",
              symbol: "wind" as const,
              android: "air",
              onPress: () => router.push("/tools/reset" as never),
            },
            {
              label: "Focus 25m",
              symbol: "timer" as const,
              android: "timer",
              onPress: () => router.push("/tools/study" as never),
            },
            {
              label: showNewList ? "Close list" : "Quick list",
              symbol: (showNewList ? "xmark" : "plus.circle") as "xmark" | "plus.circle",
              android: showNewList ? "close" : "add_circle",
              onPress: () => setShowNewList((v) => !v),
            },
          ].map((action) => (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              onPress={() => {
                tick();
                action.onPress();
              }}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 58,
                borderRadius: 16,
                backgroundColor: c.card,
                borderWidth: 1,
                borderColor: c.border,
                alignItems: "center",
                justifyContent: "center",
                gap: 4,
                paddingHorizontal: 6,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <SymbolView
                {...symbolProps(action.symbol, { android: action.android as never })}
                size={17}
                tintColor={c.primary}
              />
              <T size={12} weight="600" numberOfLines={1}>
                {action.label}
              </T>
            </Pressable>
          ))}
        </View>

        {/* Inline quick list creator */}
        {showNewList ? (
          <View
            style={{
              borderRadius: 18,
              backgroundColor: c.card,
              borderWidth: 1,
              borderColor: c.primary,
              padding: 15,
              gap: 10,
            }}
          >
            <T size={15} weight="700" style={{ color: burntColor }}>
              New quick checklist
            </T>
            <TextInput
              accessibilityLabel="Checklist title"
              value={newListTitle}
              onChangeText={setNewListTitle}
              placeholder="List name (e.g. Afternoon errands)"
              placeholderTextColor={c.mutedForeground}
              style={{
                minHeight: 44,
                borderRadius: 12,
                paddingHorizontal: 13,
                backgroundColor: c.secondary,
                color: c.foreground,
                fontSize: 15,
              }}
            />
            <TextInput
              accessibilityLabel="First item"
              value={newListTask}
              onChangeText={setNewListTask}
              onSubmitEditing={handleCreateManualList}
              placeholder="Optional first item"
              placeholderTextColor={c.mutedForeground}
              style={{
                minHeight: 44,
                borderRadius: 12,
                paddingHorizontal: 13,
                backgroundColor: c.secondary,
                color: c.foreground,
                fontSize: 15,
              }}
            />
            <PrimaryButton label="Save list in Tools" onPress={handleCreateManualList} />
          </View>
        ) : null}

        {/* 4. Saved Scans & Checklists Hub */}
        {savedScans.length > 0 ? (
          <View style={{ gap: 10 }}>
            <View className="flex-row items-baseline justify-between" style={{ paddingHorizontal: 4 }}>
              <T size={13} weight="700" style={{ letterSpacing: 1.2, color: burntColor }}>
                ACTIVE LISTS
              </T>
              <T size={12.5} tone="muted" tabular>
                {savedScans.length} {savedScans.length === 1 ? "list" : "lists"}
              </T>
            </View>
            {savedScans.map((list) => (
              <SavedScanCard key={list.id} list={list} />
            ))}
          </View>
        ) : null}

        {/* 5. Filterable, Searchable AI Studio Gallery */}
        {aiVisible ? (
          <View style={{ gap: 12 }}>
            <View style={{ gap: 2, paddingHorizontal: 4 }}>
              <T size={24} display style={{ color: burntColor }}>
                AI Studio
              </T>
              <T size={13} tone="muted">
                Camera vision and smart helpers — you approve every step.
              </T>
            </View>

            {/* Compact search bar */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 44,
                borderRadius: 14,
                backgroundColor: c.card,
                borderWidth: 1,
                borderColor: c.border,
                paddingHorizontal: 12,
              }}
            >
              <SymbolView {...symbolProps("magnifyingglass")} size={15} tintColor={c.mutedForeground} />
              <TextInput
                accessibilityLabel="Search tools"
                value={query}
                onChangeText={setQuery}
                placeholder="Search AI and classic tools..."
                placeholderTextColor={c.mutedForeground}
                style={{
                  flex: 1,
                  color: c.foreground,
                  fontSize: 14.5,
                  paddingVertical: 8,
                }}
              />
              {query ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => setQuery("")}
                  hitSlop={8}
                >
                  <SymbolView {...symbolProps("xmark.circle.fill")} size={16} tintColor={c.mutedForeground} />
                </Pressable>
              ) : null}
            </View>

            {/* Segmented filter rail */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 7, paddingRight: 4 }}
            >
              {AI_STUDIO_FILTERS.map((f) => {
                const active = f.id === filter;
                return (
                  <Pressable
                    key={f.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      tick();
                      setFilter(f.id);
                    }}
                    style={{
                      minHeight: 35,
                      paddingHorizontal: 14,
                      borderRadius: 999,
                      justifyContent: "center",
                      backgroundColor: active ? c.primary : c.secondary,
                      borderWidth: 1,
                      borderColor: active ? c.primary : c.border,
                    }}
                  >
                    <T size={13} weight="600" tone={active ? "onPrimary" : "default"}>
                      {f.label}
                    </T>
                  </Pressable>
                );
              })}
            </ScrollView>

            {filteredAICards.length === 0 ? (
              <View
                style={{
                  borderRadius: 18,
                  backgroundColor: c.card,
                  borderWidth: 1,
                  borderColor: c.border,
                  padding: 18,
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <T size={14} weight="600">
                  No AI tools match “{query.trim() || filter}”
                </T>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    tick();
                    setFilter("all");
                    setQuery("");
                  }}
                >
                  <T size={13} weight="600" tone="primary">
                    Show all tools
                  </T>
                </Pressable>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {/* Spotlight 2-column camera pair */}
                {spotlightCards.length === 2 ? (
                  <View
                    style={{
                      flexDirection: isTiny ? "column" : "row",
                      gap: 10,
                      justifyContent: "space-between",
                    }}
                  >
                    {spotlightCards.map((card) => (
                      <FeaturedStudioCard
                        key={card.id}
                        card={card}
                        width={isTiny ? "100%" : "48.6%"}
                      />
                    ))}
                  </View>
                ) : null}

                {/* Remaining tools: balanced 2-col photo grid on tablets, sleek editorial rows on phones */}
                {isWide ? (
                  <View
                    style={{
                      flexDirection: "row",
                      flexWrap: "wrap",
                      gap: 12,
                      justifyContent: "space-between",
                    }}
                  >
                    {restAICards.map((card) => (
                      <FeaturedStudioCard key={card.id} card={card} width="48.8%" />
                    ))}
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    {restAICards.map((card) => (
                      <CompactStudioRow key={card.id} card={card} />
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
        ) : null}

        {/* 6. Classic Offline Tools (Upgraded 2-column tactile grid) */}
        {orderedClassicTools.length > 0 ? (
          <View style={{ gap: 12 }}>
            <View className="flex-row items-baseline justify-between" style={{ paddingHorizontal: 4 }}>
              <View style={{ gap: 2 }}>
                <T size={22} display style={{ color: burntColor }}>
                  Classic tools
                </T>
                <T size={13} tone="muted">
                  Offline timers, logs, and trackers with zero account needed.
                </T>
              </View>
            </View>

            <View
              style={{
                flexDirection: isTiny ? "column" : "row",
                flexWrap: "wrap",
                gap: 10,
                justifyContent: "space-between",
              }}
            >
              {orderedClassicTools.map((tool) => (
                <ClassicToolTile
                  key={tool.id}
                  tool={tool}
                  record={getLatestToolRecord(tool.id, p, runs)}
                  recommended={forYouIds.has(tool.id)}
                  width={isTiny ? "100%" : "48.6%"}
                />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
      <Wash behind />
    </View>
  );
}
