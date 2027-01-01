import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions } from "@/components/native";
import { Chip, DomainArt } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { T } from "@/components/T";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { domains } from "@/lib/domains";
import { useDay } from "@/lib/hooks";
import { readable, useColumns } from "@/lib/layout";
import { dismissActivity, domainOf, restoreDismissed, setPrefs } from "@/lib/store";
import { isActivityRelevant } from "@/lib/engine";
import { useBurnt } from "@/lib/theme";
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

export default function Explore() {
  const d = useDay();
  const toast = useToast();
  const burnt = useBurnt();
  const { p } = d;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { columns, width: itemWidth } = useColumns(160);
  const searching = query.trim() !== "" || filter !== "all";
  const visible = useMemo(() => d.all.filter((a) => isActivityRelevant(a, p.prefs)), [d.all, p.prefs]);
  const picks = useMemo(() => d.ranked.slice(0, 3), [d.ranked]);

  const results = useMemo(() => {
    if (!searching) return [];
    const q = query.trim().toLowerCase();
    return visible.filter((a) => {
      if (filter === "quick" && a.minutes > 10) return false;
      if (filter === "study" && a.domain !== "academics") return false;
      if (filter === "focus" && a.domain !== "focus") return false;
      if (filter === "saved" && !p.saved.includes(a.id)) return false;
      if (filter === "mine" && !a.custom) return false;
      if (!q) return true;
      const dom = domainOf(p, a.domain);
      return `${a.title} ${a.benefit} ${dom.name}`.toLowerCase().includes(q);
    });
  }, [filter, p, query, searching, visible]);

  const surprise = () => {
    const pool = visible.filter((a) => !p.dismissed.includes(a.id));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) router.push({ pathname: "/activity/[id]", params: { id: pick.id } });
  };

  const tiles = [...domains, ...p.customDomains.map((c) => domainOf(p, c.id))];
  const ready = d.ranked[0]?.activity;
  const header = (
    <View>
      <View className="px-margin" style={{ gap: 6, marginBottom: 12 }}>
        <T size={28} display accessibilityRole="header">Explore what fits.</T>
        <T tone="muted">{p.prefs.lifeStage === "school" || p.prefs.lifeStage === "university" ? "Study, focus, rest, and small wins for your actual week." : "Find one useful thing to do next."}</T>
        <View className="flex-row" style={{ gap: 8, marginTop: 6 }}>
          <Chip label="For you" selected={!p.prefs.showAllActivities} onPress={() => setPrefs({ showAllActivities: false })} />
          <Chip label="Show all areas" selected={p.prefs.showAllActivities} onPress={() => setPrefs({ showAllActivities: true })} />
        </View>
      </View>
      {!searching && picks.length > 0 ? (
        <View className="mx-margin mb-inset" style={{ gap: 10 }}>
          <T size={20} display accessibilityRole="header" style={{ color: burnt }}>
            Picked for you
          </T>
          {picks.map((pick) => (
            <View
              key={pick.activity.id}
              className="rounded-card bg-card p-inset"
              style={{ gap: 8 }}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/activity/[id]", params: { id: pick.activity.id } })}
                style={{ gap: 3 }}
              >
                <T size={18} weight="600">
                  {pick.activity.title}
                </T>
                <T size={14} tone="muted">
                  {minutesText(pick.activity.minutes)} · {pick.reason}
                </T>
              </Pressable>
              <View className="flex-row" style={{ gap: 8 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/activity/[id]", params: { id: pick.activity.id } })}
                  className="min-h-[40px] justify-center rounded-control bg-secondary px-3 active:opacity-75"
                >
                  <T size={13} weight="600">Open</T>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    dismissActivity(pick.activity.id);
                    toast.show({
                      message: `Hid ${pick.activity.title}`,
                      action: {
                        label: "Undo",
                        onPress: () => restoreDismissed(pick.activity.id),
                      },
                    });
                  }}
                  className="min-h-[40px] justify-center rounded-control px-3 active:opacity-60"
                >
                  <T size={13} tone="muted">Not for me</T>
                </Pressable>
              </View>
            </View>
          ))}
        </View>
      ) : !searching && ready ? (
        <Pressable onPress={() => router.push({ pathname: "/activity/[id]", params: { id: ready.id } })} className="mx-margin mb-inset rounded-card bg-primary p-inset active:opacity-85">
          <T size={13} tone="onPrimary">READY TO DO NOW</T>
          <T size={22} weight="600" tone="onPrimary" style={{ marginTop: 4 }}>{ready.title}</T>
          <T size={15} tone="onPrimary" style={{ opacity: 0.82 }}>{minutesText(ready.minutes)} · {ready.benefit}</T>
        </Pressable>
      ) : null}
      <View className="px-margin">
        <Input accessibilityLabel="Search activities" placeholder="Search activities" value={query} onChangeText={setQuery} returnKeyType="search" clearButtonMode="while-editing" className="bg-card" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, paddingVertical: 12 }} keyboardShouldPersistTaps="handled">
        {filters.map((f) => (
          <Chip key={f.id} label={f.label} selected={filter === f.id} onPress={() => setFilter(f.id)} />
        ))}
      </ScrollView>
      {searching ? (
        <T size={15} tone="muted" style={{ paddingHorizontal: 20, paddingBottom: 4 }}>
          {results.length} {results.length === 1 ? "activity" : "activities"}
        </T>
      ) : (
        <View className="flex-row flex-wrap px-margin" style={{ gap: 12, rowGap: 20 }}>
          {tiles.map((dom) => {
            const acts = visible.filter((a) => a.domain === dom.id);
            const mins = acts.map((a) => a.minutes);
            const chosen = p.prefs.domains.includes(dom.id);
            return (
              <Pressable
                key={dom.id}
                accessibilityRole="button"
                accessibilityLabel={`${dom.name}${chosen ? ", one of your areas" : ""}`}
                onPress={() => router.push({ pathname: "/domain/[id]", params: { id: dom.id } })}
                style={{ width: itemWidth, gap: 8 }}
                className="active:opacity-70"
              >
                <DomainArt domain={dom} style={{ width: itemWidth, height: itemWidth * (columns > 2 ? 0.8 : 1) }} />
                <View style={{ gap: 2 }}>
                  <T weight="600">{dom.short}</T>
                  <T size={13} tone="muted">{dom.blurb}</T>
                  <T size={13} tone={chosen ? "primary" : "muted"} weight={chosen ? "600" : "400"}>
                    {chosen ? "Yours · " : ""}{acts.length ? `${acts.length} activities, ${minutesText(Math.min(...mins))} to ${minutesText(Math.max(...mins))}` : "Add your own activities"}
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
        keyExtractor={(a) => a.id}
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
        ItemSeparatorComponent={() => <View className="ml-[88px] h-hairline bg-border" />}
        renderItem={({ item }) => (
          <View className="px-margin">
            <QuestRow activity={item} picture />
          </View>
        )}
        contentContainerStyle={[readable, { paddingTop: 8, paddingBottom: clearance + insets.bottom + 32 }]}
      />
    </KeyboardAvoidingView>
  );
}
