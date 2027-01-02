import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChapterMapSvg } from "@/components/ChapterMapSvg";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Meter, ProgressRing } from "@/components/native";
import { PrimaryButton, SectionTitle } from "@/components/parts";
import { T } from "@/components/T";
import { MonthGrid, type DayMark } from "@/components/ui/MonthGrid";
import { useToast } from "@/components/ui/Toast";
import { Week } from "@/components/Week";
import { formatActivityCsv, formatActivityJson } from "@/lib/activity-export";
import { formatChapterLabel, goalDeadlineText } from "@/lib/chapters";
import { keyToDate, skillStep, weekKeys } from "@/lib/engine";
import { impact, success, tick } from "@/lib/haptics";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { formatCents, monthlySpendingTotals, savingsProgress } from "@/lib/money";
import { formatDistanceLabel, formatElapsed } from "@/lib/run-math";
import { useRunHistory } from "@/lib/runs-store";
import { saveFile } from "@/lib/save-file";
import { formatSleepDuration } from "@/lib/sleep";
import { addHealthLog, domainOf, removeHealthLog, restoreHealthLog } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import type { HealthLogKind } from "@/lib/types";
import { minutesText, possessiveLabel } from "@/lib/words";

const LOG_KINDS: { id: HealthLogKind; label: string }[] = [
  { id: "movement", label: "Movement" },
  { id: "study", label: "Study" },
  { id: "sleep", label: "Sleep" },
  { id: "water", label: "Water" },
  { id: "break", label: "Break" },
];

const MINUTE_PRESETS = [5, 15, 25, 45];

