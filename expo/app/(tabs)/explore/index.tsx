import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useNow } from "@/components/native/useNow";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions } from "@/components/native";
import { Chip, DomainArt, Group } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { T } from "@/components/T";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { getActivityGuide, getAreaGuide } from "@/lib/activity-guide";
import { domains } from "@/lib/domains";
import { isActivityRelevant } from "@/lib/engine";
import {
  QUICK_TIME_OPTIONS,
  getRecentTryAgain,
  getRelevantCollections,
  getShortTrueReason,
  type QuickTimeOption,
} from "@/lib/explore-features";
import { tick } from "@/lib/haptics";
import { useDay } from "@/lib/hooks";
import { readable, useColumns } from "@/lib/layout";
import {
  dismissActivity,
  domainOf,
  markMoreLikeThis,
  markTooHard,
  resetExploreFeedback,
  restoreDismissed,
  restoreExploreFeedback,
  restoreTooHard,
  setPrefs,
  startSession,
  unmarkMoreLikeThis,
} from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import type { Activity } from "@/lib/types";
import { minutesText } from "@/lib/words";

type Filter = "all" | "quick" | "study" | "focus" | "saved" | "mine";
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "For you" },
  { id: "quick", label: "Quick ≤10 min" },
  { id: "study", label: "Study" },
  { id: "focus", label: "Focus" },
  { id: "saved", label: "Saved" },
  { id: "mine", label: "My own" },
];

// Stable list callbacks avoid recreating row renderers on every screen update.
const activityKey = (activity: Activity) => activity.id;
const ActivitySeparator = () => <View className="ml-[88px] h-hairline bg-border" />;
const renderActivity = ({ item }: { item: Activity }) => (
  <View className="px-margin">
    <QuestRow activity={item} picture note={getActivityGuide(item).whatYouDo} />
  </View>
);

