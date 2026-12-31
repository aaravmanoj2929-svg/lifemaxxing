import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

import {
  Chip,
  DomainArt,
  Group,
  PrimaryButton,
  QuestRow,
  SegmentedControl,
  SliderField,
  ToggleRow,
} from "@/components/lifemaxxing/primitives";
import { domains as allDomains } from "@/lib/domains";
import { buildPlan } from "@/lib/engine";
import { useToday } from "@/lib/hooks";
import { AppIcon } from "@/lib/icons";
import { ctxFor, defaultModules, planDefaults } from "@/lib/samples";
import {
  activitiesOf,
  addCustomDomain,
  beginOnboarding,
  domainOf,
  finishOnboarding,
  setPrefs,
  skipOnboarding,
  useAppState,
  useProfile,
} from "@/lib/store";
import { archetypeOrder, archetypes, suggestArchetype, themeOrder, themes } from "@/lib/themes";
import type { ArchetypeId, Level, Prefs } from "@/lib/types";
import { minutesText, motivations, obstacles } from "@/lib/words";

export const Route = createFileRoute("/onboarding")({
  component: OnboardingPage,
});

const STEPS = 8;
const levels: Level[] = ["new", "building", "experienced"];
const ages: { label: string; value: Prefs["ageBand"] }[] = [
  { label: "Under 16", value: "under16" },
  { label: "16 to 17", value: "16to17" },
  { label: "18 to 24", value: "18to24" },
  { label: "25+", value: "25plus" },
];
const stages = [
  { label: "School student", value: "school" as const },
  { label: "University / college", value: "university" as const },
  { label: "Working / gap year", value: "working" as const },
  { label: "Just exploring", value: "exploring" as const },
];
const studyFocuses = ["Exams", "Assignments", "Daily routine", "School + rest"];

