import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Fragment } from "react";

import {
  DomainArt,
  Group,
  GroupRow,
  Meter,
  PageHeader,
  PrimaryButton,
  QuestRow,
  QuietButton,
  SegmentedControl,
} from "@/components/lifemaxxing/primitives";
import { sources } from "@/lib/domains";
import { skillNames, skillStep } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { domainOf, setPrefs } from "@/lib/store";
import type { Level } from "@/lib/types";
import { pathName } from "@/lib/words";

export const Route = createFileRoute("/domain/$id")({
  component: DomainDetailPage,
});

const order: Level[] = ["new", "building", "experienced"];

function DomainDetailPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const d = useDay();
  const { p } = d;
  const domain = domainOf(p, id);
  const chosen = p.prefs.domains.includes(id);
  const acts = d.all.filter((a) => a.domain === id);
  const count = p.completions.filter((c) => c.domain === id).length;
  const skill = skillStep(count);
  const mine = p.prefs.levels[id] ?? "new";
  const goals = p.goals.filter((g) => g.domain === id);

  const toggle = () => {
    const next = chosen ? p.prefs.domains.filter((x) => x !== id) : [...p.prefs.domains, id];
    setPrefs(
      {
        domains: next,
        primary: chosen && p.prefs.primary === id ? (next[0] ?? "") : p.prefs.primary || id,
        secondary: p.prefs.secondary.filter((x) => x !== id),
      },
      true,
    );
  };

  const noteSource = domain.note ? sources[domain.note.source] : undefined;

  return (
    <div className="space-y-6">
      <PageHeader backTo="/explore" backLabel="Explore" title={domain.short} />

      <DomainArt domain={domain} className="h-56 w-full" />

      <div className="space-y-2">
        <h1 className="lm-display text-[32px] leading-tight text-foreground">{domain.name}</h1>
        <p className="text-muted-foreground">{domain.blurb}</p>
        {domain.includes.length ? (
          <p className="text-sm text-muted-foreground">
            Can include {domain.includes.join(", ").toLowerCase()}.
          </p>
        ) : null}
      </div>

      <div>
        {chosen ? (
          <QuietButton label="Remove from my areas" onClick={toggle} />
        ) : (
          <PrimaryButton label="Add to my areas" icon="plus" onClick={toggle} />
        )}
      </div>

      {chosen ? (
        <section className="space-y-4 rounded-[20px] border border-border bg-card p-5">
          <h2 className="lm-display text-xl">Where you are</h2>
          <SegmentedControl
            options={order.map((l) => ({ label: pathName[l], value: l }))}
            value={mine}
            onChange={(l) => setPrefs({ levels: { ...p.prefs.levels, [id]: l } }, true)}
          />
          <Meter
            label={skill.name}
            value={skill.step}
            max={5}
            valueText={
              skill.toNext
                ? `${skill.toNext} more to ${skillNames[skill.step + 1]}`
                : `${count} sessions`
            }
          />
          {p.prefs.primary !== id ? (
            <QuietButton
              label="Make this my main focus"
              onClick={() =>
                setPrefs(
                  {
                    primary: id,
                    secondary: [p.prefs.primary, ...p.prefs.secondary]
                      .filter((x) => x && x !== id)
                      .slice(0, 2),
                  },
                  true,
                )
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">This is your main focus.</p>
          )}
        </section>
      ) : null}

      <section className="space-y-2">
        <h2 className="lm-display text-xl">Goals</h2>
        <Group>
          {goals.map((g) => (
            <GroupRow
              key={g.id}
              title={g.title}
              detail={g.status === "paused" ? "Paused" : `Next: ${g.nextAction}`}
              onClick={() => navigate({ to: "/goals", search: { edit: g.id } })}
            />
          ))}
          {domain.goals
            .filter((t) => !goals.some((g) => g.title === t))
            .map((t) => (
              <GroupRow
                key={t}
                title={t}
                detail="Suggested goal"
                icon="plus.circle"
                onClick={() => navigate({ to: "/goals", search: { domain: id, title: t } })}
              />
            ))}
          <GroupRow
            title="Write my own goal"
            icon="square.and.pencil"
            onClick={() => navigate({ to: "/goals", search: { domain: id } })}
          />
        </Group>
      </section>

      {order.map((level) => {
        const list = acts.filter((a) => a.levels[0] === level);
        if (!list.length) return null;
        return (
          <section key={level} className="space-y-2">
            <h2 className="lm-display text-xl">{pathName[level]} pathway</h2>
            <div className="rounded-[20px] border border-border bg-card px-5 py-2">
              {list.map((a, i) => (
                <Fragment key={a.id}>
                  {i > 0 ? <div className="h-px bg-border" /> : null}
                  <QuestRow
                    activity={a}
                    note={`${a.frequency ?? "Whenever you like"}${
                      a.resources.length ? ` · needs ${a.resources.join(", ").toLowerCase()}` : ""
                    }`}
                  />
                </Fragment>
              ))}
            </div>
          </section>
        );
      })}

      {!acts.length ? (
        <section className="space-y-3 rounded-[20px] border border-border bg-card p-5">
          <h2 className="lm-display text-xl">Activities</h2>
          <p className="text-sm text-muted-foreground">
            This area is yours to fill. Add the first activity for it.
          </p>
          <PrimaryButton label="Add an activity" icon="plus" to="/add" />
        </section>
      ) : null}

      {domain.note ? (
        <section className="space-y-2 rounded-[20px] border border-border bg-card p-5">
          <h2 className="lm-display text-xl">Good to know</h2>
          <p className="text-sm text-foreground">{domain.note.text}</p>
          {noteSource ? (
            <a
              href={noteSource.url}
              target="_blank"
              rel="noreferrer"
              className="inline-block text-sm font-medium text-primary hover:underline"
            >
              Source: {noteSource.by}, {noteSource.title}
            </a>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