export default function Explore() {
  const d = useDay();
  const hour = useNow("hour").getHours();
  const toast = useToast();
  const burnt = useBurnt();
  const c = useThemeColors();
  const { p } = d;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [maxMinutes, setMaxMinutes] = useState<QuickTimeOption | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showTip, setShowTip] = useState(false);
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem("lifemaxxing.explore.tip.v1")
      .then((seen) => {
        if (active && !seen) setShowTip(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const dismissTip = () => {
    tick();
    setShowTip(false);
    AsyncStorage.setItem("lifemaxxing.explore.tip.v1", "1").catch(() => {});
  };
  const { columns, width: itemWidth } = useColumns(160);
  const searching = query.trim() !== "" || filter !== "all";
  const moreLikeThis = p.moreLikeThis ?? [];
  const tooHard = p.tooHard ?? [];
  const feedbackCount = p.dismissed.length + moreLikeThis.length + tooHard.length;
  const blockedIds = useMemo(
    () => new Set([...p.dismissed, ...(p.tooHard ?? [])]),
    [p.dismissed, p.tooHard],
  );
  const doneIds = useMemo(() => new Set(p.completions.map((x) => x.activityId)), [p.completions]);

  const visible = useMemo(() => d.all.filter((a) => isActivityRelevant(a, p.prefs)), [d.all, p.prefs]);

  const timeMatchCount = useMemo(
    () => (maxMinutes ? d.ranked.filter((r) => r.activity.minutes <= maxMinutes).length : d.ranked.length),
    [d.ranked, maxMinutes],
  );

  const picks = useMemo(() => {
    const base = maxMinutes ? d.ranked.filter((r) => r.activity.minutes <= maxMinutes) : d.ranked;
    return base.slice(0, maxMinutes ? 5 : 3);
  }, [d.ranked, maxMinutes]);

  const collections = useMemo(
    () =>
      getRelevantCollections({
        activities: visible,
        prefs: p.prefs,
        goals: p.goals,
        exams: p.exams,
        today: d.today,
        hour,
        blockedIds,
      }),
    [blockedIds, d.today, hour, p.exams, p.goals, p.prefs, visible],
  );

  const tryAgain = useMemo(
    () => getRecentTryAgain(visible, p.completions, blockedIds, 4),
    [blockedIds, p.completions, visible],
  );

  const activeFilterLabel = filter !== "all" ? filters.find((f) => f.id === filter)?.label : undefined;

  const activitiesByDomain = useMemo(() => {
    const groups = new Map<string, Activity[]>();
    for (const activity of visible) {
      const group = groups.get(activity.domain);
      if (group) group.push(activity);
      else groups.set(activity.domain, [activity]);
    }
    return groups;
  }, [visible]);

  const results = useMemo(() => {
    if (!searching) return [];
    const q = query.trim().toLowerCase();
    return visible.filter((a) => {
      if (maxMinutes && a.minutes > maxMinutes) return false;
      if (filter === "quick" && a.minutes > 10) return false;
      if (filter === "study" && a.domain !== "academics") return false;
      if (filter === "focus" && a.domain !== "focus") return false;
      if (filter === "saved" && !p.saved.includes(a.id)) return false;
      if (filter === "mine" && !a.custom) return false;
      if (!q) return true;
      const dom = domainOf(p, a.domain);
      const guide = getActivityGuide(a);
      return `${a.title} ${a.benefit} ${guide.whatYouDo} ${dom.name}`.toLowerCase().includes(q);
    });
  }, [filter, maxMinutes, p, query, searching, visible]);

  const surprise = () => {
    const pool = visible.filter((a) => !blockedIds.has(a.id) && (!maxMinutes || a.minutes <= maxMinutes));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) router.push({ pathname: "/activity/[id]", params: { id: pick.id } });
  };

  const startActivity = (activity: Activity) => {
    startSession(activity.id);
    router.push({ pathname: "/activity/[id]", params: { id: activity.id } });
  };

  const handleMoreLikeThis = (activity: Activity) => {
    const liked = moreLikeThis.includes(activity.id);
    setOpenMenuId(null);
    if (liked) {
      unmarkMoreLikeThis(activity.id);
      toast.show({
        message: `Cleared preference for ${activity.title}`,
        action: { label: "Undo", onPress: () => markMoreLikeThis(activity.id) },
      });
    } else {
      markMoreLikeThis(activity.id);
      toast.show({
        message: `Showing more like ${activity.title}`,
        action: { label: "Undo", onPress: () => unmarkMoreLikeThis(activity.id) },
      });
    }
  };

  const handleNotForMe = (activity: Activity) => {
    setOpenMenuId(null);
    dismissActivity(activity.id);
    toast.show({
      message: `Hid ${activity.title}`,
      action: { label: "Undo", onPress: () => restoreDismissed(activity.id) },
    });
  };

  const handleTooHard = (activity: Activity) => {
    setOpenMenuId(null);
    markTooHard(activity.id);
    toast.show({
      message: `Marked ${activity.title} as too hard`,
      action: { label: "Undo", onPress: () => restoreTooHard(activity.id) },
    });
  };

  const renderRecRow = (activity: Activity, reason: string) => {
    const menuOpen = openMenuId === activity.id;
    const liked = moreLikeThis.includes(activity.id);
    return (
      <View key={activity.id} className="px-inset py-item" style={{ gap: 8 }}>
        <View className="flex-row items-center" style={{ gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: "/activity/[id]", params: { id: activity.id } })}
            style={{ flex: 1, minWidth: 0, gap: 2 }}
            className="active:opacity-70"
          >
            <View className="flex-row items-baseline justify-between" style={{ gap: 8 }}>
              <T weight="600" style={{ flex: 1 }}>{activity.title}</T>
              <T size={13} tone="muted" tabular>{minutesText(activity.minutes)}</T>
            </View>
            <T size={13} tone="muted" numberOfLines={2}>
              {reason}
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Start ${activity.title}`}
            onPress={() => startActivity(activity)}
            className="min-h-[40px] justify-center rounded-control bg-primary px-3 active:opacity-80"
          >
            <T size={13} weight="600" tone="onPrimary">Start</T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`More options for ${activity.title}`}
            accessibilityState={{ expanded: menuOpen }}
            onPress={() => setOpenMenuId(menuOpen ? null : activity.id)}
            className="h-[40px] w-[36px] items-center justify-center rounded-control bg-secondary active:opacity-70"
          >
            <SymbolView {...symbolProps("ellipsis")} size={16} tintColor={c.foreground} />
          </Pressable>
        </View>
        {menuOpen ? (
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            <Chip
              label={liked ? "Liked" : "More like this"}
              selected={liked}
              onPress={() => handleMoreLikeThis(activity)}
            />
            <Chip label="Not for me" onPress={() => handleNotForMe(activity)} />
            <Chip label="Too hard" onPress={() => handleTooHard(activity)} />
          </View>
        ) : null}
      </View>
    );
  };

  const tiles = [...domains, ...p.customDomains.map((c) => domainOf(p, c.id))];
  const ready = d.ranked[0]?.activity;
  const header = (
    <View style={{ gap: 18 }}>
      {/* Dismissible first-visit cue card */}
      {!searching && showTip ? (
        <View
          className="mx-margin flex-row items-start rounded-card bg-card p-inset"
          style={{ gap: 10, borderWidth: 0.5, borderColor: c.border }}
        >
          <SymbolView {...symbolProps("lightbulb")} size={18} tintColor={c.primary} style={{ marginTop: 2 }} />
          <View style={{ flex: 1, gap: 3 }}>
            <T size={14} weight="600">Shape your picks as you go</T>
            <T size={13} tone="muted">
              Tap the menu on any step for More like this, Not for me, or Too hard. Every activity also opens with a worked example.
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss tip"
            onPress={dismissTip}
            hitSlop={8}
            className="min-h-[36px] justify-center rounded-control bg-secondary px-3 active:opacity-70"
          >
            <T size={12.5} weight="600">Got it</T>
          </Pressable>
        </View>
      ) : null}

      {/* I've got 5 / 15 / 30 minutes quick selector */}
      {!searching ? (
        <View className="px-margin" style={{ gap: 8 }}>
          <View className="flex-row items-baseline justify-between" style={{ gap: 8 }}>
            <T size={13} weight="600" tone="muted">
              I&apos;ve got…
            </T>
            {maxMinutes ? (
              <T size={12.5} tone="muted" tabular>
                {timeMatchCount} {timeMatchCount === 1 ? "step fits" : "steps fit"} in {maxMinutes} min
              </T>
            ) : null}
          </View>
          <View className="flex-row flex-wrap" style={{ gap: 8 }}>
            {QUICK_TIME_OPTIONS.map((mins) => (
              <Chip
                key={mins}
                label={`${mins} min`}
                selected={maxMinutes === mins}
                onPress={() => {
                  tick();
                  setMaxMinutes((prev) => (prev === mins ? null : mins));
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {/* Picked for you first — with Start button, one short true reason, and More feedback */}
      {!searching && picks.length > 0 ? (
        <View className="px-margin" style={{ gap: 10 }}>
          <T size={20} display accessibilityRole="header" style={{ color: burnt }}>
            {maxMinutes ? `Fits in ${maxMinutes} minutes` : "Picked for you"}
          </T>
          <Group>
            {picks.map((pick) =>
              renderRecRow(
                pick.activity,
                getShortTrueReason(pick, p.prefs, (id) => domainOf(p, id).short, {
                  moreLikeThisIds: moreLikeThis,
                  doneIds,
                  maxMinutes: maxMinutes ?? undefined,
                }),
              ),
            )}
          </Group>
        </View>
      ) : !searching && maxMinutes ? (
        <View className="mx-margin rounded-card bg-card p-inset" style={{ gap: 8 }}>
          <T weight="600">Nothing fits under {maxMinutes} minutes yet</T>
          <T size={14} tone="muted">Try a longer slot or reset hidden items inside Filters.</T>
        </View>
      ) : !searching && ready ? (
        <Pressable
          onPress={() => router.push({ pathname: "/activity/[id]", params: { id: ready.id } })}
          className="mx-margin rounded-card bg-primary p-inset active:opacity-85"
        >
          <T size={13} tone="onPrimary">READY TO DO NOW</T>
          <T size={22} weight="600" tone="onPrimary" style={{ marginTop: 4 }}>{ready.title}</T>
          <T size={15} tone="onPrimary" style={{ opacity: 0.85 }}>{minutesText(ready.minutes)} · {getActivityGuide(ready).whatYouDo}</T>
        </Pressable>
      ) : null}

      {/* Relevant collections: Exam week, Wind down, Get moving (only shown when relevant) */}
      {!searching && !maxMinutes && collections.length > 0 ? (
        <View className="px-margin" style={{ gap: 14 }}>
          {collections.map((col) => (
            <View key={col.id} style={{ gap: 8 }}>
              <View style={{ gap: 2 }}>
                <T size={18} display style={{ color: burnt }}>
                  {col.title}
                </T>
                <T size={13} tone="muted">
                  {col.subtitle}
                </T>
              </View>
              <Group>
                {col.activities.map((a) => renderRecRow(a, getActivityGuide(a).whatYouDo))}
              </Group>
            </View>
          ))}
        </View>
      ) : null}

      {/* Try again for recently completed tasks */}
      {!searching && !maxMinutes && tryAgain.length > 0 ? (
        <View className="px-margin" style={{ gap: 8 }}>
          <T size={18} display style={{ color: burnt }}>
            Try again
          </T>
          <Group>
            {tryAgain.map((a) => renderRecRow(a, "One you completed recently."))}
          </Group>
        </View>
      ) : null}

      {/* One button for search and all filters */}
      <View className="px-margin" style={{ gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: filtersOpen }}
          onPress={() => setFiltersOpen((open) => !open)}
          className="min-h-[48px] flex-row items-center justify-between rounded-card bg-card px-inset active:opacity-75"
        >
          <View className="flex-row items-center" style={{ gap: 10 }}>
            <SymbolView {...symbolProps("slider.horizontal.3")} size={18} tintColor={c.primary} />
            <T weight="600">
              {activeFilterLabel
                ? `Filters · ${activeFilterLabel}`
                : p.prefs.showAllActivities
                  ? "Filters · All areas"
                  : "Filters"}
            </T>
          </View>
          <SymbolView
            {...symbolProps(filtersOpen ? "chevron.up" : "chevron.down")}
            size={14}
            tintColor={c.mutedForeground}
          />
        </Pressable>

        {filtersOpen ? (
          <View className="rounded-card bg-card p-inset" style={{ gap: 12 }}>
            <Input
              accessibilityLabel="Search activities"
              placeholder="Search activities"
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              clearButtonMode="while-editing"
              className="bg-secondary"
            />
            <View className="flex-row" style={{ gap: 8 }}>
              <Chip label="For you" selected={!p.prefs.showAllActivities} onPress={() => setPrefs({ showAllActivities: false })} />
              <Chip label="Show all areas" selected={p.prefs.showAllActivities} onPress={() => setPrefs({ showAllActivities: true })} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
              {filters.map((f) => (
                <Chip key={f.id} label={f.label} selected={filter === f.id} onPress={() => setFilter(f.id)} />
              ))}
            </ScrollView>
            {feedbackCount > 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const prev = resetExploreFeedback();
                  toast.show({
                    message: "Explore preferences reset",
                    action: { label: "Undo", onPress: () => restoreExploreFeedback(prev) },
                  });
                }}
                className="min-h-[44px] items-center justify-center rounded-control bg-secondary px-inset active:opacity-70"
              >
                <T size={14} weight="600">
                  Reset feedback ({feedbackCount})
                </T>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {searching ? (
        <T size={15} tone="muted" style={{ paddingHorizontal: 20, marginBottom: -8 }}>
          {results.length} {results.length === 1 ? "activity" : "activities"}
        </T>
      ) : (
        <View className="flex-row flex-wrap px-margin" style={{ gap: 12, rowGap: 20, marginTop: 4 }}>
          {tiles.map((dom) => {
            const acts = activitiesByDomain.get(dom.id) ?? [];
            const areaGuide = getAreaGuide(dom, acts);
            const chosen = p.prefs.domains.includes(dom.id);
            return (
              <Pressable
                key={dom.id}
                accessibilityRole="button"
                accessibilityLabel={`${dom.name}. ${areaGuide.helpsWith} Example: ${areaGuide.example}`}
                onPress={() => router.push({ pathname: "/domain/[id]", params: { id: dom.id } })}
                style={{ width: itemWidth, gap: 8 }}
                className="active:opacity-70"
              >
                <DomainArt domain={dom} style={{ width: itemWidth, height: itemWidth * (columns > 2 ? 0.8 : 1) }} />
                <View style={{ gap: 3 }}>
                  <T weight="600">
                    {dom.short}{chosen ? " · Yours" : ""}
                  </T>
                  <T size={13} tone="muted">
                    {areaGuide.helpsWith}
                  </T>
                  <T size={12} tone="muted" numberOfLines={2}>
                    Example: {areaGuide.example}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"} className="bg-background">
      <HeaderActions
        actions={[
          { icon: "plus", label: "Add activity", onPress: () => router.push("/add") },
          { icon: "shuffle", label: "Surprise me", onPress: surprise },
        ]}
      />
      <FlatList
        data={results}
        keyExtractor={activityKey}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        ListEmptyComponent={
          searching ? (
            <View className="px-margin pt-group" style={{ gap: 12 }}>
              <T tone="muted">Nothing matches yet. Try another word, or add your own activity.</T>
              <View className="flex-row">
                <Chip label="Add your own" icon="plus" onPress={() => router.push("/add")} />
              </View>
            </View>
          ) : undefined
        }
        ItemSeparatorComponent={ActivitySeparator}
        renderItem={renderActivity}
        contentContainerStyle={[readable, { paddingTop: 8, paddingBottom: clearance + insets.bottom + 32 }]}
      />
    </KeyboardAvoidingView>
  );
}