export default function Progress() {
  const d = useDay();
  const { p, today } = d;
  const c = useThemeColors();
  const burnt = useBurnt();
  const toast = useToast();
  const runs = useRunHistory();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const data = p.prefs.density === "data";

  const dailyMinutes = useMemo(() => {
    const per = new Map<string, number>();
    for (const x of p.completions) per.set(x.date, (per.get(x.date) ?? 0) + x.minutes);
    return per;
  }, [p.completions]);

  const healthLogs = useMemo(
    () => [...(p.healthLogs ?? [])].sort((a, b) => b.at - a.at),
    [p.healthLogs],
  );

  const healthMinutes = useMemo(() => {
    const per = new Map<string, number>();
    for (const x of healthLogs) per.set(x.date, (per.get(x.date) ?? 0) + (x.minutes ?? 0));
    return per;
  }, [healthLogs]);

  // Unified 7-day stats combining completed steps and manual logs so one honest chart tells the whole story.
  const unifiedWeekStats = useMemo(
    () =>
      d.stats.map((s) => {
        const extra = healthMinutes.get(s.key) ?? 0;
        return extra > 0 ? { ...s, minutes: s.minutes + extra, count: s.count || 1 } : s;
      }),
    [d.stats, healthMinutes],
  );

  const marks = useMemo(() => {
    const out: Record<string, DayMark> = {};
    const keys = new Set([...dailyMinutes.keys(), ...healthMinutes.keys()]);
    for (const k of keys) {
      const m = (dailyMinutes.get(k) ?? 0) + (healthMinutes.get(k) ?? 0);
      if (m > 0) out[k] = { level: m >= 45 ? 3 : m >= 20 ? 2 : 1, label: `${m} minutes` };
    }
    return out;
  }, [dailyMinutes, healthMinutes]);

  const recent = useMemo(
    () => [...p.completions].sort((a, b) => b.at - a.at).slice(0, 8),
    [p.completions],
  );
  const areas = [...new Set([...p.prefs.domains, ...d.completionIndex.countByDomain.keys()])];
  const totalMinutes = [...dailyMinutes.values()].reduce((sum, minutes) => sum + minutes, 0);

  const [logOpen, setLogOpen] = useState(false);
  const [logKind, setLogKind] = useState<HealthLogKind>("movement");
  const [logMinutes, setLogMinutes] = useState("15");
  const [logNote, setLogNote] = useState("");
  const [logError, setLogError] = useState("");

  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<"csv" | "json">("csv");
  const [includeRoutes, setIncludeRoutes] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const [historyOpen, setHistoryOpen] = useState(false);

  const openLogSheet = () => {
    tick();
    setLogError("");
    setLogOpen(true);
  };

  const saveLog = () => {
    const raw = logMinutes.trim();
    const parsed = Number(raw);
    if (!raw || !Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1 || parsed > 720) {
      setLogError("Enter a whole number of minutes between 1 and 720.");
      return;
    }
    const created = addHealthLog({
      kind: logKind,
      minutes: parsed,
      date: today,
      note: logNote.trim() || undefined,
    });
    success();
    setLogOpen(false);
    setLogNote("");
    setLogError("");
    toast.show({
      message: `Logged ${parsed} min of ${logKind}`,
      action: { label: "Undo", onPress: () => removeHealthLog(created.id) },
    });
  };

  const deleteManualLog = (log: (typeof healthLogs)[number]) => {
    impact();
    removeHealthLog(log.id);
    toast.show({
      message: `Removed ${log.kind} log`,
      action: { label: "Undo", onPress: () => restoreHealthLog(log) },
    });
  };

  const runExport = async () => {
    setExportError("");
    setExporting(true);
    try {
      const opts = { runs, includeRoutes: runs.length > 0 && includeRoutes };
      const body =
        exportFormat === "csv"
          ? formatActivityCsv(p.completions, healthLogs, opts)
          : formatActivityJson(p.completions, healthLogs, opts);
      await saveFile(
        `lifemaxxing-activity.${exportFormat}`,
        body,
        exportFormat === "csv" ? "text/csv" : "application/json",
      );
      success();
      setExportOpen(false);
      toast.show({ message: `Exported ${exportFormat.toUpperCase()} file` });
    } catch {
      setExportError("Could not save that file right now. Your data is still safe on this phone.");
    } finally {
      setExporting(false);
    }
  };

  const thisWeekKeys = new Set(weekKeys(today));
  const weekCompletions = p.completions.filter((x) => thisWeekKeys.has(x.date));
  const weekLoggedMinutes = healthLogs
    .filter((x) => thisWeekKeys.has(x.date))
    .reduce((sum, x) => sum + (x.minutes ?? 0), 0);
  const weekActiveMinutes = weekCompletions.reduce((sum, x) => sum + x.minutes, 0) + weekLoggedMinutes;
  const activeDatesThisWeek = new Set([
    ...weekCompletions.map((x) => x.date),
    ...healthLogs.filter((x) => thisWeekKeys.has(x.date) && (x.minutes ?? 0) > 0).map((x) => x.date),
  ]);
  const weekRestDays = Math.max(0, 7 - activeDatesThisWeek.size);

  const activeGoal = d.activeGoal;
  const deadlineLabel = goalDeadlineText(activeGoal?.deadline, today);
  const goalSessionsThisWeek = activeGoal
    ? weekCompletions.filter((x) => x.domain === activeGoal.domain).length
    : 0;

  const studyLogs = p.completions.filter((x) => x.domain === "academics" || x.source?.kind === "study");
  const sleepEntries = p.sleepEntries ?? [];
  const spendingEntries = p.spendingEntries ?? [];
  const monthSpending = monthlySpendingTotals(spendingEntries, today.slice(0, 7));
  const savings = p.savingsGoal ?? null;

  const hasTrackers =
    runs.length > 0 ||
    studyLogs.length > 0 ||
    (p.exams?.length ?? 0) > 0 ||
    sleepEntries.length > 0 ||
    spendingEntries.length > 0 ||
    Boolean(savings);

  return (
    <>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        className="bg-background"
        contentContainerStyle={[
          readable,
          { paddingHorizontal: 20, paddingTop: 8, paddingBottom: clearance + insets.bottom + 32, gap: 20 },
        ]}
      >
        {/* 1. This week summary + single unified 7-day timeline */}
        <View
          className="rounded-card bg-card p-inset"
          style={{
            gap: 14,
            borderWidth: 0.5,
            borderColor: c.border,
            ...(weekCompletions.length >= Math.max(1, p.prefs.sessionsPerWeek)
              ? { borderTopWidth: 2, borderTopColor: c.primary }
              : null),
          }}
        >
          <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
            <T size={16} weight="600" style={{ color: burnt }}>
              {possessiveLabel(p.prefs.name, "week", "This week")}
            </T>
            {weekCompletions.length >= Math.max(1, p.prefs.sessionsPerWeek) ? (
              <T size={12} weight="600" tone="primary">
                Weekly target reached
              </T>
            ) : null}
          </View>

          <View className="flex-row" style={{ gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T size={28} display tabular style={{ color: burnt }}>
                {weekCompletions.length}
              </T>
              <T size={13} tone="muted">
                {weekCompletions.length === 1 ? "Step" : "Steps"}
              </T>
            </View>
            <View style={{ width: 0.5, backgroundColor: c.border }} />
            <View style={{ flex: 1, gap: 2 }}>
              <T size={28} display tabular style={{ color: burnt }}>
                {weekActiveMinutes}
              </T>
              <T size={13} tone="muted">
                Minutes
              </T>
            </View>
            <View style={{ width: 0.5, backgroundColor: c.border }} />
            <View style={{ flex: 1, gap: 2 }}>
              <T size={28} display tabular style={{ color: burnt }}>
                {p.prefs.streaks ? d.run : weekRestDays}
              </T>
              <T size={13} tone="muted">
                {p.prefs.streaks ? "Day streak" : weekRestDays === 1 ? "Rest day" : "Rest days"}
              </T>
            </View>
          </View>

          <Week
            stats={unifiedWeekStats}
            today={today}
            target={p.prefs.sessionsPerWeek}
            density={p.prefs.density}
            height={112}
          />

          {weekCompletions.length === 0 && weekLoggedMinutes === 0 ? (
            <View style={{ gap: 8, borderTopWidth: 0.5, borderColor: c.border, paddingTop: 12 }}>
              <T size={13.5} tone="muted">
                Quiet week so far — one 2-minute step or quick log is plenty to start.
              </T>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/today")}
                  className="min-h-[44px] justify-center rounded-control bg-secondary px-4 active:opacity-70"
                >
                  <T size={13.5} weight="600">Open Today</T>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/explore")}
                  className="min-h-[44px] justify-center rounded-control bg-secondary px-4 active:opacity-70"
                >
                  <T size={13.5} weight="600">Explore steps</T>
                </Pressable>
              </View>
            </View>
          ) : (
            <T size={13} tone="muted">
              {weekLoggedMinutes > 0 ? `Includes ${minutesText(weekLoggedMinutes)} logged manually · ` : ""}
              {weekRestDays} rest {weekRestDays === 1 ? "day" : "days"} built in this week.
            </T>
          )}
        </View>

        {/* 2. Direct quick actions (no longer buried behind Show details) */}
        <View className="flex-row" style={{ gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log a manual step"
            onPress={openLogSheet}
            className="min-h-[52px] flex-1 flex-row items-center justify-center rounded-control bg-primary px-3 active:opacity-85"
            style={{ gap: 7 }}
          >
            <SymbolView {...symbolProps("plus")} size={15} tintColor={c.primaryForeground} />
            <T size={14} weight="600" tone="onPrimary">Log step</T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open weekly review"
            onPress={() => {
              tick();
              router.push("/review");
            }}
            className="min-h-[52px] flex-1 flex-row items-center justify-center rounded-control bg-card px-3 active:opacity-75"
            style={{ gap: 7, borderWidth: 0.5, borderColor: c.border }}
          >
            <SymbolView {...symbolProps("book")} size={15} tintColor={c.primary} />
            <T size={14} weight="600">Review</T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Export activity data"
            onPress={() => {
              tick();
              setExportError("");
              setExportOpen(true);
            }}
            className="min-h-[52px] flex-row items-center justify-center rounded-control bg-card px-4 active:opacity-75"
            style={{ gap: 7, borderWidth: 0.5, borderColor: c.border }}
          >
            <SymbolView {...symbolProps("square.and.arrow.up")} size={15} tintColor={c.primary} />
            <T size={14} weight="600">Export</T>
          </Pressable>
        </View>

        {/* 3. Active goal */}
        <View
          className="rounded-card bg-card p-inset"
          style={{ gap: 10, borderWidth: 0.5, borderColor: c.border }}
        >
          <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
              YOUR GOAL
            </T>
            {deadlineLabel ? (
              <T size={13} weight="600" tone="primary" tabular>
                {deadlineLabel}
              </T>
            ) : null}
          </View>
          {activeGoal && d.chapterState ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/goal", params: { id: activeGoal.id } })}
              style={{ gap: 8 }}
              className="active:opacity-75"
            >
              <T size={22} display style={{ color: burnt }}>
                {activeGoal.title}
              </T>
              <T size={14} tone="muted">
                {formatChapterLabel(d.chapterState)} · {goalSessionsThisWeek} of {activeGoal.perWeek} this week
              </T>
              {d.gameFeatures ? (
                <ChapterMapSvg
                  chapterNumber={d.chapterState.chapterNumber}
                  stepInChapter={d.chapterState.stepInChapter}
                  chapterLength={d.chapterState.chapterLength}
                  compact
                />
              ) : null}
              <Meter
                label="Progress this week"
                value={Math.min(goalSessionsThisWeek, activeGoal.perWeek)}
                max={Math.max(1, activeGoal.perWeek)}
                valueText={`${goalSessionsThisWeek} / ${activeGoal.perWeek}`}
              />
            </Pressable>
          ) : (
            <View style={{ gap: 10 }}>
              <T size={15} tone="muted">Add a goal to track your steps and an optional deadline here.</T>
              <PrimaryButton label="Add a goal" icon="plus" onPress={() => router.push("/goal")} />
            </View>
          )}
        </View>

        {/* 4. Trackers summary (only shows active trackers, taps straight to each tool) */}
        {hasTrackers ? (
          <View style={{ gap: 8 }}>
            <SectionTitle>Trackers</SectionTitle>
            <View
              className="overflow-hidden rounded-card bg-card"
              style={{ borderWidth: 0.5, borderColor: c.border }}
            >
              {runs.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/tools/run")}
                  className="min-h-[60px] flex-row items-center justify-between px-inset py-item active:opacity-70"
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <T size={16} weight="600">Runs</T>
                    <T size={13} tone="muted" tabular>
                      {runs.length} {runs.length === 1 ? "run" : "runs"} · {formatDistanceLabel(runs.reduce((s, r) => s + r.metres, 0))} · latest {formatElapsed(runs[0].activeMs)}
                    </T>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
                </Pressable>
              ) : null}
              {(studyLogs.length > 0 || (p.exams?.length ?? 0) > 0) ? (
                <>
                  {runs.length > 0 ? <View className="mx-inset h-hairline bg-border" /> : null}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/tools/study")}
                    className="min-h-[60px] flex-row items-center justify-between px-inset py-item active:opacity-70"
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <T size={16} weight="600">Study</T>
                      <T size={13} tone="muted" tabular>
                        {minutesText(studyLogs.reduce((s, x) => s + x.minutes, 0))} logged · {p.exams?.length ?? 0} {(p.exams?.length ?? 0) === 1 ? "exam" : "exams"}
                      </T>
                    </View>
                    <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
                  </Pressable>
                </>
              ) : null}
              {sleepEntries.length > 0 ? (
                <>
                  {(runs.length > 0 || studyLogs.length > 0 || (p.exams?.length ?? 0) > 0) ? (
                    <View className="mx-inset h-hairline bg-border" />
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/tools/wind-down")}
                    className="min-h-[60px] flex-row items-center justify-between px-inset py-item active:opacity-70"
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <T size={16} weight="600">Sleep</T>
                      <T size={13} tone="muted" tabular>
                        Latest {formatSleepDuration(sleepEntries[0].minutes)} · {sleepEntries[0].bedtime}–{sleepEntries[0].wakeTime}
                      </T>
                    </View>
                    <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
                  </Pressable>
                </>
              ) : null}
              {(spendingEntries.length > 0 || savings) ? (
                <>
                  {(runs.length > 0 || studyLogs.length > 0 || (p.exams?.length ?? 0) > 0 || sleepEntries.length > 0) ? (
                    <View className="mx-inset h-hairline bg-border" />
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push("/tools/money")}
                    className="min-h-[60px] flex-row items-center justify-between px-inset py-item active:opacity-70"
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <T size={16} weight="600">Money</T>
                      <T size={13} tone="muted" tabular>
                        {formatCents(monthSpending.totalCents)} this month
                        {savings ? ` · ${savings.name} ${savingsProgress(savings).percent}%` : ""}
                      </T>
                    </View>
                    <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
                  </Pressable>
                </>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Direct link to the Study room focus timer (no duplicate timer inside Progress) */}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tick();
            router.push("/tools/study");
          }}
          className="min-h-[52px] flex-row items-center justify-between rounded-card bg-card px-inset active:opacity-75"
          style={{ borderWidth: 0.5, borderColor: c.border }}
        >
          <View className="flex-row items-center" style={{ gap: 10, flex: 1 }}>
            <SymbolView {...symbolProps("timer")} size={16} tintColor={c.primary} />
            <T weight="600">Open focus timer in Study room</T>
          </View>
          <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} />
        </Pressable>

        {/* 5. Area progress (always visible so Progress never feels empty) */}
        {areas.length > 0 ? (
          <View>
            <SectionTitle>Area progress</SectionTitle>
            {areas.map((id, i) => {
              const count = d.completionIndex.countByDomain.get(id) ?? 0;
              const s = skillStep(count);
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={`${domainOf(p, id).short}: ${s.name}, ${count} sessions`}
                  onPress={() => router.push({ pathname: "/domain/[id]", params: { id } })}
                  className="active:opacity-60"
                >
                  {i > 0 ? <View className="h-hairline bg-border" /> : null}
                  <View className="min-h-[60px] flex-row items-center gap-item py-item">
                    <View style={{ flex: 1, gap: 2 }}>
                      <T>{domainOf(p, id).short}</T>
                      <T size={13} tone="muted">
                        {s.name}
                        {data ? ` · ${count} sessions` : ""}
                        {s.toNext && data ? ` · ${s.toNext} to next` : ""}
                      </T>
                    </View>
                    <View className="flex-row items-center" style={{ gap: 4 }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <View
                          key={n}
                          style={{
                            width: 18,
                            height: 6,
                            borderRadius: 3,
                            backgroundColor: n <= s.step ? c.primary : c.secondary,
                          }}
                        />
                      ))}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {/* 6. Recent manual logs with delete + Undo */}
        {healthLogs.length > 0 ? (
          <View>
            <SectionTitle>Manual logs</SectionTitle>
            {healthLogs.slice(0, 5).map((log, i) => (
              <View key={log.id}>
                {i > 0 ? <View className="h-hairline bg-border" /> : null}
                <View className="min-h-[56px] flex-row items-center gap-item py-stack">
                  <View style={{ flex: 1, gap: 2 }}>
                    <T weight="600">
                      {log.kind[0].toUpperCase() + log.kind.slice(1)}
                      {log.minutes ? ` · ${minutesText(log.minutes)}` : ""}
                    </T>
                    <T size={13} tone="muted" numberOfLines={1}>
                      {log.date === today ? "Today" : keyToDate(log.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                      {log.note ? ` · ${log.note}` : ""}
                    </T>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${log.kind} log`}
                    onPress={() => deleteManualLog(log)}
                    className="min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:opacity-60"
                  >
                    <SymbolView {...symbolProps("trash")} size={16} tintColor={c.mutedForeground} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {/* 7. Deeper history, calendar, badges & completed steps */}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: historyOpen }}
          onPress={() => setHistoryOpen((open) => !open)}
          className="min-h-[52px] flex-row items-center justify-between rounded-card bg-card px-inset active:opacity-75"
          style={{ borderWidth: 0.5, borderColor: c.border }}
        >
          <View style={{ flex: 1 }}>
            <T weight="600">{historyOpen ? "Hide history and badges" : "History, calendar and badges"}</T>
          </View>
          <SymbolView
            {...symbolProps(historyOpen ? "chevron.up" : "chevron.down")}
            size={15}
            tintColor={c.mutedForeground}
          />
        </Pressable>

        {historyOpen ? (
          <View style={{ gap: 24 }}>
            {d.gameFeatures ? (
              <View
                className="rounded-card bg-card p-inset"
                style={{ gap: 16, borderWidth: 0.5, borderColor: c.border }}
              >
                <SectionTitle>Momentum</SectionTitle>
                <View className="flex-row items-center" style={{ gap: 18 }}>
                  <ProgressRing
                    progress={d.level.into / Math.max(1, d.level.span)}
                    size={124}
                    label={String(d.level.into)}
                    caption={"of " + d.level.span + " XP"}
                    next="Start"
                    color={c.primary}
                  />
                  <View style={{ flex: 1, gap: 6 }}>
                    <T size={22} display>Level {d.level.level}</T>
                    <T tone="muted" tabular>{p.completions.length} steps · {minutesText(totalMinutes)}</T>
                    <T size={14} tone="muted" tabular>
                      {d.level.span - d.level.into} XP to level {d.level.level + 1}
                    </T>
                  </View>
                </View>
              </View>
            ) : null}

            <View>
              <SectionTitle>Active days</SectionTitle>
              <MonthGrid marks={marks} tint={c.primary} onTint={c.primaryForeground} today={keyToDate(today)} />
            </View>

            {d.chapterKeepsakes.length > 0 ? (
              <View style={{ gap: 10 }}>
                <SectionTitle>Completed chapters</SectionTitle>
                {d.chapterKeepsakes.map((k) => (
                  <View key={k.id} className="rounded-card bg-card p-inset" style={{ gap: 6 }}>
                    <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                      CHAPTER {k.chapterNumber} COMPLETE · {k.steps} STEPS
                    </T>
                    <T size={20} display style={{ color: burnt }}>
                      {k.goalTitle}
                    </T>
                    <T size={13} tone="muted">
                      Finished {keyToDate(k.completedOn).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · {domainOf(p, k.domain).short}
                    </T>
                  </View>
                ))}
              </View>
            ) : null}

            {d.gameFeatures && d.nextThreeBadges.length > 0 ? (
              <View style={{ gap: 10 }}>
                <SectionTitle>Next three badges</SectionTitle>
                <View className="rounded-card bg-card p-inset" style={{ gap: 14 }}>
                  {d.nextThreeBadges.map((b) => (
                    <View key={b.id} style={{ gap: 6 }}>
                      <View className="flex-row items-center" style={{ gap: 10 }}>
                        <SymbolView {...symbolProps(b.symbol as never)} size={18} tintColor={c.primary} />
                        <View style={{ flex: 1 }}>
                          <T size={15} weight="600">{b.title}</T>
                          <T size={13} tone="muted">{b.detail}</T>
                        </View>
                      </View>
                      <Meter
                        label="Progress"
                        value={b.current}
                        max={Math.max(1, b.target)}
                        valueText={`${b.current} of ${b.target}`}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {d.gameFeatures ? (
              <View>
                <SectionTitle>All badges</SectionTitle>
                <View className="flex-row flex-wrap" style={{ gap: 12 }}>
                  {d.badges.map((m) => (
                    <View
                      key={m.id}
                      accessible
                      accessibilityLabel={`${m.title}. ${m.detail}. ${m.earned ? "Earned" : `${m.current} of ${m.target}`}`}
                      style={{ width: "47%", flexGrow: 1, gap: 6, opacity: m.earned ? 1 : 0.7 }}
                      className="rounded-card bg-card p-inset"
                    >
                      <SymbolView {...symbolProps(m.symbol as never)} size={24} tintColor={m.earned ? c.primary : c.mutedForeground} />
                      <T size={15} weight="600">{m.title}</T>
                      <T size={13} tone="muted">{m.earned ? "Earned" : `${m.current} of ${m.target} · ${m.detail}`}</T>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {recent.length > 0 ? (
              <View>
                <SectionTitle>Recently done</SectionTitle>
                {recent.map((x, i) => (
                  <View key={x.id}>
                    {i > 0 ? <View className="h-hairline bg-border" /> : null}
                    <View className="min-h-[52px] flex-row items-center gap-item py-stack">
                      <View style={{ flex: 1, gap: 2 }}>
                        <T>{x.title}</T>
                        <T size={13} tone="muted">
                          {x.date === today ? "Today" : keyToDate(x.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {domainOf(p, x.domain).short}
                        </T>
                      </View>
                      <T size={15} tone="muted" tabular>
                        {data ? `${x.minutes} min · +${x.xp}` : minutesText(x.minutes)}
                      </T>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Keyboard-safe Log Step sheet */}
      <Modal visible={logOpen} transparent animationType="slide" onRequestClose={() => setLogOpen(false)}>
        <KeyboardAvoidingView
          style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.38)" }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss log sheet"
            style={{ flex: 1 }}
            onPress={() => setLogOpen(false)}
          />
          <View
            className="rounded-t-[28px] bg-card p-inset"
            style={[readable, { gap: 14, width: "100%", paddingTop: 12, paddingBottom: insets.bottom + 20 }]}
          >
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: c.border,
                alignSelf: "center",
                marginBottom: 4,
              }}
            />
            <T size={22} display style={{ color: burnt }}>Log a real step</T>

            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {LOG_KINDS.map((kind) => {
                const active = logKind === kind.id;
                return (
                  <Pressable
                    key={kind.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      tick();
                      setLogKind(kind.id);
                    }}
                    className={"min-h-[44px] justify-center rounded-control px-4 " + (active ? "bg-primary" : "bg-secondary")}
                  >
                    <T size={14} weight="600" tone={active ? "onPrimary" : "default"}>
                      {kind.label}
                    </T>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ gap: 8 }}>
              <T size={13} weight="600" tone="muted">Duration (minutes)</T>
              <View className="flex-row" style={{ gap: 8 }}>
                {MINUTE_PRESETS.map((m) => {
                  const active = logMinutes.trim() === String(m);
                  return (
                    <Pressable
                      key={m}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        tick();
                        setLogMinutes(String(m));
                        setLogError("");
                      }}
                      className={"min-h-[44px] flex-1 items-center justify-center rounded-control " + (active ? "bg-primary" : "bg-secondary")}
                    >
                      <T size={14} weight="600" tabular tone={active ? "onPrimary" : "default"}>
                        {m}m
                      </T>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                accessibilityLabel="Minutes"
                value={logMinutes}
                onChangeText={(text) => {
                  setLogMinutes(text);
                  if (logError) setLogError("");
                }}
                keyboardType="number-pad"
                placeholder="Minutes (1–720)"
                placeholderTextColor={c.mutedForeground}
                className="min-h-[52px] rounded-control bg-secondary px-inset text-foreground"
                style={{ fontSize: 16 }}
              />
            </View>

            <View style={{ gap: 6 }}>
              <T size={13} weight="600" tone="muted">Note (optional)</T>
              <TextInput
                accessibilityLabel="Optional note"
                value={logNote}
                onChangeText={setLogNote}
                placeholder="What did you do?"
                placeholderTextColor={c.mutedForeground}
                maxLength={140}
                className="min-h-[52px] rounded-control bg-secondary px-inset text-foreground"
                style={{ fontSize: 16 }}
              />
            </View>

            {logError ? (
              <T size={13} tone="destructive" accessibilityLiveRegion="polite">
                {logError}
              </T>
            ) : null}

            <View className="flex-row" style={{ gap: 10, paddingTop: 2 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setLogOpen(false)}
                className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-secondary px-inset active:opacity-75"
              >
                <T weight="600">Cancel</T>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={saveLog}
                className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-primary px-inset active:opacity-85"
              >
                <T weight="600" tone="onPrimary">Save log</T>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* In-app Export sheet (works cleanly on web, iOS, and Android without Alert.alert) */}
      <Modal visible={exportOpen} transparent animationType="slide" onRequestClose={() => setExportOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.38)" }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss export sheet"
            style={{ flex: 1 }}
            onPress={() => setExportOpen(false)}
          />
          <View
            className="rounded-t-[28px] bg-card p-inset"
            style={[readable, { gap: 14, width: "100%", paddingTop: 12, paddingBottom: insets.bottom + 20 }]}
          >
            <View
              style={{
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: c.border,
                alignSelf: "center",
                marginBottom: 4,
              }}
            />
            <View style={{ gap: 4 }}>
              <T size={22} display style={{ color: burnt }}>Export your data</T>
              <T size={14} tone="muted" tabular>
                {p.completions.length} completed steps · {healthLogs.length} manual logs
                {runs.length > 0 ? ` · ${runs.length} runs` : ""}
              </T>
            </View>

            <View className="flex-row" style={{ gap: 8 }}>
              {(["csv", "json"] as const).map((fmt) => {
                const active = exportFormat === fmt;
                return (
                  <Pressable
                    key={fmt}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => {
                      tick();
                      setExportFormat(fmt);
                    }}
                    className={"min-h-[48px] flex-1 items-center justify-center rounded-control " + (active ? "bg-primary" : "bg-secondary")}
                  >
                    <T weight="600" tone={active ? "onPrimary" : "default"}>
                      {fmt.toUpperCase()}
                    </T>
                  </Pressable>
                );
              })}
            </View>

            {runs.length > 0 ? (
              <View className="flex-row items-center justify-between rounded-control bg-secondary px-inset py-item" style={{ gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={15} weight="600">Include GPS routes</T>
                  <T size={12.5} tone="muted">Off by default for your privacy.</T>
                </View>
                <Switch
                  value={includeRoutes}
                  onValueChange={setIncludeRoutes}
                  trackColor={{ true: c.primary, false: c.border }}
                />
              </View>
            ) : null}

            {exportError ? (
              <T size={13} tone="destructive" accessibilityLiveRegion="polite">
                {exportError}
              </T>
            ) : null}

            <View className="flex-row" style={{ gap: 10, paddingTop: 2 }}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setExportOpen(false)}
                className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-secondary px-inset active:opacity-75"
              >
                <T weight="600">Cancel</T>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={exporting}
                onPress={() => void runExport()}
                className="min-h-[52px] flex-1 items-center justify-center rounded-control bg-primary px-inset active:opacity-85"
                style={{ opacity: exporting ? 0.6 : 1 }}
              >
                <T weight="600" tone="onPrimary">
                  {exporting ? "Exporting…" : `Download ${exportFormat.toUpperCase()}`}
                </T>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
