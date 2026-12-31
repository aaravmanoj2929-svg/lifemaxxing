import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { ProgressRing } from "@/components/native";
import { SectionTitle } from "@/components/parts";
import { RitualLauncher } from "@/components/RitualLauncher";
import { PressScale } from "@/components/PressScale";
import { Input } from "@/components/ui/Input";
import { T } from "@/components/T";
import { MonthGrid, type DayMark } from "@/components/ui/MonthGrid";
import { Week } from "@/components/Week";
import { keyToDate, milestones, skillStep, weekKeys } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { useReduceMotion } from "@/lib/motion";
import { readable } from "@/lib/layout";
import { addHealthLog, domainOf } from "@/lib/store";
import { formatActivityCsv, formatActivityJson } from "@/lib/activity-export";
import { downloadActivityFile } from "@/lib/activity-download";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { Wash } from "@/components/Wash";
import { minutesText } from "@/lib/words";
import type { HealthLogKind } from "@/lib/types";
import { useToast } from "@/components/ui/Toast";

function SpringLevelBar({ value, max, color }: { value: number; max: number; color: string }) {
  const reduce = useReduceMotion();
  const progress = useSharedValue(0);
  const target = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

  useEffect(() => {
    progress.value = reduce ? target : withSpring(target, { dampingRatio: 1, duration: 420 });
  }, [progress, reduce, target]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      style={{ height: 10, borderRadius: 5, backgroundColor: "rgba(0,0,0,0.10)", overflow: "hidden" }}
    >
      <Animated.View style={[{ height: 10, borderRadius: 5, backgroundColor: color }, fill]} />
    </View>
  );
}

