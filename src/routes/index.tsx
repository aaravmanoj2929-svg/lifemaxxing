import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useState, type ReactNode } from "react";

import {
  DomainArt,
  Meter,
  PrimaryButton,
  QuestRow,
  QuietButton,
  SectionTitle,
  WeekChart,
} from "@/components/lifemaxxing/primitives";
import { addDays, daysBetween, milestones, planMinutes, skillStep, weekKeys } from "@/lib/engine";
import { useComplete, useDay } from "@/lib/hooks";
import { addToPlan, domainOf, setLighter, undoCompletion } from "@/lib/store";
import { archetypes } from "@/lib/themes";
import type { ModuleId } from "@/lib/types";
import { dailyMessage, greeting, minutesText } from "@/lib/words";

export const Route = createFileRoute("/")({
  component: TodayPage,
});

function LiveElapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(startedAt);
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [startedAt]);
  const sec = Math.max(0, Math.floor((now - startedAt) / 1000));
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return (
    <span className="tabular text-base font-semibold">
      {m}:{s}
    </span>
  );
}

function TodayPage() {
  const d = useDay();
  const { p, today, plan, done } = d;
  const { prefs } = p;
  const complete = useComplete();
  const [hour, setHour] = useState(9);

  useEffect(() => {
    setHour(new Date().getHours());
  }, []);

  const minimal = prefs.density === "minimal";
  const data = prefs.density === "data";

  const toggle = (id: string) => {
    const existing = d.doneToday.find((c) => c.activityId === id);
    if (existing) undoCompletion(existing.id);
    else complete(id);
  };

  const planned = planMinutes(
    plan.map((a) => a.id),
    d.all,
  );
  const allDone = plan.length > 0 && plan.every((a) => done.has(a.id));
  const session = p.session ? d.byId.get(p.session.activityId) : undefined;

  const quests = (large: boolean) => {
    if (!prefs.domains.length && !plan.length) {
      return (
        <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
          <h2 className="lm-display text-2xl">Nothing chosen yet</h2>
          <p className="text-muted-foreground">
            Pick an area you would like to get better at and today fills in around it.
          </p>
          <PrimaryButton label="Choose what to improve" to="/explore" />
        </div>
      );
    }
    if (prefs.paused) {
      return (
        <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
          <h2 className="lm-display text-2xl">Your plan is paused</h2>
          <p className="text-muted-foreground">
            Nothing is suggested while you are away. Everything you have done is kept.
          </p>
          <QuietButton label="Open my plan" to="/plan" />
        </div>
      );
    }
    const earnedToday = d.doneToday.reduce((s, c) => s + c.xp, 0);
    const tomorrow = d.ranked.find((r) => !done.has(r.activity.id));
    return (
      <div className="rounded-[20px] border border-border bg-card p-5">
        {allDone ? (
          <div className="mb-3 space-y-1">
            <h2 className="lm-display text-3xl text-foreground">That is today.</h2>
            <p className="text-sm text-muted-foreground">
              {d.doneToday.length} done,{" "}
              {minutesText(d.doneToday.reduce((s, c) => s + c.minutes, 0))}, +{earnedToday} XP. The
              rest of the day is yours.
            </p>
            {tomorrow ? (
              <p className="text-sm text-muted-foreground">
                Tomorrow could start with {tomorrow.activity.title}.
              </p>
            ) : null}
          </div>
        ) : (
          <p className="mb-1 text-sm text-muted-foreground">
            {d.lighter
              ? `Lighter day: ${minutesText(planned)} planned.`
              : `${minutesText(planned)} planned of your ${minutesText(prefs.dailyMinutes)}.`}
          </p>
        )}
        <div>
          {plan.map((a, i) => {
            const isNext = a.id === d.next?.id;
            return (
              <Fragment key={a.id}>
                {i > 0 ? <div className="ml-10 h-px bg-border" /> : null}
                <QuestRow
                  activity={a}
                  done={done.has(a.id)}
                  onToggle={() => toggle(a.id)}
                  strong={isNext}
                  picture={large && isNext}
                  note={isNext && !minimal ? d.reasons.get(a.id) : undefined}
                  trailing={
                    data
                      ? `${minutesText(a.minutes)} · +${Math.round(5 + a.minutes * (0.6 + 0.2 * a.effort))} XP`
                      : undefined
                  }
                />
              </Fragment>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <QuietButton
            label={d.lighter ? "Back to a full day" : "Make today lighter"}
            icon={d.lighter ? "sun.max" : "leaf"}
            onClick={() => setLighter(!d.lighter)}
          />
          <QuietButton label="Adjust my plan" icon="slider.horizontal.3" to="/plan" />
        </div>
      </div>
    );
  };

  const focus = (large: boolean) => {
    if (!prefs.primary) return null;
    const domain = domainOf(p, prefs.primary);
    const goal = p.goals.find((g) => g.domain === prefs.primary && g.status === "active");
    const count = p.completions.filter((c) => c.domain === prefs.primary).length;
    return (
      <Link
        to="/domain/$id"
        params={{ id: domain.id }}
        className="block overflow-hidden rounded-[20px] border border-border bg-card transition-transform hover:scale-[1.005]"
      >
        <DomainArt
          domain={domain}
          rounded="rounded-none"
          className={large ? "h-52 w-full" : "h-36 w-full"}
        />
        <div className="space-y-1 p-5">
          <span className="text-xs font-medium text-muted-foreground">Main focus</span>
          <h3 className="lm-display text-2xl text-foreground">{goal?.title ?? domain.name}</h3>
          <p className="text-sm text-muted-foreground">
            {goal ? `Next: ${goal.nextAction}` : `${skillStep(count).name}. ${domain.blurb}`}
          </p>
        </div>
      </Link>
    );
  };

  const special = () => {
    const kind = prefs.archetype;
    const title = archetypes[kind].special;
    if (kind === "scholar") {
      const due = d.ranked.filter((r) => r.reason.includes("spaced practice")).slice(0, 3);
      return (
        <section>
          <SectionTitle>{title}</SectionTitle>
          <div className="rounded-[20px] border border-border bg-card px-5 py-2">
            {due.length ? (
              due.map((r, i) => {
                const last = p.completions
                  .filter((c) => c.activityId === r.activity.id)
                  .map((c) => c.date)
                  .sort()
                  .pop();
                return (
                  <Fragment key={r.activity.id}>
                    {i > 0 ? <div className="h-px bg-border" /> : null}
                    <QuestRow
                      activity={r.activity}
                      note={last ? `Last done ${daysBetween(last, today)} days ago` : undefined}
                    />
                  </Fragment>
                );
              })
            ) : (
              <p className="py-4 text-sm text-muted-foreground">
                Nothing is due. What you practise will come back here after a few days.
              </p>
            )}
          </div>
        </section>
      );
    }
    if (kind === "athlete") {
      const days = new Set(p.completions.filter((c) => c.domain === "fitness").map((c) => c.date));
      let row = 0;
      for (let i = 0; i < 14; i++) {
        if (days.has(addDays(today, -i))) row++;
        else if (i > 0) break;
      }
      const restPlanned = plan.some((a) => a.id === "sl-rest");
      return (
        <section>
          <SectionTitle>{title}</SectionTitle>
          <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
            <p className="text-[15px] text-foreground">
              {row >= 3
                ? `${row} training days in a row. A rest day now helps the work settle.`
                : row > 0
                  ? `${row} training ${row === 1 ? "day" : "days"} in a row. You have room before you need a rest day.`
                  : "No training logged yesterday. Rested legs are ready when you are."}
            </p>
            {restPlanned ? (
              <p className="text-sm text-muted-foreground">A rest day is on today's list.</p>
            ) : (
              <QuietButton
                label="Add a rest day to today"
                icon="moon.zzz"
                onClick={() => addToPlan("sl-rest")}
              />
            )}
          </div>
        </section>
      );
    }
    if (kind === "creator") {
      const week = new Set(weekKeys(today));
      const goals = p.goals.filter((g) => g.status === "active");
      return (
        <section>
          <SectionTitle action={{ label: "All goals", to: "/goals" }}>{title}</SectionTitle>
          <div className="space-y-4 rounded-[20px] border border-border bg-card p-5">
            {goals.length ? (
              goals.map((g) => {
                const n = p.completions.filter(
                  (c) => c.domain === g.domain && week.has(c.date),
                ).length;
                return (
                  <Meter
                    key={g.id}
                    label={g.title}
                    value={Math.min(n, g.perWeek)}
                    max={g.perWeek}
                    valueText={`${n} of ${g.perWeek} this week`}
                  />
                );
              })
            ) : (
              <p className="text-sm text-muted-foreground">
                Give a project a name and it shows up here with its week.
              </p>
            )}
          </div>
        </section>
      );
    }
    if (kind === "builder") {
      const open = milestones(p.completions, p.reviews.length, today)
        .filter((m) => !m.earned)
        .slice(0, 3);
      return (
        <section>
          <SectionTitle action={{ label: "Progress", to: "/progress" }}>{title}</SectionTitle>
          <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
            {open.length ? (
              open.map((m, i) => (
                <div key={m.id} className="flex min-h-[56px] items-center gap-3 py-3">
                  <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-secondary text-xs font-bold">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-medium text-foreground">{m.title}</div>
                    <div className="text-[13px] text-muted-foreground">{m.detail}</div>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-4 text-sm text-muted-foreground">
                Every milestone so far is reached.
              </p>
            )}
          </div>
        </section>
      );
    }
    if (kind === "explorer") {
      const tried = new Set(p.completions.map((c) => c.activityId));
      const fresh = d.ranked
        .filter((r) => !tried.has(r.activity.id) && !plan.includes(r.activity))
        .slice(0, 3);
      return (
        <section>
          <SectionTitle action={{ label: "Explore", to: "/explore" }}>{title}</SectionTitle>
          <div className="rounded-[20px] border border-border bg-card px-5 py-2">
            {fresh.map((r, i) => (
              <Fragment key={r.activity.id}>
                {i > 0 ? <div className="h-px bg-border" /> : null}
                <QuestRow activity={r.activity} picture note="You have not tried this yet" />
              </Fragment>
            ))}
          </div>
        </section>
      );
    }
    const week = new Set(weekKeys(today));
    const per = prefs.domains.map((id) => ({
      id,
      minutes: p.completions
        .filter((c) => c.domain === id && week.has(c.date))
        .reduce((s, c) => s + c.minutes, 0),
    }));
    const top = Math.max(30, ...per.map((x) => x.minutes));
    const quiet = per.filter((x) => x.minutes === 0);
    return (
      <section>
        <SectionTitle>{title}</SectionTitle>
        <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
          {prefs.domains.length > 5 ? (
            <p className="text-sm text-muted-foreground">
              You have {prefs.domains.length} areas going. It is fine to let some rest for a while.
            </p>
          ) : null}
          {per.map((x) => (
            <Meter
              key={x.id}
              label={domainOf(p, x.id).short}
              value={x.minutes}
              max={top}
              valueText={minutesText(x.minutes)}
            />
          ))}
          {quiet.length && quiet.length < per.length && quiet[0] ? (
            <p className="text-sm text-muted-foreground">
              {domainOf(p, quiet[0].id).short} has had no time this week. Only if you want it to.
            </p>
          ) : null}
        </div>
      </section>
    );
  };

  const areas = () => {
    if (!prefs.domains.length) return null;
    return (
      <section>
        <SectionTitle>Your areas</SectionTitle>
        <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-2">
          {prefs.domains.map((id) => {
            const domain = domainOf(p, id);
            const count = p.completions.filter((c) => c.domain === id).length;
            return (
              <Link
                key={id}
                to="/domain/$id"
                params={{ id }}
                className="w-32 shrink-0 space-y-2 transition-opacity hover:opacity-80"
              >
                <DomainArt domain={domain} className="h-32 w-32" />
                <div>
                  <div className="text-sm font-semibold text-foreground">{domain.short}</div>
                  <div className="text-xs text-muted-foreground">{skillStep(count).name}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    );
  };

  const level = () => (
    <section>
      <SectionTitle>{`Level ${d.level.level}`}</SectionTitle>
      <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
        <Meter
          label={`Toward level ${d.level.level + 1}`}
          value={d.level.into}
          max={d.level.span}
          valueText={`${d.level.into} of ${d.level.span} XP`}
        />
        {prefs.streaks && d.run > 0 ? (
          <p className="text-sm text-muted-foreground">
            {d.run} active {d.run === 1 ? "day" : "days"} in your current run, rest days included.
          </p>
        ) : null}
      </div>
    </section>
  );

  const render: Record<ModuleId, (large: boolean) => ReactNode> = {
    quests,
    focus,
    week: (large) => (
      <section>
        <SectionTitle>This week</SectionTitle>
        <div className="rounded-[20px] border border-border bg-card p-5">
          <WeekChart
            stats={d.stats}
            today={today}
            target={prefs.sessionsPerWeek}
            density={prefs.density}
            height={large ? 116 : 72}
          />
        </div>
      </section>
    ),
    special,
    domains: areas,
    level,
  };

  const hidden = new Set<ModuleId>(prefs.lowClutter ? ["special", "domains", "level"] : []);
  const shown = prefs.modules.filter((m) => m.shown && !hidden.has(m.id));

  return (
    <div className="space-y-7">
      <div className="rounded-[22px] border border-border bg-card px-5 py-5">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-primary" />
          <span className="text-xs font-bold uppercase tracking-[0.16em] text-primary">
            TODAY / SMALL WINS
          </span>
        </div>
        <h1 className="lm-display text-[32px] leading-tight text-foreground">
          {greeting(hour)}
          {prefs.name ? `, ${prefs.name}` : ""}
        </h1>
        {minimal ? null : <p className="mt-1 text-muted-foreground">{dailyMessage(today)}</p>}
      </div>

      {session ? (
        <Link
          to="/activity/$id"
          params={{ id: session.id }}
          className="flex min-h-[58px] items-center justify-between gap-4 rounded-[20px] bg-primary px-5 py-3 text-primary-foreground transition-opacity hover:opacity-90"
        >
          <div className="min-w-0">
            <div className="text-xs opacity-80">In progress</div>
            <div className="truncate font-semibold">{session.title}</div>
          </div>
          <LiveElapsed startedAt={p.session!.startedAt} />
        </Link>
      ) : null}

      {shown.map((m) => {
        const body = render[m.id](m.large);
        if (!body) return null;
        return <div key={m.id}>{body}</div>;
      })}

      {p.sample ? (
        <div className="space-y-3 rounded-[20px] border border-dashed border-border bg-card/60 p-5">
          <p className="text-sm text-muted-foreground">
            {prefs.name} is an example profile with four weeks of sample history.
          </p>
          <QuietButton label="Set up my own" to="/onboarding" />
        </div>
      ) : null}
    </div>
  );
}
