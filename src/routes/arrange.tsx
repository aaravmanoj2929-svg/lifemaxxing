import { createFileRoute } from "@tanstack/react-router";

import { Chip, Group, PageHeader, QuietButton } from "@/components/lifemaxxing/primitives";
import { AppIcon } from "@/lib/icons";
import { defaultModules } from "@/lib/samples";
import { setPrefs, useProfile } from "@/lib/store";
import { archetypeOrder, archetypes } from "@/lib/themes";
import type { ModuleId } from "@/lib/types";

export const Route = createFileRoute("/arrange")({
  component: ArrangePage,
});

function ArrangePage() {
  const p = useProfile();
  const { modules, archetype } = p.prefs;

  const names: Record<ModuleId, string> = {
    quests: "Today's list",
    focus: "Main focus",
    week: "This week",
    special: archetypes[archetype].special,
    domains: "Your areas",
    level: "Level",
  };

  const move = (i: number, by: number) => {
    const next = [...modules];
    const [m] = next.splice(i, 1);
    if (!m) return;
    next.splice(i + by, 0, m);
    setPrefs({ modules: next });
  };

  const patch = (i: number, change: Partial<(typeof modules)[number]>) =>
    setPrefs({
      modules: modules.map((m, j) => (j === i ? { ...m, ...change } : m)),
    });

  return (
    <div className="space-y-6">
      <PageHeader backTo="/profile" backLabel="Profile" title="Today layout" />

      <p className="text-muted-foreground">
        A starting layout only decides what leads. Nothing is locked: reorder, hide and resize as
        you like.
      </p>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Starting layout</h2>
        <div className="flex flex-wrap gap-2">
          {archetypeOrder.map((id) => (
            <Chip
              key={id}
              label={archetypes[id].name.replace("The ", "")}
              selected={archetype === id}
              onClick={() => setPrefs({ archetype: id, modules: defaultModules(id) })}
            />
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{archetypes[archetype].line}</p>
      </section>

      <section className="space-y-3">
        <h2 className="lm-display text-xl">On Today</h2>
        <Group>
          {modules.map((m, i) => (
            <div key={m.id} className="flex min-h-[60px] items-center gap-1 px-4 py-2">
              <div className="min-w-0 flex-1">
                <div
                  className={
                    m.shown
                      ? "text-[15px] font-medium text-foreground"
                      : "text-[15px] text-muted-foreground"
                  }
                >
                  {names[m.id]}
                </div>
                <div className="text-xs text-muted-foreground">
                  {m.shown ? (m.large ? "Large" : "Compact") : "Hidden"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => patch(i, { large: !m.large })}
                className="rounded-lg bg-secondary px-2.5 py-1.5 text-xs font-medium text-foreground cursor-pointer"
              >
                {m.large ? "Compact" : "Large"}
              </button>
              <button
                type="button"
                onClick={() => patch(i, { shown: !m.shown })}
                aria-label={m.shown ? `Hide ${names[m.id]}` : `Show ${names[m.id]}`}
                className={`flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary cursor-pointer ${
                  m.shown ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <AppIcon name={m.shown ? "eye" : "eye.slash"} className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={i === 0}
                onClick={() => move(i, -1)}
                aria-label={`Move ${names[m.id]} up`}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
              >
                <AppIcon name="chevron.up" className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={i === modules.length - 1}
                onClick={() => move(i, 1)}
                aria-label={`Move ${names[m.id]} down`}
                className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-secondary disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed"
              >
                <AppIcon name="chevron.down" className="h-4 w-4" />
              </button>
            </div>
          ))}
        </Group>
        <QuietButton
          label="Back to this layout's order"
          onClick={() => setPrefs({ modules: defaultModules(archetype) })}
        />
      </section>
    </div>
  );
}
