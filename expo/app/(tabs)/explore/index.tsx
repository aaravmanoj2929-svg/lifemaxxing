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
import { domains } from "@/lib/domains";
import { useDay } from "@/lib/hooks";
import { readable, useColumns } from "@/lib/layout";
import { domainOf } from "@/lib/store";
import { minutesText } from "@/lib/words";

type Filter = "all" | "quick" | "beginner" | "favourites" | "saved" | "mine";
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "quick", label: "10 min or less" },
  { id: "beginner", label: "Beginner" },
  { id: "favourites", label: "Favourites" },
  { id: "saved", label: "Saved for later" },
  { id: "mine", label: "My own" },
];

export default function Explore() {
  const d = useDay();
  const { p } = d;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const { columns, width: itemWidth } = useColumns(160);
  const searching = query.trim() !== "" || filter !== "all";

  const results = useMemo(() => {
    if (!searching) return [];
    const q = query.trim().toLowerCase();
    return d.all.filter((a) => {
      if (filter === "quick" && a.minutes > 10) return false;
      if (filter === "beginner" && !a.levels.includes("new")) return false;
      if (filter === "favourites" && !p.favourites.includes(a.id)) return false;
      if (filter === "saved" && !p.saved.includes(a.id)) return false;
      if (filter === "mine" && !a.custom) return false;
      if (!q) return true;
      const dom = domainOf(p, a.domain);
      return `${a.title} ${a.benefit} ${dom.name}`.toLowerCase().includes(q);
    });
  }, [d.all, filter, p, query, searching]);

  const surprise = () => {
    const pool = d.all.filter((a) => !p.dismissed.includes(a.id));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) router.push({ pathname: "/activity/[id]", params: { id: pick.id } });
  };

  const tiles = [...domains, ...p.customDomains.map((c) => domainOf(p, c.id))];
  const header = (
    <View>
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
            const acts = d.all.filter((a) => a.domain === dom.id);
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
      <HeaderActions actions={[{ icon: "shuffle", label: "Surprise me", onPress: surprise }]} />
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
