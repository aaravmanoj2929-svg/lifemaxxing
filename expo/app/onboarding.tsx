import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { SegmentedControl, Toggle } from "@/components/native";
import { Chip, DomainArt, Group, PrimaryButton } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { Field } from "@/components/Screen";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { Input } from "@/components/ui/Input";
import { domains as allDomains } from "@/lib/domains";
import { buildPlan } from "@/lib/engine";
import { readable, useColumns } from "@/lib/layout";
import { ctxFor, defaultModules, planDefaults } from "@/lib/samples";
import { activitiesOf, addCustomDomain, beginOnboarding, domainOf, finishOnboarding, setPrefs, skipOnboarding, useAppState, useProfile, useToday } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { archetypeOrder, archetypes, suggestArchetype, themeOrder, themes } from "@/lib/themes";
import type { ArchetypeId, Level, Prefs } from "@/lib/types";
import { minutesText, motivations, obstacles, pathName } from "@/lib/words";

const STEPS = 8;
const levels: Level[] = ["new", "building", "experienced"];
const ages: { label: string; value: Prefs["ageBand"] }[] = [
  { label: "Under 16", value: "under16" },
  { label: "16 to 17", value: "16to17" },
  { label: "18 to 24", value: "18to24" },
  { label: "25+", value: "25plus" },
];

