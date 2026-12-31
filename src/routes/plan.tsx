import { createFileRoute } from "@tanstack/react-router";
import { Fragment } from "react";

import { PageHeader, QuestRow, SliderField, ToggleRow } from "@/components/lifemaxxing/primitives";
import { planMinutes } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { domainOf, setPrefs } from "@/lib/store";
import { effortName, minutesText } from "@/lib/words";

export const Route = createFileRoute("/plan")({
  component: PlanPage,
});

const paceName = ["", "Very gentle", "Gentle", "Steady", "Stretching", "Ambitious"];

function PlanPage() {
  const d = useDay();
  const { p, plan } = d;
  const { prefs } = p;
  const planned = planMinutes(
    plan.map((a) => a.id),
    d.all,
  );
  const weekly = prefs.sessionsPerWeek * prefs.sessionMinutes;

  return (
    <div className="space-y-6">
      <PageHeader backTo="/" title="My plan" />

      <p className="text-muted-foreground">Move a slider and today's plan changes straight away.</p>

      <div className="rounded-[20px] border border-border bg-card p-5">
        <p className="mb-1 text-sm text-muted-foreground">
          {prefs.paused
            ? "Paused"
            : `Today: ${plan.length} ${plan.length === 1 ? "activity" : "activities"}, ${minutesText(planned)}`}
        </p>
        {prefs.paused
          ? null
          : plan.map((a, i) => (
              <Fragment key={a.id}>
                {i > 0 ? <div className="h-px bg-border" /> : null}
                <QuestRow activity={a} done={d.done.has(a.id)} />
              </Fragment>
            ))}
      </div>

      <section className="space-y-3">
        <h2 className="lm-display text-xl">Time</h2>
        <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
          <div className="py-4">
            <SliderField
              label="Time each day"
              value={prefs.dailyMinutes}
              min={10}
              max={120}
              step={5}
              format={(v) => minutesText(v)}
              minLabel="10 min"
              maxLabel="2 h"
              onChange={(v) => setPrefs({ dailyMinutes: v }, true)}
            />
          </div>
          <div className="py-4">
            <SliderField
              label="Longest session"
              value={prefs.sessionMinutes}
              min={5}
              max={60}
              step={5}
              format={(v) => `${v} min`}
              minLabel="5 min"
              maxLabel="60 min"
              onChange={(v) => setPrefs({ sessionMinutes: v }, true)}
            />
          </div>
          <div className="py-4">
            <SliderField
              label="Sessions each week"
              value={prefs.sessionsPerWeek}
              min={1}
              max={7}
              format={(v) => `${v} ${v === 1 ? "session" : "sessions"}/week`}
              detail={`About ${minutesText(weekly)} a week at your longest session.`}
              onChange={(v) => setPrefs({ sessionsPerWeek: v })}
            />
          </div>
          <div className="py-4">
            <ToggleRow
              label="My weeks vary"
              detail="Suggestions stay short so they fit a busy week"
              value={prefs.varies}
              onChange={(v) =>
                setPrefs(
                  {
                    varies: v,
                    sessionMinutes: v ? Math.min(prefs.sessionMinutes, 15) : prefs.sessionMinutes,
                  },
                  true,
                )
              }
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="lm-display text-xl">Challenge</h2>
        <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
          <div className="py-4">
            <SliderField
              label="Effort"
              value={prefs.effort}
              min={1}
              max={3}
              format={(v) => effortName[v] ?? "Moderate"}
              detail="Gentle keeps to easy activities. Demanding allows harder ones, never unsafe ones."
              onChange={(v) => setPrefs({ effort: v }, true)}
            />
          </div>
          <div className="py-4">
            <SliderField
              label="Pace of progression"
              value={prefs.pace}
              min={1}
              max={5}
              format={(v) => paceName[v] ?? "Steady"}
              detail="Higher brings in activities from the next level up sooner."
              onChange={(v) => setPrefs({ pace: v }, true)}
            />
          </div>
        </div>
      </section>

      {prefs.domains.length > 1 ? (
        <section className="space-y-3">
          <h2 className="lm-display text-xl">Emphasis</h2>
          <p className="text-sm text-muted-foreground">
            How much each area shows up in suggestions.
          </p>
          <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
            {prefs.domains.map((id) => (
              <div key={id} className="py-4">
                <SliderField
                  label={domainOf(p, id).short}
                  value={prefs.emphasis[id] ?? 50}
                  min={0}
                  max={100}
                  step={10}
                  format={(v) => `${v}%`}
                  onChange={(v) => setPrefs({ emphasis: { ...prefs.emphasis, [id]: v } }, true)}
                />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="lm-display text-xl">Rest and runs</h2>
        <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
          <div className="py-4">
            <ToggleRow
              label="Show my run of active days"
              value={prefs.streaks}
              onChange={(v) => setPrefs({ streaks: v })}
            />
          </div>
          {prefs.streaks ? (
            <div className="py-4">
              <SliderField
                label="Rest days that keep a run"
                value={prefs.restDays}
                min={0}
                max={3}
                format={(v) => `${v} in a row`}
                detail="Missing more starts a new run. Nothing you earned is taken away."
                onChange={(v) => setPrefs({ restDays: v })}
              />
            </div>
          ) : null}
          <div className="py-4">
            <ToggleRow
              label="Pause my plan"
              detail="For holidays, illness or a heavy week"
              value={prefs.paused}
              onChange={(v) => setPrefs({ paused: v })}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
