import { createFileRoute } from "@tanstack/react-router";

import {
  DomainArt,
  Group,
  PageHeader,
  SegmentedControl,
  ToggleRow,
  WeekChart,
} from "@/components/lifemaxxing/primitives";
import { useDay, useSystemScheme } from "@/lib/hooks";
import { domainOf, setPrefs } from "@/lib/store";
import { accentOrder, accents, themeOrder, themes } from "@/lib/themes";

export const Route = createFileRoute("/appearance")({
  component: AppearancePage,
});

function AppearancePage() {
  const d = useDay();
  const { p } = d;
  const { prefs } = p;
  const systemScheme = useSystemScheme();
  const scheme: "light" | "dark" =
    prefs.appearance === "light" ? "light" : prefs.appearance === "dark" ? "dark" : systemScheme;
  const sample = domainOf(p, prefs.primary || "growth");
  const glassClass = prefs.reduceTransparency
    ? "lm-glass-solid"
    : prefs.glass === "clear"
      ? "lm-glass-clear"
      : "lm-glass";

  return (
    <div className="space-y-6">
      <PageHeader backTo="/profile" backLabel="Profile" title="Appearance" />

      <div className="relative">
        <DomainArt domain={sample} className="h-40 w-full" />
        <div className={`absolute inset-x-3 bottom-3 rounded-2xl px-4 py-3 ${glassClass}`}>
          <div className="text-sm font-semibold text-foreground">Controls float on glass</div>
          <div className="text-xs text-muted-foreground">
            {prefs.reduceTransparency
              ? "Solid, because Reduce transparency is on"
              : prefs.glass === "clear"
                ? "Clear: more of the picture shows through"
                : "Regular: more opaque, easier to read"}
          </div>
        </div>
      </div>

      <div className="rounded-[20px] border border-border bg-card p-5">
        <WeekChart
          stats={d.stats}
          today={d.today}
          target={prefs.sessionsPerWeek}
          density={prefs.density}
          height={64}
        />
      </div>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Theme</h2>
        <Group>
          {themeOrder.map((id) => {
            const t = themes[id][scheme];
            const on = prefs.theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPrefs({ theme: id, accent: "theme" })}
                className="flex min-h-[64px] w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/50 cursor-pointer"
              >
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: t.background,
                    border: on ? `2px solid var(--primary)` : `1px solid var(--border)`,
                  }}
                >
                  <span className="h-4 w-4 rounded-full" style={{ backgroundColor: t.primary }} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`text-[15px] ${on ? "font-semibold" : "font-medium"}`}>
                    {themes[id].name}
                  </div>
                  <div className="text-xs text-muted-foreground">{themes[id].line}</div>
                </div>
              </button>
            );
          })}
        </Group>
      </section>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Appearance</h2>
        <SegmentedControl
          options={[
            { label: "System", value: "system" },
            { label: "Light", value: "light" },
            { label: "Dark", value: "dark" },
            { label: "Contrast", value: "contrast" },
          ]}
          value={prefs.appearance}
          onChange={(v) => setPrefs({ appearance: v })}
        />
        <p className="text-xs text-muted-foreground">
          System follows your device. Contrast increases text and border clarity.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Accent</h2>
        <div className="flex flex-wrap gap-3">
          {accentOrder.map((id) => {
            const on = prefs.accent === id;
            const color =
              id === "theme" ? themes[prefs.theme][scheme].primary : accents[id][scheme][0];
            const name = id === "theme" ? "Theme" : accents[id].name;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPrefs({ accent: id })}
                className="flex min-w-[54px] flex-col items-center gap-1.5 cursor-pointer"
              >
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full"
                  style={{ border: `2px solid ${on ? "var(--foreground)" : "transparent"}` }}
                >
                  <span
                    className="h-7 w-7 rounded-full border border-border"
                    style={{ backgroundColor: color }}
                  />
                </span>
                <span
                  className={`text-xs ${on ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                >
                  {name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Glass</h2>
        <SegmentedControl
          options={[
            { label: "Regular", value: "regular" },
            { label: "Clear", value: "clear" },
          ]}
          value={prefs.glass}
          onChange={(v) => setPrefs({ glass: v })}
        />
      </section>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Detail</h2>
        <SegmentedControl
          options={[
            { label: "Minimal", value: "minimal" },
            { label: "Expressive", value: "expressive" },
            { label: "Data-rich", value: "data" },
          ]}
          value={prefs.density}
          onChange={(v) => setPrefs({ density: v })}
        />
      </section>

      <section className="space-y-2.5">
        <h2 className="lm-display text-xl">Comfort</h2>
        <div className="divide-y divide-border rounded-[20px] border border-border bg-card px-5">
          <div className="py-4">
            <ToggleRow
              label="Reduce motion"
              value={prefs.reduceMotion}
              onChange={(v) => setPrefs({ reduceMotion: v })}
            />
          </div>
          <div className="py-4">
            <ToggleRow
              label="Larger text"
              value={prefs.largerText}
              onChange={(v) => setPrefs({ largerText: v })}
            />
          </div>
          <div className="py-4">
            <ToggleRow
              label="Reduce transparency"
              detail="Glass becomes a solid surface"
              value={prefs.reduceTransparency}
              onChange={(v) => setPrefs({ reduceTransparency: v })}
            />
          </div>
          <div className="py-4">
            <ToggleRow
              label="Low clutter"
              detail="Today shows only your list, focus and week"
              value={prefs.lowClutter}
              onChange={(v) => setPrefs({ lowClutter: v })}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
