import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  Chip,
  Meter,
  PrimaryButton,
  ProgressRing,
  QuietButton,
  SectionTitle,
  WeekChart,
} from "@/components/lifemaxxing/primitives";
import { formatActivityCsv, formatActivityJson } from "@/lib/activity-export";
import { addDays, keyToDate, milestones, skillStep, weekKeys } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { AppIcon } from "@/lib/icons";
import { addHealthLog, domainOf, logFocusBlock } from "@/lib/store";
import type { HealthLogKind } from "@/lib/types";
import { minutesText } from "@/lib/words";

export const Route = createFileRoute("/progress")({
  component: ProgressPage,
});

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function ProgressPage() {
  const d = useDay();
  const { p, today } = d;
  const data = p.prefs.density === "data";

  const marks = useMemo(() => {
    const per = new Map<string, number>();
    for (const x of p.completions) per.set(x.date, (per.get(x.date) ?? 0) + x.minutes);
    return per;
  }, [p.completions]);

  const calendarDays = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => addDays(today, i - 27));
  }, [today]);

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

  useEffect(() => {
    if (!pomodoroRunning) return;
    const timer = window.setInterval(
      () =>
        setPomodoroSeconds((value) => {
          if (value <= 1) {
            setPomodoroRunning(false);
            setPomodoroSessions((count) => count + 1);
            toast("Focus block finished! Log it to XP when ready.");
            return 25 * 60;
          }
          return value - 1;
        }),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [pomodoroRunning]);

  const timerLabel =
    String(Math.floor(pomodoroSeconds / 60)).padStart(2, "0") +
    ":" +
    String(pomodoroSeconds % 60).padStart(2, "0");

  const saveLog = () => {
    const minutes = Math.max(1, Number(logMinutes) || 1);
    addHealthLog({ kind: logKind, minutes, date: today, note: logNote.trim() || undefined });
    setLogOpen(false);
    setLogNote("");
    toast("Log saved");
  };

  const exportData = (format: "csv" | "json") => {
    const body =
      format === "csv"
        ? formatActivityCsv(p.completions, p.healthLogs ?? [])
        : formatActivityJson(p.completions, p.healthLogs ?? []);
    downloadText(
      `lifemaxxing-activity.${format}`,
      body,
      format === "csv" ? "text/csv;charset=utf-8" : "application/json",
    );
    toast(`Downloaded lifemaxxing-activity.${format}`);
  };

  return (
    <div className="space-y-7">
      <h1 className="lm-display text-[32px] leading-tight text-foreground">Progress</h1>

      <div className="rounded-[20px] border border-border bg-card p-5">
        <WeekChart
          stats={d.stats}
          today={today}
          target={p.prefs.sessionsPerWeek}
          density={p.prefs.density}
          height={128}
        />
      </div>

      <section className="rounded-[20px] border border-border bg-card p-5">
        <SectionTitle>Momentum</SectionTitle>
        <div className="flex items-center gap-5">
          <ProgressRing
            progress={d.level.into / Math.max(1, d.level.span)}
            size={124}
            label={String(d.level.into)}
            caption={`of ${d.level.span} XP`}
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="lm-display text-2xl">Level {d.level.level}</h3>
            <p className="text-sm text-muted-foreground">
              Done: {p.completions.length} activities · {minutesText(totalMinutes)}
            </p>
            <p className="text-sm text-muted-foreground">
              Next: {d.level.span - d.level.into} XP to level {d.level.level + 1}.
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-[20px] border border-border bg-card p-5">
        <SectionTitle>Utility tools</SectionTitle>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <ProgressRing
            progress={pomodoroSeconds / (25 * 60)}
            size={104}
            label={timerLabel}
            caption={`${pomodoroSessions} finished`}
          />
          <div className="flex-1 space-y-2">
            <div className="font-semibold text-foreground">Pomodoro focus</div>
            <p className="text-sm text-muted-foreground">
              A focused 25-minute block, saved to your local XP history when it finishes.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPomodoroRunning((v) => !v)}
                className="min-h-[42px] rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground cursor-pointer"
              >
                {pomodoroRunning ? "Pause" : "Start"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPomodoroRunning(false);
                  setPomodoroSeconds(25 * 60);
                }}
                className="min-h-[42px] rounded-xl bg-secondary px-4 text-sm font-semibold text-foreground cursor-pointer"
              >
                Reset
              </button>
              {pomodoroSessions > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    logFocusBlock(25);
                    setPomodoroSessions((c) => Math.max(0, c - 1));
                    toast("Focus block logged to XP");
                  }}
                  className="min-h-[42px] px-2 text-sm font-semibold text-primary cursor-pointer"
                >
                  Log block to XP
                </button>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <QuietButton
            label="Log health / activity"
            onClick={() => setLogOpen(true)}
            className="flex-1"
          />
          <QuietButton label="Export CSV" onClick={() => exportData("csv")} />
          <QuietButton label="Export JSON" onClick={() => exportData("json")} />
        </div>
      </section>

      <section className="space-y-3 rounded-[20px] border border-border bg-card p-5">
        <SectionTitle>Health & activity trend</SectionTitle>
        <p className="text-sm text-muted-foreground">
          Your local logs and completed activities, by day.
        </p>
        <div className="grid grid-cols-7 items-end gap-2 pt-2" style={{ height: 118 }}>
          {weekKeys(today).map((key) => {
            const minutes =
              p.completions.filter((x) => x.date === key).reduce((sum, x) => sum + x.minutes, 0) +
              (p.healthLogs ?? [])
                .filter((x) => x.date === key)
                .reduce((sum, x) => sum + (x.minutes ?? 0), 0);
            return (
              <div key={key} className="flex flex-col items-center justify-end gap-1.5">
                <div
                  className="w-full rounded-lg bg-primary/80 transition-all"
                  style={{ height: Math.max(6, Math.min(88, minutes * 2)) }}
                  title={`${key}: ${minutes} min`}
                />
                <span className="tabular text-[11px] text-muted-foreground">{key.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <SectionTitle>{`Level ${d.level.level}`}</SectionTitle>
        <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
          <Meter
            label={`Toward level ${d.level.level + 1}`}
            value={d.level.into}
            max={d.level.span}
            valueText={`${d.level.into} of ${d.level.span} XP`}
          />
          <p className="text-sm text-muted-foreground">
            {p.completions.length} activities and {minutesText(totalMinutes)} so far.
            {p.prefs.streaks && d.run > 0
              ? ` ${d.run} active ${d.run === 1 ? "day" : "days"} in your current run, rest days included.`
              : ""}
          </p>
          <Link
            to="/review"
            className="flex min-h-[54px] items-center justify-between rounded-xl bg-secondary/60 px-4 py-3 transition-colors hover:bg-secondary"
          >
            <div>
              <div className="font-semibold text-foreground">Weekly review</div>
              <div className="text-xs text-muted-foreground">
                {p.reviews.length
                  ? `Last done ${keyToDate(p.reviews[p.reviews.length - 1]!.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                  : "Look back and set up next week"}
              </div>
            </div>
            <AppIcon name="chevron.right" className="h-4 w-4 text-muted-foreground" />
          </Link>
        </div>
      </section>

      <section>
        <SectionTitle>Skill paths</SectionTitle>
        <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
          {areas.map((id) => {
            const count = p.completions.filter((x) => x.domain === id).length;
            const s = skillStep(count);
            return (
              <Link
                key={id}
                to="/domain/$id"
                params={{ id }}
                className="flex min-h-[60px] items-center justify-between gap-4 py-3 transition-opacity hover:opacity-75"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-medium text-foreground">
                    {domainOf(p, id).short}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {s.name}
                    {data ? ` · ${count} sessions` : ""}
                    {s.toNext && data ? ` · ${s.toNext} to next` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      className={`h-1.5 w-4 rounded-full ${n <= s.step ? "bg-primary" : "bg-secondary"}`}
                    />
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle>Active days (last 4 weeks)</SectionTitle>
        <div className="rounded-[20px] border border-border bg-card p-5">
          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((day) => {
              const mins = marks.get(day) ?? 0;
              const opacity = mins >= 45 ? 1 : mins >= 20 ? 0.65 : mins > 0 ? 0.35 : 0;
              return (
                <div
                  key={day}
                  title={`${day}: ${mins} min`}
                  className={`relative flex aspect-square items-center justify-center rounded-lg text-xs font-medium ${
                    day === today ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : ""
                  } ${mins > 0 ? "text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                >
                  {mins > 0 ? (
                    <div className="absolute inset-0 rounded-lg bg-primary" style={{ opacity }} />
                  ) : null}
                  <span className="tabular relative z-10">{Number(day.slice(-2))}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>Milestones</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {ms.map((m) => (
            <div
              key={m.id}
              className={`space-y-1.5 rounded-[20px] border border-border bg-card p-4 ${
                m.earned ? "opacity-100" : "opacity-55"
              }`}
            >
              <div className={m.earned ? "text-primary" : "text-muted-foreground"}>
                <AppIcon name={m.symbol} className="h-6 w-6" />
              </div>
              <div className="text-sm font-semibold text-foreground">{m.title}</div>
              <div className="text-xs text-muted-foreground">{m.earned ? "Reached" : m.detail}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionTitle>Recently done</SectionTitle>
        <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
          {recent.map((x) => (
            <div key={x.id} className="flex min-h-[54px] items-center justify-between gap-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] text-foreground">{x.title}</div>
                <div className="text-xs text-muted-foreground">
                  {x.date === today
                    ? "Today"
                    : keyToDate(x.date).toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}{" "}
                  · {domainOf(p, x.domain).short}
                </div>
              </div>
              <span className="tabular shrink-0 text-sm text-muted-foreground">
                {data ? `${x.minutes} min · +${x.xp}` : minutesText(x.minutes)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {logOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setLogOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-[24px] border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="lm-display text-2xl">Log something real.</h2>
            <div className="flex flex-wrap gap-2">
              {(["movement", "sleep", "water", "break", "study"] as HealthLogKind[]).map((kind) => (
                <Chip
                  key={kind}
                  label={kind[0]!.toUpperCase() + kind.slice(1)}
                  selected={logKind === kind}
                  onClick={() => setLogKind(kind)}
                />
              ))}
            </div>
            <input
              type="number"
              min={1}
              value={logMinutes}
              onChange={(e) => setLogMinutes(e.target.value)}
              placeholder="Minutes"
              className="w-full rounded-xl bg-secondary px-4 py-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <input
              type="text"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="Optional note"
              className="w-full rounded-xl bg-secondary px-4 py-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <div className="flex gap-2">
              <QuietButton label="Cancel" onClick={() => setLogOpen(false)} className="flex-1" />
              <PrimaryButton label="Save log" onClick={saveLog} className="flex-1" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