function OnboardingPage() {
  const state = useAppState();
  const p = useProfile();
  const today = useToday();
  const navigate = useNavigate();

  const [step, setStep] = useState(state.onboarded ? 1 : 0);
  const [custom, setCustom] = useState("");
  const [other, setOther] = useState("");
  const [picked, setPicked] = useState(false);

  const { prefs } = p;

  useEffect(() => {
    beginOnboarding();
  }, []);

  const applyLayout = (a: ArchetypeId) =>
    setPrefs({
      archetype: a,
      theme: archetypes[a].theme,
      accent: "theme",
      modules: defaultModules(a),
    });

  const go = (rawTo: number) => {
    const forward = rawTo >= step;
    let to = rawTo;
    if (prefs.domains.length === 0) {
      if (forward && (to === 2 || to === 3)) to = 4;
      if (!forward && (to === 2 || to === 3)) to = 1;
    }
    if (to >= STEPS) {
      finishOnboarding();
      navigate({ to: "/" });
      return;
    }
    if (to < 0) return;
    if (to === 7 && !picked && !state.onboarded) {
      const primary = prefs.primary || prefs.domains[0] || "";
      if (!prefs.primary && primary) setPrefs({ primary });
      applyLayout(suggestArchetype(prefs.domains, primary));
    }
    setStep(to);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const preview = useMemo(() => {
    if (step !== 4 || p.id !== "me") return [];
    const acts = activitiesOf(p);
    const byId = new Map(acts.map((a) => [a.id, a]));
    return buildPlan(acts, ctxFor(p, today))
      .map((id) => byId.get(id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [step, p, today]);

  if (p.id !== "me") return null;

  const toggleList = (key: "motivations" | "obstacles", id: string) => {
    setPrefs({
      [key]: prefs[key].includes(id) ? prefs[key].filter((x) => x !== id) : [...prefs[key], id],
    });
  };

  const toggleDomain = (id: string) => {
    const on = prefs.domains.includes(id);
    const next = on ? prefs.domains.filter((x) => x !== id) : [...prefs.domains, id];
    setPrefs({
      domains: next,
      primary: on && prefs.primary === id ? "" : prefs.primary,
      secondary: prefs.secondary.filter((x) => x !== id),
    });
  };

  const setFocus = (id: string) => {
    if (prefs.primary === id) setPrefs({ primary: "" });
    else if (!prefs.primary)
      setPrefs({ primary: id, secondary: prefs.secondary.filter((x) => x !== id) });
    else if (prefs.secondary.includes(id))
      setPrefs({ secondary: prefs.secondary.filter((x) => x !== id) });
    else if (prefs.secondary.length < 2) setPrefs({ secondary: [...prefs.secondary, id] });
    else setPrefs({ primary: id, secondary: prefs.secondary });
  };

  const handleAddCustomDomain = () => {
    const trimmed = custom.trim();
    if (!trimmed) return;
    addCustomDomain(trimmed);
    setCustom("");
  };

  const handleAddObstacle = () => {
    const trimmed = other.trim();
    if (!trimmed) return;
    if (!prefs.obstacles.includes(trimmed)) {
      setPrefs({ obstacles: [...prefs.obstacles, trimmed] });
    }
    setOther("");
  };

  const leave = () => {
    skipOnboarding();
    navigate({ to: "/" });
  };

  const head = (title: string, line: string) => (
    <div className="mb-5 space-y-1.5">
      <h1 className="lm-display text-[32px] leading-tight" style={{ color: "var(--lm-burnt)" }}>
        {title}
      </h1>
      <p className="text-muted-foreground">{line}</p>
    </div>
  );

  const glassClass = prefs.reduceTransparency
    ? "lm-glass-solid"
    : prefs.glass === "clear"
      ? "lm-glass-clear"
      : "lm-glass";

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1">
          {Array.from({ length: STEPS }, (_, i) => (
            <span
              key={i}
              className="h-1 flex-1 rounded-full transition-colors"
              style={{ backgroundColor: i <= step ? "var(--lm-burnt)" : "var(--secondary)" }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={leave}
          className="shrink-0 text-sm font-medium text-primary hover:opacity-75 cursor-pointer"
        >
          {state.onboarded ? "Close" : prefs.domains.length ? "Finish later" : "Look around first"}
        </button>
      </div>

      {step === 0 ? (
        <div className="space-y-6 pt-2">
          <div className="grid grid-cols-3 gap-2.5">
            {["growth", "fitness", "creativity"].map((id, i) => (
              <div
                key={id}
                className={
                  i === 0
                    ? "-rotate-2 translate-y-2"
                    : i === 2
                      ? "rotate-2 translate-y-2"
                      : "-translate-y-1"
                }
              >
                <DomainArt domain={domainOf(p, id)} className="aspect-[3/4] w-full shadow-md" />
              </div>
            ))}
          </div>
          <div className="space-y-2 pt-3">
            <h1
              className="lm-display text-[44px] leading-none"
              style={{ color: "var(--lm-burnt)" }}
            >
              LifeMaxxing
            </h1>
            <p className="font-serif text-[22px] italic text-foreground">
              Build a better life, one meaningful action at a time.
            </p>
            <p className="text-muted-foreground">
              Choose what you want to get better at. You get a short list for today, sized to the
              time you have, and room for rest.
            </p>
          </div>
          <div className="space-y-4 pt-2">
            <h2 className="lm-display text-xl" style={{ color: "var(--lm-burnt)" }}>
              How a day goes
            </h2>
            {[
              [
                "Pick what matters",
                "Fifteen areas, from study to sleep. Choose a few, or name your own.",
              ],
              [
                "Get a short list",
                "A handful of small actions that fit the minutes you actually have.",
              ],
              ["Rest counts", "A lighter day or a day off keeps your rhythm. Nothing resets."],
            ].map(([title, line], i) => (
              <div key={title} className="flex gap-3.5">
                <span
                  className="lm-display w-7 text-3xl leading-none"
                  style={{ color: "var(--lm-burnt)" }}
                >
                  {i + 1}
                </span>
                <div>
                  <div className="font-semibold text-foreground">{title}</div>
                  <p className="text-sm text-muted-foreground">{line}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div>
          {head(
            "What would you like to improve?",
            "Pick any that matter to you. None are required, and you can change them later.",
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[...allDomains, ...p.customDomains.map((x) => domainOf(p, x.id))].map((dom) => {
              const on = prefs.domains.includes(dom.id);
              return (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => toggleDomain(dom.id)}
                  className="space-y-1.5 text-left cursor-pointer"
                >
                  <div
                    className={`relative rounded-[18px] p-0.5 transition-all ${
                      on ? "ring-2 ring-primary" : "ring-1 ring-transparent"
                    }`}
                  >
                    <DomainArt
                      domain={dom}
                      className={`aspect-[10/7] w-full ${on ? "opacity-100" : "opacity-85"}`}
                    />
                    <span
                      className={`absolute top-2.5 right-2.5 flex h-6 w-6 items-center justify-center rounded-full border ${
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-black/20 bg-white/85 text-transparent"
                      }`}
                    >
                      <AppIcon name="checkmark" className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div
                    className={`text-sm leading-snug ${on ? "font-bold text-foreground" : "text-foreground/90"}`}
                  >
                    {dom.name}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-6 space-y-2">
            <p className="text-sm text-muted-foreground">Something else? Name your own area.</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddCustomDomain()}
                placeholder="Chess, gardening, my band"
                className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground"
              />
              <button
                type="button"
                disabled={!custom.trim()}
                onClick={handleAddCustomDomain}
                className="rounded-xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40 cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div>
          {head(
            "What matters most right now?",
            "Tap one for your main focus, then up to two more. Tap again to clear.",
          )}
          <Group>
            {prefs.domains.map((id) => {
              const role =
                prefs.primary === id
                  ? "Main focus"
                  : prefs.secondary.includes(id)
                    ? "Also important"
                    : "";
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFocus(id)}
                  className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-secondary/50 cursor-pointer"
                >
                  <span className={role ? "font-semibold" : ""}>{domainOf(p, id).name}</span>
                  {role ? (
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        prefs.primary === id
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-foreground"
                      }`}
                    >
                      {role}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </Group>
        </div>
      ) : null}

      {step === 3 ? (
        <div>
          {head(
            "Where are you starting from?",
            "Set this per area. Being new at one thing says nothing about the others.",
          )}
          <div className="space-y-5">
            {prefs.domains.map((id) => (
              <div key={id} className="space-y-2">
                <div className="font-semibold">{domainOf(p, id).name}</div>
                <SegmentedControl
                  options={levels.map((l) => ({
                    label:
                      l === "new" ? "New to it" : l === "building" ? "Building" : "Experienced",
                    value: l,
                  }))}
                  value={prefs.levels[id] ?? "new"}
                  onChange={(l) => setPrefs({ levels: { ...prefs.levels, [id]: l } })}
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="space-y-5">
          {head(
            "How much time is realistic?",
            "Be honest rather than ambitious. You can change this any day.",
          )}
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
                onChange={(v) => setPrefs({ dailyMinutes: v })}
              />
            </div>
            <div className="py-4">
              <SliderField
                label="Sessions each week"
                value={prefs.sessionsPerWeek}
                min={1}
                max={7}
                format={(v) => `${v} ${v === 1 ? "session" : "sessions"}/week`}
                onChange={(v) => setPrefs({ sessionsPerWeek: v })}
              />
            </div>
            <div className="py-4">
              <ToggleRow
                label="It varies each week"
                detail="Suggestions stay short"
                value={prefs.varies}
                onChange={(v) =>
                  setPrefs({ varies: v, sessionMinutes: v ? 15 : planDefaults.sessionMinutes })
                }
              />
            </div>
          </div>

          {preview.length ? (
            <div className="rounded-[20px] border border-border bg-card px-5 py-3">
              <p className="mb-1 text-sm text-muted-foreground">
                A day at {minutesText(prefs.dailyMinutes)} could look like this
              </p>
              {preview.map((a, i) => (
                <div key={a.id}>
                  {i > 0 ? <div className="h-px bg-border" /> : null}
                  <QuestRow activity={a} />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {step === 5 ? (
        <div>
          {head("What motivates you?", "Pick any. This shapes which activities come first.")}
          <div className="flex flex-wrap gap-2">
            {motivations.map((m) => (
              <Chip
                key={m.id}
                label={m.label}
                selected={prefs.motivations.includes(m.id)}
                onClick={() => toggleList("motivations", m.id)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {step === 6 ? (
        <div className="space-y-5">
          {head("What gets in the way?", "So suggestions can work around it.")}
          <div className="flex flex-wrap gap-2">
            {obstacles.map((m) => (
              <Chip
                key={m.id}
                label={m.label}
                selected={prefs.obstacles.includes(m.id)}
                onClick={() => toggleList("obstacles", m.id)}
              />
            ))}
            {prefs.obstacles
              .filter((o) => !obstacles.some((x) => x.id === o))
              .map((o) => (
                <Chip key={o} label={o} selected onClick={() => toggleList("obstacles", o)} />
              ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={other}
              onChange={(e) => setOther(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddObstacle()}
              placeholder="Something else"
              className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground"
            />
            <button
              type="button"
              disabled={!other.trim()}
              onClick={handleAddObstacle}
              className="rounded-xl bg-secondary px-4 text-sm font-semibold disabled:opacity-40 cursor-pointer"
            >
              Add
            </button>
          </div>
        </div>
      ) : null}

      {step === 7 ? (
        <div className="space-y-7">
          <div>
            {head(
              "Make it yours",
              `From your choices, ${archetypes[prefs.archetype].name} looks like a good starting layout. It only decides what leads on Today.`,
            )}
            <div className="flex flex-wrap gap-2">
              {archetypeOrder.map((id) => (
                <Chip
                  key={id}
                  label={
                    id === "mix" ? "Build my own mix" : archetypes[id].name.replace("The ", "")
                  }
                  selected={prefs.archetype === id}
                  onClick={() => {
                    setPicked(true);
                    applyLayout(id);
                  }}
                />
              ))}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{archetypes[prefs.archetype].line}</p>
          </div>

          <section className="space-y-2.5">
            <h2 className="lm-display text-2xl" style={{ color: "var(--lm-burnt)" }}>
              Theme
            </h2>
            <div className="flex flex-wrap gap-2">
              {themeOrder.map((id) => (
                <Chip
                  key={id}
                  label={themes[id].name}
                  selected={prefs.theme === id}
                  onClick={() => setPrefs({ theme: id, accent: "theme" })}
                />
              ))}
            </div>
            <p className="text-sm text-muted-foreground">{themes[prefs.theme].line}</p>
          </section>

          <section className="space-y-2.5">
            <h2 className="lm-display text-2xl" style={{ color: "var(--lm-burnt)" }}>
              Appearance
            </h2>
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
          </section>

          <section className="space-y-4">
            <h2 className="lm-display text-2xl" style={{ color: "var(--lm-burnt)" }}>
              About you
            </h2>
            <div className="space-y-1.5">
              <label className="text-sm text-muted-foreground">
                What should we call you? Optional.
              </label>
              <input
                type="text"
                value={prefs.name}
                onChange={(e) => setPrefs({ name: e.target.value })}
                placeholder="First name"
                className="w-full rounded-xl border border-border bg-card px-4 py-3 text-[15px]"
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Age band, optional. Only used to keep suggestions age-appropriate.
              </p>
              <div className="flex flex-wrap gap-2">
                {ages.map((a) => (
                  <Chip
                    key={a.value}
                    label={a.label}
                    selected={prefs.ageBand === a.value}
                    onClick={() => setPrefs({ ageBand: prefs.ageBand === a.value ? "" : a.value })}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Life stage. Keeps the default feed relevant without hiding anything permanently.
              </p>
              <div className="flex flex-wrap gap-2">
                {stages.map((stage) => (
                  <Chip
                    key={stage.value}
                    label={stage.label}
                    selected={prefs.lifeStage === stage.value}
                    onClick={() => {
                      const defaults =
                        stage.value === "school"
                          ? ["academics", "focus", "sleep", "wellbeing"]
                          : stage.value === "university"
                            ? ["academics", "focus", "sleep", "fitness"]
                            : [];
                      setPrefs({
                        lifeStage: stage.value,
                        domains: prefs.domains.length ? prefs.domains : defaults,
                      });
                    }}
                  />
                ))}
              </div>
            </div>

            {prefs.lifeStage === "school" || prefs.lifeStage === "university" ? (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  What kind of study support would help?
                </p>
                <div className="flex flex-wrap gap-2">
                  {studyFocuses.map((focus) => (
                    <Chip
                      key={focus}
                      label={focus}
                      selected={prefs.studyFocus.includes(focus)}
                      onClick={() =>
                        setPrefs({
                          studyFocus: prefs.studyFocus.includes(focus)
                            ? prefs.studyFocus.filter((x) => x !== focus)
                            : [...prefs.studyFocus, focus],
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
        <div
          className={`pointer-events-auto flex w-full max-w-[640px] items-center gap-2 rounded-full p-2 ${glassClass}`}
        >
          {step > 0 ? (
            <button
              type="button"
              onClick={() => go(step - 1)}
              className="min-h-[44px] px-4 text-sm font-semibold text-foreground hover:opacity-75 cursor-pointer"
            >
              Back
            </button>
          ) : null}
          {step > 0 && step < STEPS - 1 ? (
            <button
              type="button"
              onClick={() => go(step + 1)}
              className="min-h-[44px] px-3 text-sm text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Skip
            </button>
          ) : null}
          <PrimaryButton
            label={step === 0 ? "Get started" : step === STEPS - 1 ? "Open my Today" : "Continue"}
            onClick={() => go(step + 1)}
            className="flex-1 rounded-full"
          />
        </div>
      </div>
    </div>
  );
}
