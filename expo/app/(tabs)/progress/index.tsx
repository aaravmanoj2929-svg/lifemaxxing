import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Meter } from "@/components/native";
import { PrimaryButton, SectionTitle } from "@/components/parts";
import { T } from "@/components/T";
import { MonthGrid, type DayMark } from "@/components/ui/MonthGrid";
import { Week } from "@/components/Week";
import { keyToDate, milestones, skillStep } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { domainOf } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { minutesText } from "@/lib/words";

export default function Progress() {
  const d = useDay();
  const { p, today } = d;
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const data = p.prefs.density === "data";

  const marks = useMemo(() => {
    const per = new Map<string, number>();
    for (const x of p.completions) per.set(x.date, (per.get(x.date) ?? 0) + x.minutes);
    const out: Record<string, DayMark> = {};
    for (const [k, m] of per) out[k] = { level: m >= 45 ? 3 : m >= 20 ? 2 : 1, label: `${m} minutes` };
    return out;
  }, [p.completions]);
  const ms = milestones(p.completions, p.reviews.length, today);
  const recent = [...p.completions].sort((a, b) => b.at - a.at).slice(0, 8);
  const areas = [...new Set([...p.prefs.domains, ...p.completions.map((x) => x.domain)])];
  const totalMinutes = p.completions.reduce((s, x) => s + x.minutes, 0);

  if (!p.completions.length) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerStyle={[readable, { padding: 20, gap: 12 }]}>
        <T size={22} display>Your progress starts with one thing</T>
        <T tone="muted">Finish any activity and this page shows your week, your areas and your milestones.</T>
        <PrimaryButton label="See today" onPress={() => router.push("/today")} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 8, paddingBottom: clearance + insets.bottom + 32 }]}>
      <Week stats={d.stats} today={today} target={p.prefs.sessionsPerWeek} density={p.prefs.density} height={132} />

      <View className="mt-group" style={{ gap: 12 }}>
        <SectionTitle>{`Level ${d.level.level}`}</SectionTitle>
        <Meter label={`Toward level ${d.level.level + 1}`} value={d.level.into} max={d.level.span} valueText={`${d.level.into} of ${d.level.span} XP`} />
        <T size={15} tone="muted">
          {p.completions.length} activities and {minutesText(totalMinutes)} so far.
          {p.prefs.streaks && d.run > 0 ? ` ${d.run} active ${d.run === 1 ? "day" : "days"} in your current run, rest days included.` : ""}
        </T>
        <Pressable accessibilityRole="button" onPress={() => router.push("/review")} className="min-h-[52px] flex-row items-center justify-between rounded-card bg-card px-inset active:opacity-70">
          <View style={{ flex: 1, paddingVertical: 12 }}>
            <T weight="600">Weekly review</T>
            <T size={13} tone="muted">{p.reviews.length ? `Last done ${keyToDate(p.reviews[p.reviews.length - 1].date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : "Look back and set up next week"}</T>
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
        </Pressable>
      </View>

      <View className="mt-group">
        <SectionTitle>Skill paths</SectionTitle>
        {areas.map((id, i) => {
          const count = p.completions.filter((x) => x.domain === id).length;
          const s = skillStep(count);
          return (
            <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${domainOf(p, id).short}: ${s.name}, ${count} sessions`} onPress={() => router.push({ pathname: "/domain/[id]", params: { id } })} className="active:opacity-60">
              {i > 0 ? <View className="h-hairline bg-border" /> : null}
              <View className="min-h-[60px] flex-row items-center gap-item py-item">
                <View style={{ flex: 1, gap: 2 }}>
                  <T>{domainOf(p, id).short}</T>
                  <T size={13} tone="muted">{s.name}{data ? ` · ${count} sessions` : ""}{s.toNext && data ? ` · ${s.toNext} to next` : ""}</T>
                </View>
                <View className="flex-row items-center" style={{ gap: 4 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <View key={n} style={{ width: 18, height: 6, borderRadius: 3, backgroundColor: n <= s.step ? c.primary : c.secondary }} />
                  ))}
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View className="mt-group">
        <SectionTitle>Active days</SectionTitle>
        <MonthGrid marks={marks} tint={c.primary} onTint={c.primaryForeground} today={keyToDate(today)} />
      </View>

      <View className="mt-group">
        <SectionTitle>Milestones</SectionTitle>
        <View className="flex-row flex-wrap" style={{ gap: 12 }}>
          {ms.map((m) => (
            <View key={m.id} accessible accessibilityLabel={`${m.title}. ${m.detail}. ${m.earned ? "Reached" : "Not yet"}`} style={{ width: "47%", flexGrow: 1, gap: 6, opacity: m.earned ? 1 : 0.55 }} className="rounded-card bg-card p-inset">
              <SymbolView {...symbolProps(m.symbol as never)} size={24} tintColor={m.earned ? c.primary : c.mutedForeground} />
              <T size={15} weight="600">{m.title}</T>
              <T size={13} tone="muted">{m.earned ? "Reached" : m.detail}</T>
            </View>
          ))}
        </View>
      </View>

      <View className="mt-group">
        <SectionTitle>Recently done</SectionTitle>
        {recent.map((x, i) => (
          <View key={x.id}>
            {i > 0 ? <View className="h-hairline bg-border" /> : null}
            <View className="min-h-[52px] flex-row items-center gap-item py-stack">
              <View style={{ flex: 1, gap: 2 }}>
                <T>{x.title}</T>
                <T size={13} tone="muted">{x.date === today ? "Today" : keyToDate(x.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {domainOf(p, x.domain).short}</T>
              </View>
              <T size={15} tone="muted" tabular>{data ? `${x.minutes} min · +${x.xp}` : minutesText(x.minutes)}</T>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
