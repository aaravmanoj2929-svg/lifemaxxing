import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  DomainArt,
  PageHeader,
  PrimaryButton,
  QuietButton,
} from "@/components/lifemaxxing/primitives";
import { sources } from "@/lib/domains";
import { useComplete, useDay } from "@/lib/hooks";
import { AppIcon } from "@/lib/icons";
import {
  addToPlan,
  dismissActivity,
  domainOf,
  endSession,
  removeFromPlan,
  replaceInPlan,
  restoreDismissed,
  startSession,
  toggleFavourite,
  toggleSaved,
  undoCompletion,
} from "@/lib/store";
import { effortName, levelsText, minutesText } from "@/lib/words";

export const Route = createFileRoute("/activity/$id")({
  component: ActivityDetailPage,
});

function LiveTimer({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [startedAt]);
  const sec = Math.max(0, Math.floor((now - startedAt) / 1000));
  return (
    <span className="tabular text-lg font-semibold text-foreground">
      {String(Math.floor(sec / 60)).padStart(2, "0")}:{String(sec % 60).padStart(2, "0")}
    </span>
  );
}

function ActivityDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const d = useDay();
  const { p } = d;
  const a = d.byId.get(id);
  const complete = useComplete();

  const [reflection, setReflection] = useState("");
  const [checkedSteps, setCheckedSteps] = useState<Set<number>>(new Set());
  const [timerRunning, setTimerRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const mode =
    a?.interaction?.mode ??
    (a?.domain === "academics" || a?.domain === "focus"
      ? "focus"
      : a?.domain === "wellbeing" || a?.domain === "sleep" || a?.domain === "fitness"
        ? "breath"
        : a?.reflect
          ? "reflection"
          : "checklist");

  useEffect(() => {
    if (!a || mode !== "focus" || !timerRunning) return;
    const timer = window.setInterval(() => setSecondsLeft((v) => Math.max(0, v - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [a, mode, timerRunning]);

  if (!a) {
    return (
      <div>
        <PageHeader backTo="/" />
        <div className="space-y-4 rounded-[20px] border border-border bg-card p-6">
          <h1 className="lm-display text-2xl">This activity is no longer here</h1>
          <PrimaryButton label="Back to Today" to="/" />
        </div>
      </div>
    );
  }

  const domain = domainOf(p, a.domain);
  const planned = d.plan.some((x) => x.id === id);
  const doneEntry = d.doneToday.find((x) => x.activityId === id);
  const running = p.session?.activityId === id;
  const fav = p.favourites.includes(id);
  const saved = p.saved.includes(id);
  const reason = d.reasons.get(id);
  const times = p.completions.filter((x) => x.activityId === id).length;
  const runnerSteps = a.interaction?.steps?.length ? a.interaction.steps : a.steps;
  const glassClass = p.prefs.reduceTransparency
    ? "lm-glass-solid"
    : p.prefs.glass === "clear"
      ? "lm-glass-clear"
      : "lm-glass";

  const toggleStep = (index: number) => {
    setCheckedSteps((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const finish = () => {
    complete(id, reflection);
    setReflection("");
  };

  const notForMe = () => {
    dismissActivity(id);
    toast("Hidden from suggestions", {
      action: { label: "Undo", onClick: () => restoreDismissed(id) },
    });
    navigate({ to: "/" });
  };

  const swap = () => {
    const next = replaceInPlan(id);
    if (next) {
      toast(`Replaced with ${next.title}`);
      navigate({ to: "/activity/$id", params: { id: next.id } });
    } else {
      toast("Nothing else fits right now");
    }
  };

  const formatClock = (value: number) => {
    const minutes = Math.floor(value / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (value % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  };

  const facts: [string, string][] = [
    ["Time", minutesText(a.minutes)],
    ["Effort", effortName[a.effort] ?? "Gentle"],
    ["Suits", levelsText(a)],
    ["How often", a.frequency ?? "Whenever you like"],
    ["You need", a.resources.length ? a.resources.join(", ") : "Nothing special"],
  ];

  const source = a.source ? sources[a.source] : undefined;

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        backTo="/"
        right={
          <button
            type="button"
            onClick={() => toggleFavourite(id)}
            aria-label={fav ? "Remove favourite" : "Favourite"}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-card/85 text-primary shadow-sm ring-1 ring-border transition-opacity hover:opacity-80 cursor-pointer"
          >
            <AppIcon name="star" filled={fav} className="h-5 w-5" />
          </button>
        }
      />

      <DomainArt domain={domain} className="h-48 w-full" />

      <div className="space-y-1.5">
        <p className="text-sm text-muted-foreground">{domain.name}</p>
        <h1 className="lm-display text-[32px] leading-tight text-foreground">{a.title}</h1>
        <p className="text-foreground/90">{a.benefit}</p>
        {reason && p.prefs.domains.includes(a.domain) ? (
          <p className="pt-1 text-sm text-muted-foreground">{reason}</p>
        ) : null}
      </div>

      <section className="space-y-3 rounded-[20px] border border-border bg-card p-5">
        <span className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
          {mode === "focus"
            ? "Focus session"
            : mode === "reflection"
              ? "Reflection"
              : mode === "breath"
                ? "Guided reset"
                : "Do it step by step"}
        </span>

        {mode === "focus" ? (
          <div className="space-y-3">
            <div className="lm-display tabular text-4xl text-foreground">
              {secondsLeft
                ? formatClock(secondsLeft)
                : `${a.interaction?.workMinutes ?? a.minutes}:00`}
            </div>
            <p className="text-sm text-muted-foreground">
              Work in one calm block. Pause whenever you need to.
            </p>
            <div className="flex gap-2">
              <PrimaryButton
                label={timerRunning ? "Pause" : "Start focus"}
                onClick={() => {
                  setTimerRunning((value) => {
                    if (!value && !secondsLeft) {
                      setSecondsLeft((a.interaction?.workMinutes ?? a.minutes) * 60);
                    }
                    return !value;
                  });
                  if (!p.session) startSession(id);
                }}
                className="flex-1"
              />
              <QuietButton
                label="Reset"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft((a.interaction?.workMinutes ?? a.minutes) * 60);
                }}
              />
            </div>
          </div>
        ) : mode === "breath" ? (
          <div className="space-y-3">
            <div className="flex flex-col items-center justify-center py-6">
              <div
                className={`flex h-28 w-28 items-center justify-center rounded-full bg-primary/20 text-foreground ${
                  p.prefs.reduceMotion ? "" : "animate-pulse"
                }`}
              >
                <span className="font-semibold">Breathe</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Inhale for four, hold for four, exhale for six. Repeat at your own pace.
            </p>
          </div>
        ) : mode === "reflection" ? (
          <div className="space-y-2">
            <div className="font-semibold text-foreground">
              {a.interaction?.prompt ?? a.reflect ?? "What do you notice?"}
            </div>
            <p className="text-sm text-muted-foreground">
              Write a few honest lines. There is no perfect answer.
            </p>
            <textarea
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              rows={3}
              placeholder="Start wherever you are..."
              className="w-full rounded-xl bg-secondary p-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Check off each step as you go. Progress updates instantly.
            </p>
            <div className="space-y-2">
              {runnerSteps.map((step, index) => {
                const checked = checkedSteps.has(index);
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => toggleStep(index)}
                    className="flex min-h-[48px] w-full items-center gap-3 rounded-xl bg-secondary px-3.5 py-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-transparent"
                      }`}
                    >
                      <AppIcon name="checkmark" className="h-3 w-3" />
                    </span>
                    <span
                      className={`text-sm ${checked ? "text-muted-foreground line-through" : "text-foreground"}`}
                    >
                      {step}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full bg-primary transition-all"
                style={{
                  width: `${runnerSteps.length ? (checkedSteps.size / runnerSteps.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        )}
      </section>

      <div className="divide-y divide-border overflow-hidden rounded-[20px] border border-border bg-card">
        {facts.map(([k, v]) => (
          <div key={k} className="flex items-center gap-4 px-5 py-3 text-sm">
            <span className="w-24 shrink-0 text-muted-foreground">{k}</span>
            <span className="flex-1 text-foreground">{v}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <QuietButton
          label={planned ? "Remove from today" : "Add to my plan"}
          icon={planned ? "minus" : "plus"}
          onClick={() => (planned ? removeFromPlan(id) : addToPlan(id))}
        />
        <QuietButton
          label={saved ? "Saved" : "Save for later"}
          icon={saved ? "bookmark.fill" : "bookmark"}
          onClick={() => toggleSaved(id)}
        />
      </div>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Steps</h2>
        <div className="space-y-2.5 rounded-[20px] border border-border bg-card p-5">
          {a.steps.map((s, i) => (
            <div key={i} className="flex gap-3 text-[15px]">
              <span className="tabular w-5 shrink-0 font-semibold text-muted-foreground">
                {i + 1}
              </span>
              <span className="flex-1 text-foreground">{s}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-1.5">
        <h2 className="lm-display text-xl">Done when</h2>
        <p className="text-[15px] text-foreground">{a.done}</p>
        {times > 0 ? (
          <p className="text-sm text-muted-foreground">
            You have done this {times} {times === 1 ? "time" : "times"}.
          </p>
        ) : null}
      </section>

      {!doneEntry && mode !== "reflection" ? (
        <section className="space-y-2">
          <h2 className="lm-display text-xl">Reflection</h2>
          <p className="text-sm text-muted-foreground">
            {a.reflect ?? "Anything you want to remember?"} Optional.
          </p>
          <textarea
            value={reflection}
            onChange={(e) => setReflection(e.target.value)}
            rows={2}
            placeholder="A line or two"
            className="w-full rounded-xl border border-border bg-card p-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </section>
      ) : doneEntry?.reflection ? (
        <section className="space-y-1.5">
          <h2 className="lm-display text-xl">Reflection</h2>
          <p className="rounded-[20px] border border-border bg-card p-4 text-[15px]">
            {doneEntry.reflection}
          </p>
        </section>
      ) : null}

      {source ? (
        <a
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-sm font-medium text-primary hover:underline"
        >
          Why this helps: {source.by}, {source.title}
        </a>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {planned && !doneEntry ? (
          <QuietButton
            label="Replace with another"
            icon="arrow.triangle.2.circlepath"
            onClick={swap}
          />
        ) : null}
        <QuietButton label="Not for me" icon="hand.thumbsdown" onClick={notForMe} />
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
        <div
          className={`pointer-events-auto flex w-full max-w-[640px] items-center gap-2 rounded-full p-2 ${glassClass}`}
        >
          {doneEntry ? (
            <>
              <span className="flex-1 pl-4 text-sm font-semibold text-foreground">
                Done today, +{doneEntry.xp} XP
              </span>
              <button
                type="button"
                onClick={() => undoCompletion(doneEntry.id)}
                className="min-h-[44px] rounded-full px-4 text-sm font-semibold text-primary hover:bg-secondary cursor-pointer"
              >
                Undo
              </button>
            </>
          ) : running ? (
            <>
              <div className="min-w-[74px] pl-4">
                <LiveTimer startedAt={p.session!.startedAt} />
              </div>
              <button
                type="button"
                onClick={endSession}
                className="min-h-[44px] px-3 text-sm text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Stop
              </button>
              <PrimaryButton
                label="Finish"
                icon="checkmark"
                onClick={finish}
                className="flex-1 rounded-full"
              />
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={finish}
                className="min-h-[44px] px-4 text-sm font-semibold text-foreground hover:opacity-75 cursor-pointer"
              >
                Mark done
              </button>
              <PrimaryButton
                label="Do now"
                icon="play.fill"
                onClick={() => startSession(id)}
                className="flex-1 rounded-full"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
