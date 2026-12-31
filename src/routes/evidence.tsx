import { createFileRoute } from "@tanstack/react-router";

import { Group, PageHeader } from "@/components/lifemaxxing/primitives";
import { sources } from "@/lib/domains";
import { AppIcon } from "@/lib/icons";

export const Route = createFileRoute("/evidence")({
  component: EvidencePage,
});

function EvidencePage() {
  return (
    <div className="space-y-6">
      <PageHeader backTo="/profile" backLabel="Profile" title="How it works" />

      <div className="space-y-2">
        <h1 className="lm-display text-[32px] leading-tight">
          Build a better life, one meaningful action at a time.
        </h1>
        <p className="text-muted-foreground">
          You decide what better means. Nothing here is mandatory, and rest counts as progress.
        </p>
      </div>

      <section className="space-y-2 rounded-[20px] border border-border bg-card p-5 text-[15px]">
        <h2 className="lm-display text-xl">How suggestions are chosen</h2>
        <p>
          Suggestions follow simple rules, not an AI model. An activity ranks higher when it is in
          an area you chose, matches the level you set, fits your time and effort sliders, suits
          what motivates you, and has not been done in the last day.
        </p>
        <p>
          For learning and practice areas, something you did three or more days ago is nudged back
          up, because spaced practice works better than cramming.
        </p>
        <p>
          Every suggestion says why it is there. You can replace it, hide it for good, or ignore it.
          Your goals never change unless you change them.
        </p>
      </section>

      <section className="space-y-2 rounded-[20px] border border-border bg-card p-5 text-[15px]">
        <h2 className="lm-display text-xl">XP, levels and runs</h2>
        <p>
          XP comes only from finishing an activity: longer and more demanding ones earn more.
          Opening the app earns nothing.
        </p>
        <p>
          A run counts your active days and treats up to the number of rest days you choose as part
          of it. A longer gap starts a new run and removes nothing. There is no overall life score.
        </p>
      </section>

      <section className="space-y-2 rounded-[20px] border border-border bg-card p-5 text-[15px]">
        <h2 className="lm-display text-xl">Care</h2>
        <p>
          LifeMaxxing does not diagnose or treat any condition, and offers no diets, supplement
          plans or personalised financial advice. If something feels serious, please talk to a
          qualified professional or a trusted adult.
        </p>
      </section>

      <section className="space-y-2 rounded-[20px] border border-border bg-card p-5 text-[15px]">
        <h2 className="lm-display text-xl">Your data</h2>
        <p>
          Everything you enter stays in your browser's local storage. There is no account required
          and nothing is shared.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Evidence behind the activities</h2>
        <Group>
          {Object.entries(sources).map(([id, s]) => (
            <a
              key={id}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[58px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/50"
            >
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium text-foreground">{s.title}</div>
                <div className="text-xs text-muted-foreground">{s.by}</div>
              </div>
              <AppIcon name="chevron.right" className="h-4 w-4 shrink-0 text-muted-foreground/70" />
            </a>
          ))}
        </Group>
      </section>
    </div>
  );
}