export default function Onboarding() {
  const state = useAppState();
  const p = useProfile();
  const today = useToday();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width: tile } = useColumns(150);
  const [step, setStep] = useState(state.onboarded ? 1 : 0);
  const [custom, setCustom] = useState("");
  const [other, setOther] = useState("");
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    beginOnboarding();
  }, []);
  if (p.id !== "me") return <View className="flex-1 bg-background" />;

  const { prefs } = p;
  const toggle = (key: "motivations" | "obstacles", id: string) =>
    setPrefs({ [key]: prefs[key].includes(id) ? prefs[key].filter((x) => x !== id) : [...prefs[key], id] });
  const applyLayout = (a: ArchetypeId) => setPrefs({ archetype: a, theme: archetypes[a].theme, accent: "theme", modules: defaultModules(a) });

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
    else if (!prefs.primary) setPrefs({ primary: id, secondary: prefs.secondary.filter((x) => x !== id) });
    else if (prefs.secondary.includes(id)) setPrefs({ secondary: prefs.secondary.filter((x) => x !== id) });
    else if (prefs.secondary.length < 2) setPrefs({ secondary: [...prefs.secondary, id] });
    else setPrefs({ primary: id, secondary: prefs.secondary });
  };

  const go = (to: number) => {
    if (to >= STEPS) {
      finishOnboarding();
      router.replace("/today");
      return;
    }
    // Entering the look step: suggest a layout from what was chosen, unless the person already picked one.
    if (to === 7 && !picked && !state.onboarded) {
      const primary = prefs.primary || prefs.domains[0] || "";
      if (!prefs.primary && primary) setPrefs({ primary });
      applyLayout(suggestArchetype(prefs.domains, primary));
    }
    setStep(to);
  };
  const leave = () => {
    skipOnboarding();
    router.replace("/today");
  };

  const preview = buildPlan(activitiesOf(p), ctxFor(p, today)).map((id) => activitiesOf(p).find((a) => a.id === id)!).filter(Boolean);
  const head = (title: string, line: string) => (
    <View style={{ gap: 6, marginBottom: 20 }}>
      <T size={28} display accessibilityRole="header">{title}</T>
      <T tone="muted">{line}</T>
    </View>
  );

  let body;
  if (step === 0) {
    body = (
      <View style={{ gap: 16, paddingTop: 24 }}>
        <View className="flex-row" style={{ gap: 8 }}>
          {["growth", "fitness", "creativity"].map((id) => (
            <DomainArt key={id} domain={domainOf(p, id)} rounded={18} style={{ flex: 1, aspectRatio: 0.72 }} />
          ))}
        </View>
        <T size={34} display weight="700" style={{ marginTop: 16, letterSpacing: -1 }}>LifeMaxxing</T>
        <T size={22}>Build a better life, one meaningful action at a time.</T>
        <T tone="muted">Choose what you want to get better at. You get a short list for today, sized to the time you have, and room for rest.</T>
      </View>
    );
  } else if (step === 1) {
    const tiles = [...allDomains, ...p.customDomains.map((x) => domainOf(p, x.id))];
    body = (
      <View>
        {head("What would you like to improve?", "Pick any that matter to you. None are required, and you can change them later.")}
        <View className="flex-row flex-wrap" style={{ gap: 12, rowGap: 16 }}>
          {tiles.map((dom) => {
            const on = prefs.domains.includes(dom.id);
            return (
              <Pressable key={dom.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={dom.name} onPress={() => toggleDomain(dom.id)} style={{ width: tile, gap: 6 }} className="active:opacity-70">
                <View>
                  <DomainArt domain={dom} rounded={18} style={{ width: tile, height: tile * 0.7, opacity: on ? 1 : 0.9 }} />
                  <View style={{ position: "absolute", top: 8, right: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: on ? c.primary : "rgba(255,255,255,0.85)", borderWidth: on ? 0 : 1, borderColor: "rgba(0,0,0,0.25)", alignItems: "center", justifyContent: "center" }}>
                    {on ? <SymbolView {...symbolProps("checkmark")} size={16} tintColor={c.primaryForeground} /> : null}
                  </View>
                </View>
                <T size={15} weight={on ? "700" : "400"}>{dom.name}</T>
              </Pressable>
            );
          })}
        </View>
        <View className="mt-group" style={{ gap: 8 }}>
          <T size={15} tone="muted">Something else? Name your own area.</T>
          <View className="flex-row items-center gap-stack">
            <Input accessibilityLabel="Your own area" value={custom} onChangeText={setCustom} placeholder="Chess, gardening, my band" className="flex-1 bg-card" />
            <Pressable accessibilityRole="button" disabled={!custom.trim()} onPress={() => { addCustomDomain(custom); setCustom(""); }} className="min-h-[44px] justify-center rounded-control bg-secondary px-inset active:opacity-60" style={{ opacity: custom.trim() ? 1 : 0.4 }}>
              <T weight="600">Add</T>
            </Pressable>
          </View>
        </View>
      </View>
    );
  } else if (step === 2) {
    body = (
      <View>
        {head("What matters most right now?", "Tap one for your main focus, then up to two more. Tap again to clear.")}
        {prefs.domains.length ? (
          <Group>
            {prefs.domains.map((id) => {
              const role = prefs.primary === id ? "Main focus" : prefs.secondary.includes(id) ? "Also important" : "";
              return (
                <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${domainOf(p, id).name}${role ? `, ${role}` : ""}`} onPress={() => setFocus(id)} className="min-h-[56px] flex-row items-center gap-item px-inset py-stack active:bg-secondary">
                  <T style={{ flex: 1 }} weight={role ? "600" : "400"}>{domainOf(p, id).name}</T>
                  {role ? (
                    <View className={`rounded-full px-3 py-1 ${prefs.primary === id ? "bg-primary" : "bg-secondary"}`}>
                      <T size={13} weight="600" tone={prefs.primary === id ? "onPrimary" : "default"}>{role}</T>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </Group>
        ) : (
          <T tone="muted">You have not picked any areas yet. Go back to choose some, or carry on and pick later.</T>
        )}
      </View>
    );
  } else if (step === 3) {
    body = (
      <View>
        {head("Where are you starting from?", "Set this per area. Being new at one thing says nothing about the others.")}
        <View style={{ gap: 20 }}>
          {prefs.domains.map((id) => (
            <View key={id} style={{ gap: 8 }}>
              <T weight="600">{domainOf(p, id).name}</T>
              <SegmentedControl options={levels.map((l) => ({ label: l === "new" ? "New to it" : l === "building" ? "Building" : "Experienced", value: l }))} value={prefs.levels[id] ?? "new"} onChange={(l) => setPrefs({ levels: { ...prefs.levels, [id]: l } })} />
            </View>
          ))}
          {!prefs.domains.length ? <T tone="muted">Nothing to set yet.</T> : null}
        </View>
      </View>
    );
  } else if (step === 4) {
    body = (
      <View>
        {head("How much time is realistic?", "Be honest rather than ambitious. You can change this any day.")}
        <Group>
          <View style={{ padding: 16 }}>
            <Slider label="Time each day" value={prefs.dailyMinutes} min={10} max={120} step={5} exact defaultValue={planDefaults.dailyMinutes} format={(v) => minutesText(v)} minLabel="10 min" maxLabel="2 h" onChange={(v) => setPrefs({ dailyMinutes: v })} />
          </View>
          <View style={{ padding: 16 }}>
            <Slider label="Sessions each week" value={prefs.sessionsPerWeek} min={1} max={7} ticks defaultValue={planDefaults.sessionsPerWeek} format={(v) => `${v} ${v === 1 ? "session" : "sessions"}/week`} onChange={(v) => setPrefs({ sessionsPerWeek: v })} />
          </View>
          <View style={{ padding: 16 }}>
            <Toggle label="It varies each week" detail="Suggestions stay short" value={prefs.varies} onChange={(v) => setPrefs({ varies: v, sessionMinutes: v ? 15 : planDefaults.sessionMinutes })} />
          </View>
        </Group>
        {preview.length ? (
          <View className="mt-group">
            <T size={15} tone="muted" style={{ marginBottom: 4 }}>A day at {minutesText(prefs.dailyMinutes)} could look like this</T>
            {preview.map((a, i) => (
              <View key={a.id}>
                {i > 0 ? <View className="h-hairline bg-border" /> : null}
                <QuestRow activity={a} />
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  } else if (step === 5) {
    body = (
      <View>
        {head("What motivates you?", "Pick any. This shapes which activities come first.")}
        <View className="flex-row flex-wrap gap-stack">
          {motivations.map((m) => <Chip key={m.id} label={m.label} selected={prefs.motivations.includes(m.id)} onPress={() => toggle("motivations", m.id)} />)}
        </View>
      </View>
    );
  } else if (step === 6) {
    const extra = prefs.obstacles.filter((o) => !obstacles.some((x) => x.id === o));
    body = (
      <View>
        {head("What gets in the way?", "So suggestions can work around it.")}
        <View className="flex-row flex-wrap gap-stack">
          {obstacles.map((m) => <Chip key={m.id} label={m.label} selected={prefs.obstacles.includes(m.id)} onPress={() => toggle("obstacles", m.id)} />)}
          {extra.map((o) => <Chip key={o} label={o} selected onPress={() => toggle("obstacles", o)} />)}
        </View>
        <View className="mt-group flex-row items-center gap-stack">
          <Input accessibilityLabel="Something else that gets in the way" value={other} onChangeText={setOther} placeholder="Something else" className="flex-1 bg-card" />
          <Pressable accessibilityRole="button" disabled={!other.trim()} onPress={() => { toggle("obstacles", other.trim()); setOther(""); }} className="min-h-[44px] justify-center rounded-control bg-secondary px-inset active:opacity-60" style={{ opacity: other.trim() ? 1 : 0.4 }}>
            <T weight="600">Add</T>
          </Pressable>
        </View>
      </View>
    );
  } else {
    body = (
      <View>
        {head("Make it yours", `From your choices, ${archetypes[prefs.archetype].name} looks like a good starting layout. It only decides what leads on Today.`)}
        <View className="flex-row flex-wrap gap-stack">
          {archetypeOrder.map((id) => (
            <Chip key={id} label={id === "mix" ? "Build my own mix" : archetypes[id].name.replace("The ", "")} selected={prefs.archetype === id} onPress={() => { setPicked(true); applyLayout(id); }} />
          ))}
        </View>
        <T size={15} tone="muted" style={{ marginTop: 8 }}>{archetypes[prefs.archetype].line}</T>

        <T size={22} display caps style={{ marginTop: 32, marginBottom: 12 }}>Theme</T>
        <View className="flex-row flex-wrap gap-stack">
          {themeOrder.map((id) => <Chip key={id} label={themes[id].name} selected={prefs.theme === id} onPress={() => setPrefs({ theme: id, accent: "theme" })} />)}
        </View>
        <T size={15} tone="muted" style={{ marginTop: 8 }}>{themes[prefs.theme].line}</T>

        <T size={22} display caps style={{ marginTop: 32, marginBottom: 12 }}>Appearance</T>
        <SegmentedControl options={[{ label: "System", value: "system" }, { label: "Light", value: "light" }, { label: "Dark", value: "dark" }, { label: "Contrast", value: "contrast" }]} value={prefs.appearance} onChange={(v) => setPrefs({ appearance: v })} />
        <View className="mt-inset">
          <Group>
            <View style={{ padding: 16 }}><Toggle label="Reduce motion" value={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} /></View>
            <View style={{ padding: 16 }}><Toggle label="Larger text" value={prefs.largerText} onChange={(v) => setPrefs({ largerText: v })} /></View>
            <View style={{ padding: 16 }}><Toggle label="Reduce transparency" value={prefs.reduceTransparency} onChange={(v) => setPrefs({ reduceTransparency: v })} /></View>
            <View style={{ padding: 16 }}><Toggle label="Low clutter" value={prefs.lowClutter} onChange={(v) => setPrefs({ lowClutter: v })} /></View>
          </Group>
        </View>

        <T size={22} display caps style={{ marginTop: 32, marginBottom: 12 }}>About you</T>
        <View style={{ gap: 16 }}>
          <Field label="What should we call you? Optional." value={prefs.name} onChangeText={(t) => setPrefs({ name: t })} placeholder="First name" />
          <View style={{ gap: 6 }}>
            <T size={15} tone="muted">Age band, optional. Only used to keep suggestions age-appropriate.</T>
            <View className="flex-row flex-wrap gap-stack">
              {ages.map((a) => <Chip key={a.value} label={a.label} selected={prefs.ageBand === a.value} onPress={() => setPrefs({ ageBand: prefs.ageBand === a.value ? "" : a.value })} />)}
            </View>
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20 }}>
        <View className="min-h-[44px] flex-row items-center gap-item">
          <View accessibilityRole="progressbar" accessibilityLabel={`Step ${step + 1} of ${STEPS}`} accessibilityValue={{ min: 1, max: STEPS, now: step + 1 }} className="flex-1 flex-row" style={{ gap: 4 }}>
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? c.primary : c.secondary }} />
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={leave} hitSlop={8} className="min-h-[44px] justify-center active:opacity-60">
            <T size={15} tone="primary">{state.onboarded ? "Close" : prefs.domains.length ? "Finish later" : "Look around first"}</T>
          </Pressable>
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 120 }]}>
        {body}
      </ScrollView>
      <Glass style={{ position: "absolute", left: 12, right: 12, bottom: insets.bottom + 12, borderRadius: 28, padding: 8, flexDirection: "row", alignItems: "center", gap: 8 }}>
        {step > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => setStep(step - 1)} className="min-h-[52px] justify-center px-inset active:opacity-60">
            <T weight="600">Back</T>
          </Pressable>
        ) : null}
        {step > 0 && step < STEPS - 1 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Skip this question" onPress={() => go(step + 1)} className="min-h-[52px] justify-center px-item active:opacity-60">
            <T tone="muted">Skip</T>
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <PrimaryButton label={step === 0 ? "Get started" : step === STEPS - 1 ? "Open my Today" : "Continue"} onPress={() => go(step + 1)} />
        </View>
      </Glass>
    </KeyboardAvoidingView>
  );
}
