import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Meter, ProgressRing } from "@/components/native";
import { SectionTitle } from "@/components/parts";
import { T } from "@/components/T";
import { MonthGrid, type DayMark } from "@/components/ui/MonthGrid";
import { Week } from "@/components/Week";
import { keyToDate, milestones, skillStep, weekKeys } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { addHealthLog, domainOf, logFocusBlock } from "@/lib/store";
import { formatActivityCsv, formatActivityJson } from "@/lib/activity-export";
import { formatCents, monthlySpendingTotals, savingsProgress } from "@/lib/money";
import { formatDistanceLabel, formatElapsed } from "@/lib/run-math";
import { useRunsState } from "@/lib/runs-store";
import { formatSleepDuration } from "@/lib/sleep";
import * as FileSystem from "expo-file-system/legacy";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import { minutesText } from "@/lib/words";
import type { HealthLogKind } from "@/lib/types";

export default function Progress() {
  const d = useDay();
  const { p, today } = d;
  const c = useThemeColors();
  const burnt = useBurnt();
  const { runs } = useRunsState();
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
  const [pomodoroSeconds, setPomodoroSeconds] = useState(25 * 60);
  const [pomodoroRunning, setPomodoroRunning] = useState(false);
  const [pomodoroSessions, setPomodoroSessions] = useState(0);
  const [logOpen, setLogOpen] = useState(false);
  const [logKind, setLogKind] = useState<HealthLogKind>("movement");
  const [logMinutes, setLogMinutes] = useState("20");
  const [logNote, setLogNote] = useState("");
  const [exporting, setExporting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    if (!pomodoroRunning) return;
    const timer = setInterval(() => setPomodoroSeconds((value) => {
      if (value <= 1) {
        setPomodoroRunning(false);
        setPomodoroSessions((count) => count + 1);
        return 25 * 60;
      }
      return value - 1;
    }), 1000);
    return () => clearInterval(timer);
  }, [pomodoroRunning]);

  const timerLabel = String(Math.floor(pomodoroSeconds / 60)).padStart(2, "0") + ":" + String(pomodoroSeconds % 60).padStart(2, "0");
  const saveLog = () => {
    const minutes = Math.max(1, Number(logMinutes) || 1);
    addHealthLog({ kind: logKind, minutes, date: today, note: logNote.trim() || undefined });
    setLogOpen(false);
    setLogNote("");
  };
  const exportData = (format: "csv" | "json") => {
    const runExport = async (includeRoutes: boolean) => {
      setExporting(true);
      try {
        const opts = { runs, includeRoutes };
        const body =
          format === "csv"
            ? formatActivityCsv(p.completions, p.healthLogs ?? [], opts)
            : formatActivityJson(p.completions, p.healthLogs ?? [], opts);
        const uri = (FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? "") + "lifemaxxing-activity." + format;
        await FileSystem.writeAsStringAsync(uri, body, { encoding: FileSystem.EncodingType.UTF8 });
        Alert.alert(
          "Export ready",
          `Saved locally as lifemaxxing-activity.${format}${includeRoutes ? " (with routes)" : " (without GPS routes)"}.`,
        );
      } catch {
        Alert.alert("Export unavailable", "Your data is still stored locally on this device.");
      } finally {
        setExporting(false);
      }
    };

    if (runs.length > 0) {
      Alert.alert("Include GPS routes?", "Routes stay off exports unless you choose to include them.", [
        { text: "Exclude routes", onPress: () => void runExport(false) },
        { text: "Include routes", onPress: () => void runExport(true) },
        { text: "Cancel", style: "cancel" },
      ]);
    } else {
      void runExport(false);
    }
  };

  const thisWeekKeys = new Set(weekKeys(today));
  const weekCompletions = p.completions.filter((x) => thisWeekKeys.has(x.date));
  const weekActiveMinutes = weekCompletions.reduce((sum, x) => sum + x.minutes, 0);
  const weekRestDays = 7 - new Set(weekCompletions.map((x) => x.date)).size;

  const studyLogs = p.completions.filter((x) => x.domain === "academics" || x.source?.kind === "study");
  const sleepEntries = p.sleepEntries ?? [];
  const spendingEntries = p.spendingEntries ?? [];
  const monthSpending = monthlySpendingTotals(spendingEntries, today.slice(0, 7));
  const savings = p.savingsGoal ?? null;

  return (
    <>
      <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 8, paddingBottom: clearance + insets.bottom + 32 }]}>
      <View className="mb-inset rounded-card bg-card p-inset" style={{ gap: 6 }}>
        <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
          THIS WEEK
        </T>
        <T size={22} display style={{ color: burnt }}>
          {weekCompletions.length} {weekCompletions.length === 1 ? "completion" : "completions"} · {minutesText(weekActiveMinutes)}
        </T>
        <T size={14} tone="muted">
          {weekRestDays} rest {weekRestDays === 1 ? "day" : "days"} this week. No rankings, no comparisons.
        </T>
      </View>

      <Week stats={d.stats} today={today} target={p.prefs.sessionsPerWeek} density={p.prefs.density} height={132} />

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: detailsOpen }}
        onPress={() => setDetailsOpen((open) => !open)}
        className="mt-group min-h-[52px] flex-row items-center justify-between rounded-card bg-card px-inset active:opacity-75"
      >
        <T weight="600">{detailsOpen ? "Hide details" : "Show details"}</T>
        <SymbolView
          {...symbolProps(detailsOpen ? "chevron.up" : "chevron.down")}
          size={15}
          tintColor={c.mutedForeground}
        />
      </Pressable>

      {detailsOpen ? (
      <>
      {/* Conditional tool record sections — rendered strictly when real records exist */}
      {runs.length > 0 ? (
        <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 6 }}>
          <T size={20} display style={{ color: burnt }}>
            Runs
          </T>
          <T size={15} weight="600" tabular>
            {runs.length} {runs.length === 1 ? "run" : "runs"} · {formatDistanceLabel(runs.reduce((s, r) => s + r.metres, 0))} total
          </T>
          <T size={13} tone="muted">
            Latest: {formatDistanceLabel(runs[0].metres)} in {formatElapsed(runs[0].activeMs)}
          </T>
        </View>
      ) : null}

      {(studyLogs.length > 0 || (p.exams?.length ?? 0) > 0) ? (
        <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 6 }}>
          <T size={20} display style={{ color: burnt }}>
            Study
          </T>
          <T size={15} weight="600" tabular>
            {minutesText(studyLogs.reduce((s, x) => s + x.minutes, 0))} logged · {p.exams?.length ?? 0} {(p.exams?.length ?? 0) === 1 ? "exam" : "exams"}
          </T>
        </View>
      ) : null}

      {sleepEntries.length > 0 ? (
        <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 6 }}>
          <T size={20} display style={{ color: burnt }}>
            Sleep
          </T>
          <T size={15} weight="600" tabular>
            Latest: {formatSleepDuration(sleepEntries[0].minutes)} ({sleepEntries[0].bedtime} → {sleepEntries[0].wakeTime})
          </T>
          <T size={13} tone="muted">
            {sleepEntries.length} manual {sleepEntries.length === 1 ? "entry" : "entries"} saved.
          </T>
        </View>
      ) : null}

      {(spendingEntries.length > 0 || savings) ? (
        <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 6 }}>
          <T size={20} display style={{ color: burnt }}>
            Money
          </T>
          <T size={15} weight="600" tabular>
            {formatCents(monthSpending.totalCents)} spent in {today.slice(0, 7)}
          </T>
          {savings ? (
            <T size={13} tone="muted">
              {savings.name}: {savingsProgress(savings).percent}% saved
            </T>
          ) : null}
        </View>
      ) : null}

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
        <View className="flex-row items-center" style={{ gap: 16 }}>
          <ProgressRing progress={pomodoroSeconds / (25 * 60)} size={104} label={timerLabel} caption={pomodoroSessions + " finished"} color={c.primary} />
          <View style={{ flex: 1, gap: 8 }}>
            <T weight="600">Pomodoro focus</T>
            <T size={15} tone="muted">A focused 25-minute block, saved to your local XP history when it finishes.</T>
            <View className="flex-row" style={{ gap: 8 }}>
              <Pressable onPress={() => setPomodoroRunning((value) => !value)} className="min-h-[44px] justify-center rounded-control bg-primary px-inset active:opacity-80">
                <T weight="600" tone="onPrimary">{pomodoroRunning ? "Pause" : "Start"}</T>
              </Pressable>
              <Pressable onPress={() => { setPomodoroRunning(false); setPomodoroSeconds(25 * 60); }} className="min-h-[44px] justify-center rounded-control bg-secondary px-inset active:opacity-70">
                <T weight="600">Reset</T>
              </Pressable>
            </View>
            {pomodoroSessions ? <Pressable onPress={() => { logFocusBlock(25); setPomodoroSessions((count) => Math.max(0, count - 1)); }} className="min-h-[44px] justify-center active:opacity-70"><T tone="primary" weight="600">Log a finished block to XP</T></Pressable> : null}
          </View>
        </View>
        <View className="flex-row" style={{ gap: 8 }}>
          <Pressable onPress={() => setLogOpen(true)} className="min-h-[48px] flex-1 justify-center rounded-control bg-secondary px-inset active:opacity-70"><T weight="600">Log health / activity</T></Pressable>
          <Pressable onPress={() => exportData("csv")} disabled={exporting} className="min-h-[48px] justify-center rounded-control bg-secondary px-inset active:opacity-70"><T weight="600">{exporting ? "Exporting…" : "Export CSV"}</T></Pressable>
        </View>
        <Pressable onPress={() => exportData("json")} disabled={exporting} className="min-h-[44px] justify-center active:opacity-70"><T tone="primary" weight="600">Export JSON</T></Pressable>
      </View>

      <View className="mt-group rounded-card bg-card p-inset" style={{ gap: 16 }}>
        <SectionTitle>Health & activity trend</SectionTitle>
        <T size={15} tone="muted">Your local logs and completed activities, by day.</T>
        <View className="flex-row items-end" style={{ height: 116, gap: 8 }}>
          {weekKeys(today).map((key) => {
            const minutes = p.completions.filter((x) => x.date === key).reduce((sum, x) => sum + x.minutes, 0) + (p.healthLogs ?? []).filter((x) => x.date === key).reduce((sum, x) => sum + (x.minutes ?? 0), 0);
            return <View key={key} accessible accessibilityLabel={key + ": " + minutes + " minutes"} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 6 }}><View style={{ width: "100%", minHeight: 6, height: Math.max(6, Math.min(92, minutes * 2)), borderRadius: 8, backgroundColor: c.primary, opacity: 0.78 }} /><T size={12} tone="muted">{key.slice(5)}</T></View>;
          })}
        </View>
      </View>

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
      </>
      ) : null}
      </ScrollView>
      <Modal visible={logOpen} transparent animationType="slide" onRequestClose={() => setLogOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.34)" }}>
          <View className="rounded-card bg-card p-inset" style={{ gap: 12, paddingBottom: insets.bottom + 20 }}>
            <T size={22} display>Log something real.</T>
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {(["movement", "sleep", "water", "break", "study"] as HealthLogKind[]).map((kind) => (
                <Pressable key={kind} onPress={() => setLogKind(kind)} className={"min-h-[44px] rounded-full px-inset justify-center " + (logKind === kind ? "bg-primary" : "bg-secondary")}>
                  <T weight="600" tone={logKind === kind ? "onPrimary" : "default"}>{kind[0].toUpperCase() + kind.slice(1)}</T>
                </Pressable>
              ))}
            </View>
            <TextInput value={logMinutes} onChangeText={setLogMinutes} keyboardType="number-pad" placeholder="Minutes" placeholderTextColor={c.mutedForeground} className="min-h-[52px] rounded-control bg-secondary px-inset text-foreground" />
            <TextInput value={logNote} onChangeText={setLogNote} placeholder="Optional note" placeholderTextColor={c.mutedForeground} className="min-h-[52px] rounded-control bg-secondary px-inset text-foreground" />
            <View className="flex-row" style={{ gap: 8 }}>
              <View style={{ flex: 1 }}><Pressable onPress={() => setLogOpen(false)} className="min-h-[52px] justify-center rounded-control bg-secondary px-inset"><T weight="600">Cancel</T></Pressable></View>
              <View style={{ flex: 1 }}><Pressable onPress={saveLog} className="min-h-[52px] justify-center rounded-control bg-primary px-inset"><T weight="600" tone="onPrimary">Save log</T></Pressable></View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
