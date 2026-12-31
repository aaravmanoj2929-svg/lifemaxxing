import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";

import { Group, GroupRow, QuietButton } from "@/components/lifemaxxing/primitives";
import { useDay } from "@/lib/hooks";
import { sampleOrder } from "@/lib/samples";
import {
  domainOf,
  eraseMine,
  resetExamples,
  resetMyProgress,
  switchProfile,
  useAppState,
} from "@/lib/store";
import { archetypes, themes } from "@/lib/themes";
import { minutesText } from "@/lib/words";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const d = useDay();
  const { p } = d;
  const state = useAppState();
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState<"erase" | "progress" | null>(null);
  const me = state.profiles["me"];
  const ids = [...(me ? ["me"] : []), ...sampleOrder];

  const heading = (g: string) => (
    <h2 className="mb-2 ml-3 text-sm font-medium text-muted-foreground">{g}</h2>
  );

  return (
    <div className="space-y-7">
      <div className="space-y-1">
        <h1 className="lm-display text-[32px] leading-tight text-foreground">
          {p.prefs.name || "You"}
        </h1>
        <p className="text-muted-foreground">
          Level {d.level.level} · {archetypes[p.prefs.archetype].name}
          {p.sample ? " · example" : ""}
        </p>
      </div>

      <section>
        {heading("Mine")}
        <Group>
          <GroupRow
            icon="slider.horizontal.3"
            title="My plan"
            value={`${minutesText(p.prefs.dailyMinutes)} a day`}
            to="/plan"
          />
          <GroupRow
            icon="flag"
            title="Goals"
            value={String(p.goals.filter((g) => g.status === "active").length)}
            to="/goals"
          />
          <GroupRow
            icon="square.grid.2x2"
            title="Areas and focus"
            value={p.prefs.primary ? domainOf(p, p.prefs.primary).short : "None yet"}
            detail={p.sample ? "Sets up your own profile" : undefined}
            to="/onboarding"
          />
          <GroupRow icon="book" title="Weekly review" to="/review" />
        </Group>
      </section>

      <section>
        {heading("Look and feel")}
        <Group>
          <GroupRow
            icon="paintpalette"
            title="Appearance"
            value={themes[p.prefs.theme].name}
            to="/appearance"
          />
          <GroupRow
            icon="list.bullet"
            title="Today layout"
            value={archetypes[p.prefs.archetype].name.replace("The ", "")}
            to="/arrange"
          />
        </Group>
      </section>

      <section>
        {heading("Preview another profile")}
        <Group>
          {ids.map((id) => {
            const x = state.profiles[id];
            if (!x) return null;
            return (
              <GroupRow
                key={id}
                title={
                  id === "me"
                    ? x.prefs.name || "My profile"
                    : `${x.prefs.name}, ${archetypes[x.prefs.archetype].name.replace("The ", "")}`
                }
                detail={id === "me" ? "Yours" : `Example · ${themes[x.prefs.theme].name} theme`}
                selected={state.activeId === id}
                onClick={() => switchProfile(id)}
              />
            );
          })}
        </Group>
        <p className="mt-2 ml-3 text-xs text-muted-foreground">
          Examples show how the app changes with different choices. Their history is made up.
        </p>
      </section>

      <section>
        {heading("About")}
        <Group>
          <GroupRow icon="info.circle" title="How LifeMaxxing works" to="/evidence" />
        </Group>
      </section>

      <section>
        {heading("Reset")}
        <Group>
          <GroupRow
            title="Reset example profiles"
            detail="Puts the three examples back as they were"
            onClick={() => {
              resetExamples();
              toast("Examples reset");
            }}
          />
          {!p.sample ? (
            <GroupRow
              title="Clear my progress"
              destructive
              onClick={() => setConfirm("progress")}
            />
          ) : null}
          {me ? (
            <GroupRow title="Erase my profile" destructive onClick={() => setConfirm("erase")} />
          ) : null}
        </Group>

        {confirm ? (
          <div className="mt-3 space-y-3 rounded-[20px] border border-border bg-card p-5">
            <div className="font-semibold text-foreground">
              {confirm === "erase"
                ? "Erase your profile, goals and history?"
                : "Clear everything you have completed?"}
            </div>
            <p className="text-sm text-muted-foreground">This cannot be undone.</p>
            <div className="flex gap-2">
              <QuietButton label="Cancel" onClick={() => setConfirm(null)} />
              <QuietButton
                destructive
                label={confirm === "erase" ? "Erase" : "Clear"}
                onClick={() => {
                  if (confirm === "erase") {
                    eraseMine();
                    navigate({ to: "/onboarding" });
                  } else {
                    resetMyProgress();
                    toast("Progress cleared");
                  }
                  setConfirm(null);
                }}
              />
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
