import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import {
  PageHeader,
  PrimaryButton,
  SliderField,
  ToggleRow,
} from "@/components/lifemaxxing/primitives";
import { keyToDate } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { domainOf, newId, saveReview } from "@/lib/store";
import { minutesText } from "@/lib/words";

export const Route = createFileRoute("/review")({
  component: ReviewPage,
});

function ReviewPage() {
  const navigate = useNavigate();
  const d = useDay();
  const { p, today } = d;
  const [well, setWell] = useState("");
  const [hard, setHard] = useState("");
  const [next, setNext] = useState("");
  const [pause, setPause] = useState<string[]>([]);
  const [daily, setDaily] = useState(p.prefs.dailyMinutes);

  const week = new Set(d.stats.map((s) => s.key));
  const done = p.completions.filter((c) => week.has(c.date));
  const minutes = done.reduce((s, c) => s + c.minutes, 0);
  const per = new Map<string, number>();
  for (const c of done) per.set(c.domain, (per.get(c.domain) ?? 0) + 1);
  const top = [...per.entries()].sort((a, b) => b[1] - a[1]);
  const active = p.goals.filter((g) => g.status === "active");
  const summary = `${done.length} activities, ${minutesText(minutes)}`;

  const save = () => {
    saveReview(
      {
        id: newId(),
        date: today,
        well: well.trim(),
        hard: hard.trim(),
        next: next.trim(),
        summary,
      },
      { pause, lighter: daily < p.prefs.dailyMinutes, dailyMinutes: daily },
    );
    toast("Review saved. Next week is set.");
    navigate({ to: "/progress" });
  };

  return (
    <div className="space-y-6">
      <PageHeader backTo="/progress" backLabel="Progress" title="Weekly review" />

      <div className="space-y-1.5">
        <h1 className="lm-display text-[32px] leading-tight">Your week</h1>
        <p className="text-muted-foreground">
          {done.length
            ? `You did ${summary} across ${d.stats.filter((s) => s.count).length} days.`
            : "A quiet week. That happens, and it is a fine place to start from."}
          {top.length
            ? ` Most of it went to ${top
                .slice(0, 2)
                .map(([id]) => domainOf(p, id).short)
                .join(" and ")}.`
            : ""}
        </p>
      </div>

      <section className="space-y-4 rounded-[20px] border border-border bg-card p-5">
        <h2 className="lm-display text-xl">Look back</h2>
        <div className="space-y-1.5">
          <label className="text-sm text-muted-foreground">What went well?</label>
          <textarea
            rows={2}
            value={well}
            onChange={(e) => setWell(e.target.value)}
            placeholder="Anything, however small"
            className="w-full rounded-xl bg-secondary p-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm text-muted-foreground">What felt difficult?</label>
          <textarea
            rows={2}
            value={hard}
            onChange={(e) => setHard(e.target.value)}
            placeholder="No judgement, just noticing"
            className="w-full rounded-xl bg-secondary p-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm text-muted-foreground">
            What do you want to continue, change or pause?
          </label>
          <textarea
            rows={2}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className="w-full rounded-xl bg-secondary p-3 text-[15px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-[20px] border border-border bg-card p-5">
        <h2 className="lm-display text-xl">Next week</h2>
        <SliderField
          label="Time each day"
          value={daily}
          min={10}
          max={120}
          step={5}
          format={(v) => minutesText(v)}
          detail={
            daily < p.prefs.dailyMinutes
              ? "A lighter week. Good call if this one was heavy."
              : daily > p.prefs.dailyMinutes
                ? "A fuller week. Keep a rest day in it."
                : "Same as this week."
          }
          onChange={setDaily}
        />
        {active.length ? (
          <div className="divide-y divide-border pt-1">
            {active.map((g) => (
              <div key={g.id} className="py-3">
                <ToggleRow
                  label={g.title}
                  detail={pause.includes(g.id) ? "Pausing for now" : "Continuing"}
                  value={!pause.includes(g.id)}
                  onChange={(on) =>
                    setPause((x) => (on ? x.filter((i) => i !== g.id) : [...x, g.id]))
                  }
                />
              </div>
            ))}
          </div>
        ) : null}
        <PrimaryButton label="Save and set next week" onClick={save} />
      </section>

      {p.reviews.length ? (
        <section className="space-y-3">
          <h2 className="lm-display text-xl">Earlier reviews</h2>
          {[...p.reviews]
            .reverse()
            .slice(0, 6)
            .map((r) => (
              <div
                key={r.id}
                className="space-y-1 rounded-[20px] border border-border bg-card p-5 text-[15px]"
              >
                <div className="text-sm text-muted-foreground">
                  {keyToDate(r.date).toLocaleDateString(undefined, {
                    month: "long",
                    day: "numeric",
                  })}{" "}
                  · {r.summary}
                </div>
                {r.well ? <p>Went well: {r.well}</p> : null}
                {r.hard ? <p>Difficult: {r.hard}</p> : null}
                {r.next ? <p>Next: {r.next}</p> : null}
              </div>
            ))}
        </section>
      ) : null}
    </div>
  );
}
