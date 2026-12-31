import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Chip,
  Group,
  GroupRow,
  PageHeader,
  PrimaryButton,
  QuietButton,
} from "@/components/lifemaxxing/primitives";
import { domains as allDomains } from "@/lib/domains";
import { addDays, keyToDate } from "@/lib/engine";
import { useToday } from "@/lib/hooks";
import { AppIcon } from "@/lib/icons";
import { deleteGoal, domainOf, newId, prioritiseGoal, saveGoal, useProfile } from "@/lib/store";
import type { Goal } from "@/lib/types";

type GoalsSearch = {
  edit?: string | undefined;
  domain?: string | undefined;
  title?: string | undefined;
};

export const Route = createFileRoute("/goals")({
  validateSearch: (search: Record<string, unknown>): GoalsSearch => ({
    edit: typeof search["edit"] === "string" ? search["edit"] : undefined,
    domain: typeof search["domain"] === "string" ? search["domain"] : undefined,
    title: typeof search["title"] === "string" ? search["title"] : undefined,
  }),
  component: GoalsPage,
});

function GoalsPage() {
  const search = Route.useSearch();
  const p = useProfile();
  const today = useToday();
  const [editing, setEditing] = useState<Goal | null>(null);
  const [isExisting, setIsExisting] = useState(false);

  const choices = p.prefs.domains.length ? p.prefs.domains : allDomains.map((d) => d.id);

  const openNew = (domain?: string, title?: string) => {
    setIsExisting(false);
    setEditing({
      id: newId(),
      title: title ?? "",
      domain: domain ?? p.prefs.primary ?? choices[0] ?? "growth",
      outcome: "",
      nextAction: "",
      perWeek: 3,
      reviewDate: addDays(today, 14),
      status: "active",
    });
  };

  const openEdit = (g: Goal) => {
    setIsExisting(true);
    setEditing({ ...g });
  };

  useEffect(() => {
    if (search.edit) {
      const found = p.goals.find((g) => g.id === search.edit);
      if (found) openEdit(found);
    } else if (search.domain || search.title) {
      openNew(search.domain, search.title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.edit, search.domain, search.title]);

  const active = p.goals.filter((g) => g.status === "active");
  const paused = p.goals.filter((g) => g.status === "paused");

  const renderRow = (g: Goal, i: number) => (
    <GroupRow
      key={g.id}
      title={g.title}
      detail={`${domainOf(p, g.domain).short} · ${g.perWeek}× a week · review ${keyToDate(
        g.reviewDate,
      ).toLocaleDateString(undefined, { month: "short", day: "numeric" })}${
        i === 0 && g.status === "active" ? " · first priority" : ""
      }`}
      onClick={() => openEdit(g)}
    />
  );

  const editingDomain = editing ? domainOf(p, editing.domain || choices[0] || "growth") : null;
  const templates =
    editing && editingDomain && !isExisting
      ? editingDomain.goals.filter((t) => t !== editing.title)
      : [];

  return (
    <div className="space-y-6">
      <PageHeader
        backTo="/profile"
        backLabel="Profile"
        title="Goals"
        right={
          <button
            type="button"
            onClick={() => openNew()}
            aria-label="New goal"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-card/85 text-primary shadow-sm ring-1 ring-border cursor-pointer"
          >
            <AppIcon name="plus" className="h-5 w-5" />
          </button>
        }
      />

      {!p.goals.length ? (
        <div className="space-y-3 rounded-[20px] border border-border bg-card p-6">
          <h2 className="lm-display text-2xl">No goals yet</h2>
          <p className="text-sm text-muted-foreground">
            A goal turns something you want into a clear outcome and one next step.
          </p>
          <PrimaryButton label="Write a goal" icon="plus" onClick={() => openNew()} />
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Open a goal to change it, pause it, put it first or remove it.
          </p>
          {active.length ? (
            <section className="space-y-2">
              <h2 className="lm-display text-xl">Active</h2>
              <Group>{active.map(renderRow)}</Group>
            </section>
          ) : null}
          {paused.length ? (
            <section className="space-y-2">
              <h2 className="lm-display text-xl">Paused</h2>
              <Group>{paused.map(renderRow)}</Group>
            </section>
          ) : null}
          <PrimaryButton label="New goal" icon="plus" onClick={() => openNew()} />
        </>
      )}

      {editing ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setEditing(null)}
        >
          <div
            className="max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-[24px] border border-border bg-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="lm-display text-2xl">{isExisting ? "Edit goal" : "New goal"}</h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-sm font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm text-muted-foreground">What do you want?</label>
              <input
                type="text"
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                placeholder="In your own words"
                className="w-full rounded-xl bg-secondary px-4 py-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            {templates.length ? (
              <div className="flex flex-wrap gap-2">
                {templates.map((t) => (
                  <Chip key={t} label={t} onClick={() => setEditing({ ...editing, title: t })} />
                ))}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <span className="text-sm text-muted-foreground">Area</span>
              <div className="flex flex-wrap gap-2">
                {(choices.includes(editing.domain) ? choices : [editing.domain, ...choices]).map(
                  (id) => (
                    <Chip
                      key={id}
                      label={domainOf(p, id).short}
                      selected={editing.domain === id}
                      onClick={() => setEditing({ ...editing, domain: id })}
                    />
                  ),
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm text-muted-foreground">What will done look like?</label>
              <textarea
                rows={2}
                value={editing.outcome}
                onChange={(e) => setEditing({ ...editing, outcome: e.target.value })}
                placeholder="A clear outcome you could tick off"
                className="w-full rounded-xl bg-secondary px-4 py-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm text-muted-foreground">Smallest next step</label>
              <input
                type="text"
                value={editing.nextAction}
                onChange={(e) => setEditing({ ...editing, nextAction: e.target.value })}
                placeholder="Something you could do this week"
                className="w-full rounded-xl bg-secondary px-4 py-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm text-muted-foreground">Times a week</label>
                <div className="flex items-center justify-between rounded-xl bg-secondary px-2 py-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({ ...editing, perWeek: Math.max(1, editing.perWeek - 1) })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-card font-semibold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="tabular font-semibold">{editing.perWeek}×</span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({ ...editing, perWeek: Math.min(7, editing.perWeek + 1) })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-card font-semibold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm text-muted-foreground">Review on</label>
                <input
                  type="date"
                  value={editing.reviewDate}
                  onChange={(e) => setEditing({ ...editing, reviewDate: e.target.value })}
                  className="w-full rounded-xl bg-secondary px-3 py-2.5 text-sm text-foreground"
                />
              </div>
            </div>

            <PrimaryButton
              label={isExisting ? "Save changes" : "Add goal"}
              disabled={!editing.title.trim()}
              onClick={() => {
                saveGoal({
                  ...editing,
                  title: editing.title.trim(),
                  domain: editing.domain || choices[0] || "growth",
                  nextAction: editing.nextAction.trim() || "Decide the first small step",
                });
                toast(isExisting ? "Goal updated" : "Goal added");
                setEditing(null);
              }}
            />

            {isExisting ? (
              <div className="space-y-3 border-t border-border pt-4">
                <Group>
                  <GroupRow
                    icon={editing.status === "active" ? "pause" : "play"}
                    title={editing.status === "active" ? "Pause this goal" : "Resume this goal"}
                    detail="Pausing keeps everything you have done"
                    onClick={() => {
                      saveGoal({
                        ...editing,
                        status: editing.status === "active" ? "paused" : "active",
                      });
                      setEditing(null);
                    }}
                  />
                  {p.goals[0]?.id !== editing.id || p.prefs.primary !== editing.domain ? (
                    <GroupRow
                      icon="arrow.up"
                      title="Make this my first priority"
                      detail="Its area becomes your main focus"
                      onClick={() => {
                        prioritiseGoal(editing.id);
                        setEditing(null);
                      }}
                    />
                  ) : null}
                </Group>
                <QuietButton
                  destructive
                  icon="trash"
                  label="Remove goal"
                  onClick={() => {
                    const snapshot = editing;
                    deleteGoal(snapshot.id);
                    toast("Goal removed", {
                      action: { label: "Undo", onClick: () => saveGoal(snapshot) },
                    });
                    setEditing(null);
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
