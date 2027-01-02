import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Fragment, useCallback, useMemo, useState } from "react";
import { useWebMCP } from "use-webmcp-tool";

import { Chip, DomainArt, QuestRow } from "@/components/lifemaxxing/primitives";
import { domains } from "@/lib/domains";
import { isActivityRelevant } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { AppIcon } from "@/lib/icons";
import { domainOf, setPrefs } from "@/lib/store";
import { minutesText } from "@/lib/words";

export const Route = createFileRoute("/explore")({
  component: ExplorePage,
});

type Filter = "all" | "quick" | "study" | "focus" | "saved" | "mine";
const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "For you" },
  { id: "quick", label: "Quick ≤10 min" },
  { id: "study", label: "Study" },
  { id: "focus", label: "Focus" },
  { id: "saved", label: "Saved" },
  { id: "mine", label: "My own" },
];

function ExplorePage() {
  const d = useDay();
  const { p } = d;
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const searching = query.trim() !== "" || filter !== "all";
  const visible = useMemo(() => {
    const chosen = new Set(p.prefs.domains);
    return d.all.filter((a) => isActivityRelevant(a, p.prefs, chosen));
  }, [d.all, p.prefs]);

  const match = useCallback(
    (text: string, f: Filter) => {
      const q = text.trim().toLowerCase();
      return visible.filter((a) => {
        if (f === "quick" && a.minutes > 10) return false;
        if (f === "study" && a.domain !== "academics") return false;
        if (f === "focus" && a.domain !== "focus") return false;
        if (f === "saved" && !p.saved.includes(a.id)) return false;
        if (f === "mine" && !a.custom) return false;
        if (!q) return true;
        const dom = domainOf(p, a.domain);
        return `${a.title} ${a.benefit} ${dom.name}`.toLowerCase().includes(q);
      });
    },
    [p, visible],
  );
  const results = useMemo(
    () => (searching ? match(query, filter) : []),
    [filter, match, query, searching],
  );

  // Lets an assistant built into the browser search this page the same way the search box and chips do.
  useWebMCP({
    name: "search_explore",
    description:
      "Search the activities on the Explore page by text and filter chip, and show the results on the page.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Text to search for. Omit or leave empty for no text search.",
        },
        filter: {
          type: "string",
          enum: filters.map((f) => f.id),
          description:
            "Filter chip: all (For you), quick (10 minutes or less), study, focus, saved, mine (my own).",
        },
      },
    },
    async execute(args: { query?: unknown; filter?: unknown }) {
      const text = args.query === undefined ? "" : args.query;
      const f = args.filter === undefined ? "all" : args.filter;
      if (typeof text !== "string") throw new Error("query must be text.");
      const chosen = filters.find((x) => x.id === f);
      if (!chosen)
        throw new Error("filter must be one of: " + filters.map((x) => x.id).join(", ") + ".");
      const found = match(text, chosen.id);
      setQuery(text);
      setFilter(chosen.id);
      if (!text.trim() && chosen.id === "all")
        return "Search cleared. The page shows the life areas again.";
      return found.length
        ? found.map((a) => `${a.id}: ${a.title} (${a.minutes} min)`).join("\n")
        : "No activities matched.";
    },
  });

  const surprise = () => {
    const pool = visible.filter((a) => !p.dismissed.includes(a.id));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) navigate({ to: "/activity/$id", params: { id: pick.id } });
  };

  const tiles = [...domains, ...p.customDomains.map((c) => domainOf(p, c.id))];
  const ready = d.ranked[0]?.activity;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="lm-display text-[32px] leading-tight text-foreground">
            Explore what fits.
          </h1>
          <p className="text-sm text-muted-foreground">
            {p.prefs.lifeStage === "school" || p.prefs.lifeStage === "university"
              ? "Study, focus, rest, and small wins for your actual week."
              : "Find one useful thing to do next."}
          </p>
        </div>
        <button
          type="button"
          onClick={surprise}
          aria-label="Surprise me"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-card text-primary transition-colors hover:bg-secondary cursor-pointer"
        >
          <AppIcon name="shuffle" className="h-5 w-5" />
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Chip
          label="For you"
          selected={!p.prefs.showAllActivities}
          onClick={() => setPrefs({ showAllActivities: false })}
        />
        <Chip
          label="Show all areas"
          selected={p.prefs.showAllActivities}
          onClick={() => setPrefs({ showAllActivities: true })}
        />
      </div>

      {!searching && ready ? (
        <Link
          to="/activity/$id"
          params={{ id: ready.id }}
          className="block rounded-[22px] bg-primary p-5 text-primary-foreground transition-opacity hover:opacity-90"
        >
          <span className="text-xs font-semibold uppercase tracking-[0.14em] opacity-85">
            Ready to do now
          </span>
          <h2 className="mt-1 text-[22px] font-semibold leading-snug">{ready.title}</h2>
          <p className="mt-1 text-sm opacity-85">
            {minutesText(ready.minutes)} · {ready.benefit}
          </p>
        </Link>
      ) : null}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search activities"
        aria-label="Search activities"
        className="w-full rounded-2xl border border-border bg-card px-4 py-3 text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
      />

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {filters.map((f) => (
          <Chip
            key={f.id}
            label={f.label}
            selected={filter === f.id}
            onClick={() => setFilter(f.id)}
          />
        ))}
      </div>

      {searching ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {results.length} {results.length === 1 ? "activity" : "activities"}
          </p>
          {results.length ? (
            <div className="rounded-[20px] border border-border bg-card px-5 py-2">
              {results.map((item, i) => (
                <Fragment key={item.id}>
                  {i > 0 ? <div className="h-px bg-border" /> : null}
                  <QuestRow activity={item} picture />
                </Fragment>
              ))}
            </div>
          ) : (
            <div className="space-y-3 rounded-[20px] border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                Nothing matches yet. Try another word, or add your own activity.
              </p>
              <Link to="/add">
                <Chip label="Add your own" icon="plus" />
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-3">
          {tiles.map((dom) => {
            const acts = visible.filter((a) => a.domain === dom.id);
            const mins = acts.map((a) => a.minutes);
            const chosen = p.prefs.domains.includes(dom.id);
            return (
              <Link
                key={dom.id}
                to="/domain/$id"
                params={{ id: dom.id }}
                className="group space-y-2 transition-opacity hover:opacity-85"
              >
                <DomainArt domain={dom} className="aspect-square w-full" />
                <div className="space-y-0.5">
                  <div className="text-[15px] font-semibold text-foreground">{dom.short}</div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{dom.blurb}</p>
                  <p
                    className={`text-xs ${chosen ? "font-semibold text-primary" : "text-muted-foreground"}`}
                  >
                    {chosen ? "Yours · " : ""}
                    {acts.length
                      ? `${acts.length} activities, ${minutesText(Math.min(...mins))} to ${minutesText(Math.max(...mins))}`
                      : "Add your own"}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