export default function Progress() {
  const d = useDay();
  const { p, today } = d;
  const c = useThemeColors();
  const toast = useToast();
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
  const [logOpen, setLogOpen] = useState(false);
  const [logKind, setLogKind] = useState<HealthLogKind>("movement");
  const [logMinutes, setLogMinutes] = useState("20");
  const [logNote, setLogNote] = useState("");
  const [exporting, setExporting] = useState(false);

  const saveLog = () => {
    const minutes = Math.max(1, Number(logMinutes) || 1);
    addHealthLog({ kind: logKind, minutes, date: today, note: logNote.trim() || undefined });
    setLogOpen(false);
    setLogNote("");
  };
  const exportData = async (format: "csv" | "json") => {
    setExporting(true);
    try {
      const body = format === "csv" ? formatActivityCsv(p.completions, p.healthLogs ?? []) : formatActivityJson(p.completions, p.healthLogs ?? []);
      const filename = `lifemaxxing-activity.${format}`;
      await downloadActivityFile(body, format);
      toast.show({ message: `${filename} is ready to share.` });
    } catch {
      toast.show({ message: "The export could not be created. Your data is still saved on this device." });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <Wash />
      <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: "transparent" }} contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 8, paddingBottom: clearance + insets.bottom + 32 }]}>
      <Week stats={d.stats} today={today} target={p.prefs.sessionsPerWeek} density={p.prefs.density} height={132} />

      <View className="mt-inset" style={{ gap: 12 }}>
        <SectionTitle>{`Level ${d.level.level}`}</SectionTitle>
        <SpringLevelBar value={d.level.into} max={d.level.span} color={c.primary} />
        <T size={15} tone="muted">
          {p.completions.length} activities and {minutesText(totalMinutes)} so far.
          {p.prefs.streaks && d.run > 0 ? ` ${d.run} active ${d.run === 1 ? "day" : "days"} in your current run, rest days included.` : ""}
        </T>
      </View>

      <View className="px-margin">
        <RitualLauncher activity={d.next} returnTo="progress" />
      </View>

      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 16 }}>
        <SectionTitle>Momentum</SectionTitle>
        <View className="flex-row items-center" style={{ gap: 18 }}>
          <ProgressRing progress={d.level.into / Math.max(1, d.level.span)} size={132} label={String(d.level.into)} caption={"of " + d.level.span + " XP"} next="Start" color={c.primary} />
          <View style={{ flex: 1, gap: 6 }}>
            <T size={22} display>Level {d.level.level}</T>
            <T tone="muted">Done: {p.completions.length} activities · {minutesText(totalMinutes)}</T>
            <T size={15} tone="muted">Next: {d.level.span - d.level.into} XP to level {d.level.level + 1}.</T>
          </View>
        </View>
      </View>

      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 16 }}>
        <SectionTitle>Utility tools</SectionTitle>
        <View className="flex-row" style={{ gap: 8 }}>
          <Pressable onPress={() => setLogOpen(true)} className="min-h-[48px] flex-1 justify-center rounded-control bg-secondary px-inset active:opacity-70"><T weight="600">Log health / activity</T></Pressable>
          <Pressable onPress={() => exportData("csv")} disabled={exporting} className="min-h-[48px] justify-center rounded-control bg-secondary px-inset active:opacity-70"><T weight="600">{exporting ? "Exporting…" : "Export CSV"}</T></Pressable>
        </View>
        <Pressable onPress={() => exportData("json")} disabled={exporting} className="min-h-[44px] justify-center active:opacity-70"><T tone="primary" weight="600">Export JSON</T></Pressable>
      </View>

      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 16 }}>
        <SectionTitle>Health & activity trend</SectionTitle>
        <T size={15} tone="muted">Your local logs and completed activities, by day.</T>
        {p.completions.length || (p.healthLogs ?? []).length ? <View className="flex-row items-end" style={{ height: 116, gap: 8 }}>
          {weekKeys(today).map((key) => {
            const minutes = p.completions.filter((x) => x.date === key).reduce((sum, x) => sum + x.minutes, 0) + (p.healthLogs ?? []).filter((x) => x.date === key).reduce((sum, x) => sum + (x.minutes ?? 0), 0);
            return <View key={key} accessible accessibilityLabel={key + ": " + minutes + " minutes"} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6 }}><View style={{ width: "100%", minHeight: 6, height: Math.max(6, Math.min(92, minutes * 2)), borderRadius: 8, backgroundColor: c.primary, opacity: 0.78 }} /><T size={12} tone="muted">{key.slice(5)}</T></View>;
          })}
        </View> : <T size={15} tone="muted">Your week will take shape here when you log an activity or finish a session.</T>}
      </View>

      <View className="mt-group">
        <SectionTitle>Weekly review</SectionTitle>
        <Pressable accessibilityRole="button" onPress={() => router.push("/review")} className="min-h-[52px] flex-row items-center justify-between rounded-card bg-card px-inset active:opacity-70">
          <View style={{ flex: 1, paddingVertical: 12 }}>
            <T weight="600">Review your week</T>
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
        <SectionTitle>Session slips</SectionTitle>
        {p.sessionSlips.length ? (
          [...p.sessionSlips].sort((a, b) => b.at - a.at).slice(0, 6).map((slip) => (
            <PressScale key={slip.id} accessibilityRole="button" accessibilityLabel={`Open Session Slip for ${slip.title}`} onPress={() => router.push({ pathname: "/ritual", params: { slipId: slip.id, from: "progress" } })} className="mb-stack rounded-card bg-card p-inset">
              <T size={13} tone="muted" tabular caps>{keyToDate(slip.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {slip.areaName}</T>
              <T size={18} weight="600" style={{ marginTop: 4 }}>{slip.title}</T>
              <T size={14} tone="muted">{slip.durationMinutes ? minutesText(slip.durationMinutes) : "Under a minute"} stayed</T>
              {slip.reflection ? <T size={15} serif style={{ marginTop: 8 }}>{slip.reflection}</T> : null}
              <T size={15} serif italic tone="muted" style={{ marginTop: 6 }}>{slip.signoff}</T>
            </PressScale>
          ))
        ) : (
          <T size={15} tone="muted">Your saved Quiet Desk endings will be kept here by day.</T>
        )}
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
      <Modal visible={logOpen} transparent animationType="slide" onRequestClose={() => setLogOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.34)" }}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ maxHeight: "92%" }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end" }}>
          <View className="rounded-card bg-card p-inset" style={{ gap: 12, paddingBottom: insets.bottom + 20 }}>
            <T size={22} display>Log something real.</T>
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {(["movement", "sleep", "water", "break", "study"] as HealthLogKind[]).map((kind) => (
                <Pressable key={kind} onPress={() => setLogKind(kind)} className={"min-h-[44px] rounded-full px-inset justify-center " + (logKind === kind ? "bg-primary" : "bg-secondary")}>
                  <T weight="600" tone={logKind === kind ? "onPrimary" : "default"}>{kind[0].toUpperCase() + kind.slice(1)}</T>
                </Pressable>
              ))}
            </View>
            <Input accessibilityLabel="Minutes" value={logMinutes} onChangeText={setLogMinutes} keyboardType="number-pad" placeholder="Minutes" placeholderTextColor={c.mutedForeground} className="min-h-[52px] bg-secondary" />
            <Input accessibilityLabel="Optional note" value={logNote} onChangeText={setLogNote} placeholder="Optional note" placeholderTextColor={c.mutedForeground} className="min-h-[52px] bg-secondary" />
            <View className="flex-row" style={{ gap: 8 }}>
              <View style={{ flex: 1 }}><Pressable onPress={() => setLogOpen(false)} className="min-h-[52px] justify-center rounded-control bg-secondary px-inset"><T weight="600">Cancel</T></Pressable></View>
              <View style={{ flex: 1 }}><Pressable onPress={saveLog} className="min-h-[52px] justify-center rounded-control bg-primary px-inset"><T weight="600" tone="onPrimary">Save log</T></Pressable></View>
            </View>
          </View>
          </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </>
  );
}
