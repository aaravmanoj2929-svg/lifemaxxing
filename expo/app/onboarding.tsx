import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import { Animated, BackHandler, KeyboardAvoidingView, Platform, Pressable, useWindowDimensions, View } from "react-native";
import Reanimated, { Extrapolation, interpolate, type SharedValue, useAnimatedRef, useAnimatedStyle, useScrollOffset } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glass } from "@/components/Glass";
import { GoogleButton } from "@/components/GoogleButton";
import { SegmentedControl, Toggle } from "@/components/native";
import { Chip, DomainArt, Group, PrimaryButton } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { Plain, Reveal, RevealEach, RevealScope } from "@/components/Reveal";
import { Field } from "@/components/Screen";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { Input } from "@/components/ui/Input";
import { signInWithGoogle, useAccount } from "@/lib/auth";
import { domains as allDomains } from "@/lib/domains";
import { buildPlan } from "@/lib/engine";
import { useReduceMotion } from "@/lib/motion";
import { readable, useColumns } from "@/lib/layout";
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
  useToday,
} from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors, useWash } from "@/lib/theme";
import { archetypeOrder, archetypes, suggestArchetype, themeOrder, themes } from "@/lib/themes";
import type { ArchetypeId, Level, Prefs } from "@/lib/types";
import { minutesText, motivations, obstacles } from "@/lib/words";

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

const hapticSelect = () => {
  if (Platform.OS !== "web") Haptics.selectionAsync().catch(() => {});
};
const hapticImpact = () => {
  if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};
const hapticSuccess = () => {
  if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

const heroTilt = [-4, 0, 4];

/** One of the three welcome pictures: as the page scrolls they fan apart, drift at their own pace and settle back. */
function HeroCard({ index, offset, still, children }: { index: number; offset: SharedValue<number>; still: boolean; children: ReactNode }) {
  const side = index - 1;
  const moving = useAnimatedStyle(() => {
    const y = still ? 0 : offset.value;
    const p = interpolate(y, [0, 260], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: 1 - p * 0.35,
      transform: [
        { translateY: (side === 0 ? -4 : 8) + y * (side === 0 ? 0.28 : 0.12) },
        { translateX: side * p * 14 },
        { rotate: `${heroTilt[index] * (1 + p * 1.6)}deg` },
        { scale: 1 - p * 0.08 },
      ],
    };
  });
  return <Reanimated.View style={[{ flex: 1, zIndex: side === 0 ? 2 : 1 }, moving]}>{children}</Reanimated.View>;
}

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
  const [showA11y, setShowA11y] = useState(false);

  const scrollRef = useAnimatedRef<Reanimated.ScrollView>();
  const offset = useScrollOffset(scrollRef);
  const still = useReduceMotion();
  const burnt = useBurnt();
  const wash = useWash();
  const account = useAccount();
  const { height: viewport } = useWindowDimensions();
  const [gridY, setGridY] = useState(0);
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const dirRef = useRef(1);
  const fade = useRef(new Animated.Value(1)).current;
  const slide = useRef(new Animated.Value(0)).current;
  const energy = useRef(new Animated.Value(0)).current;
  const { prefs } = p;

  useEffect(() => {
    beginOnboarding();
    if (prefs.reduceMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(energy, { toValue: 1, duration: 3600, useNativeDriver: true }),
        Animated.timing(energy, { toValue: 0, duration: 3600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => energy.stopAnimation();
  }, [energy, prefs.reduceMotion]);

  // Reset scroll position and animate step transitions
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (prefs.reduceMotion) {
      fade.setValue(1);
      slide.setValue(0);
      return;
    }
    fade.setValue(0);
    slide.setValue(dirRef.current * 18);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [step, prefs.reduceMotion, fade, slide, scrollRef]);

  const applyLayout = useCallback(
    (a: ArchetypeId) => setPrefs({ archetype: a, theme: archetypes[a].theme, accent: "theme", modules: defaultModules(a) }),
    []
  );

  // Resolve next/previous step, auto-skipping Steps 2 & 3 if no domains are selected
  const go = useCallback(
    (rawTo: number) => {
      const forward = rawTo >= step;
      dirRef.current = forward ? 1 : -1;

      let to = rawTo;
      if (prefs.domains.length === 0) {
        if (forward && (to === 2 || to === 3)) to = 4;
        if (!forward && (to === 2 || to === 3)) to = 1;
      }

      if (to >= STEPS) {
        hapticSuccess();
        finishOnboarding();
        router.replace("/today");
        return;
      }

      if (to < 0) return;

      hapticImpact();
      if (to === 7 && !picked && !state.onboarded) {
        const primary = prefs.primary || prefs.domains[0] || "";
        if (!prefs.primary && primary) setPrefs({ primary });
        applyLayout(suggestArchetype(prefs.domains, primary));
      }
      setStep(to);
    },
    [step, prefs.domains, prefs.primary, picked, state.onboarded, applyLayout]
  );

  // Intercept Android hardware back button
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (step > 0) {
        go(step - 1);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step, go]);

  // Only compute the live plan preview on Step 4
  const preview = useMemo(() => {
    if (step !== 4 || p.id !== "me") return [];
    const acts = activitiesOf(p);
    const byId = new Map(acts.map((a) => [a.id, a]));
    return buildPlan(acts, ctxFor(p, today))
      .map((id) => byId.get(id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
  }, [step, p, today]);

  if (p.id !== "me") return <View className="flex-1 bg-background" />;

  const toggle = (key: "motivations" | "obstacles", id: string) => {
    hapticSelect();
    setPrefs({ [key]: prefs[key].includes(id) ? prefs[key].filter((x) => x !== id) : [...prefs[key], id] });
  };

  const toggleDomain = (id: string) => {
    hapticSelect();
    const on = prefs.domains.includes(id);
    const next = on ? prefs.domains.filter((x) => x !== id) : [...prefs.domains, id];
    setPrefs({
      domains: next,
      primary: on && prefs.primary === id ? "" : prefs.primary,
      secondary: prefs.secondary.filter((x) => x !== id),
    });
  };

  const setFocus = (id: string) => {
    hapticSelect();
    if (prefs.primary === id) setPrefs({ primary: "" });
    else if (!prefs.primary) setPrefs({ primary: id, secondary: prefs.secondary.filter((x) => x !== id) });
    else if (prefs.secondary.includes(id)) setPrefs({ secondary: prefs.secondary.filter((x) => x !== id) });
    else if (prefs.secondary.length < 2) setPrefs({ secondary: [...prefs.secondary, id] });
    else setPrefs({ primary: id, secondary: prefs.secondary });
  };

  const handleAddCustomDomain = () => {
    const trimmed = custom.trim();
    if (!trimmed) return;
    hapticSelect();
    addCustomDomain(trimmed);
    setCustom("");
  };

  const handleAddObstacle = () => {
    const trimmed = other.trim();
    if (!trimmed) return;
    hapticSelect();
    if (!prefs.obstacles.includes(trimmed)) {
      setPrefs({ obstacles: [...prefs.obstacles, trimmed] });
    }
    setOther("");
  };

  const leave = () => {
    hapticImpact();
    skipOnboarding();
    router.replace("/today");
  };

  const head = (title: string, line: string) => (
    <View style={{ gap: 6, marginBottom: 20 }}>
      <T size={30} display style={{ color: burnt }} accessibilityRole="header">
        {title}
      </T>
      <T tone="muted">{line}</T>
    </View>
  );

  const top = insets.top + 8 + 44 + 20;

  let body;
  if (step === 0) {
    // Called straight from the tap, so Quick view may open Google's window.
    const google = () => {
      setAuthError("");
      setAuthBusy(true);
      signInWithGoogle()
        .then(setAuthError)
        .catch(() => setAuthError("Google sign-in did not finish. Try again."))
        .finally(() => setAuthBusy(false));
    };
    body = (
      <RevealEach style={{ gap: 16, paddingTop: 12 }}>
        <Plain>
          <View className="flex-row items-center" style={{ gap: 10, paddingHorizontal: 4 }}>
            {["growth", "fitness", "creativity"].map((id, i) => (
              <HeroCard key={id} index={i} offset={offset} still={still}>
                <DomainArt domain={domainOf(p, id)} rounded={20} style={{ aspectRatio: 0.72 }} />
              </HeroCard>
            ))}
          </View>
        </Plain>
        <T size={40} display style={{ marginTop: 24, letterSpacing: -1, color: burnt }} accessibilityRole="header">
          LifeMaxxing
        </T>
        <T size={22} serif italic>
          Build a better life, one meaningful action at a time.
        </T>
        <T tone="muted">
          Choose what you want to get better at. You get a short list for today, sized to the time you have, and room for rest.
        </T>
        <View className="rounded-card bg-card p-inset" style={{ gap: 12, marginTop: 12 }}>
          {account.status === "signedIn" ? (
            <>
              <T size={20} display style={{ color: burnt }}>
                You are signed in
              </T>
              <T size={15} tone="muted">
                {account.email || "Your account"}
              </T>
            </>
          ) : (
            <>
              <T size={20} display style={{ color: burnt }}>
                Sign in, if you like
              </T>
              <T size={15} tone="muted">
                Optional. Your plan and progress stay on this phone either way.
              </T>
              <GoogleButton onPress={google} disabled={authBusy} />
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/sign-in")}
                className="min-h-[52px] items-center justify-center rounded-control bg-secondary px-inset active:opacity-70"
              >
                <T size={15} weight="600">
                  Continue with email
                </T>
              </Pressable>
              {authError ? (
                <T size={15} tone="destructive">
                  {authError}
                </T>
              ) : null}
            </>
          )}
        </View>
        <T size={20} display style={{ marginTop: 20, color: burnt }}>
          How a day goes
        </T>
        {[
          ["Pick what matters", "Fifteen areas, from study to sleep. Choose a few, or name your own."],
          ["Get a short list", "A handful of small actions that fit the minutes you actually have."],
          ["Rest counts", "A lighter day or a day off keeps your rhythm. Nothing resets."],
        ].map(([title, line], i) => (
          <View key={title} className="flex-row" style={{ gap: 14 }}>
            <T size={28} display style={{ color: burnt, width: 28 }}>
              {String(i + 1)}
            </T>
            <View style={{ flex: 1, gap: 2 }}>
              <T weight="600">{title}</T>
              <T size={15} tone="muted">
                {line}
              </T>
            </View>
          </View>
        ))}
      </RevealEach>
    );
  } else if (step === 1) {
    const tiles = [...allDomains, ...p.customDomains.map((x) => domainOf(p, x.id))];
    body = (
      <RevealEach>
        {head("What would you like to improve?", "Pick any that matter to you. None are required, and you can change them later.")}
        <Plain>
        <View className="flex-row flex-wrap" style={{ gap: 12, rowGap: 16 }} onLayout={(e) => setGridY(e.nativeEvent.layout.y)}>
          {tiles.map((dom) => {
            const on = prefs.domains.includes(dom.id);
            return (
              <Reveal key={dom.id} at={gridY}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={dom.name}
                onPress={() => toggleDomain(dom.id)}
                className="active:opacity-80"
                style={{ width: tile, gap: 6 }}
              >
                <View
                  style={{
                    borderRadius: 20,
                    padding: 2,
                    borderWidth: 2,
                    borderColor: on ? c.primary : "transparent",
                  }}
                >
                  <DomainArt domain={dom} rounded={16} style={{ width: tile - 8, height: (tile - 8) * 0.7, opacity: on ? 1 : 0.85 }} />
                  <View
                    style={{
                      position: "absolute",
                      top: 10,
                      right: 10,
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      backgroundColor: on ? c.primary : "rgba(255,255,255,0.85)",
                      borderWidth: on ? 0 : 1,
                      borderColor: "rgba(0,0,0,0.2)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {on ? <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} /> : null}
                  </View>
                </View>
                <T size={15} weight={on ? "700" : "400"}>
                  {dom.name}
                </T>
              </Pressable>
              </Reveal>
            );
          })}
        </View>
        </Plain>
        <View className="mt-group" style={{ gap: 8 }}>
          <T size={15} tone="muted">
            Something else? Name your own area.
          </T>
          <View className="flex-row items-center gap-stack">
            <Input
              accessibilityLabel="Your own area"
              value={custom}
              onChangeText={setCustom}
              onSubmitEditing={handleAddCustomDomain}
              returnKeyType="done"
              placeholder="Chess, gardening, my band"
              className="flex-1 bg-card"
            />
            <Pressable
              accessibilityRole="button"
              disabled={!custom.trim()}
              onPress={handleAddCustomDomain}
              className="min-h-[44px] justify-center rounded-control bg-secondary px-inset active:opacity-60"
              style={{ opacity: custom.trim() ? 1 : 0.4 }}
            >
              <T weight="600">Add</T>
            </Pressable>
          </View>
        </View>
      </RevealEach>
    );
  } else if (step === 2) {
    body = (
      <RevealEach>
        {head("What matters most right now?", "Tap one for your main focus, then up to two more. Tap again to clear.")}
        <Group>
          {prefs.domains.map((id) => {
            const role = prefs.primary === id ? "Main focus" : prefs.secondary.includes(id) ? "Also important" : "";
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={`${domainOf(p, id).name}${role ? `, ${role}` : ""}`}
                onPress={() => setFocus(id)}
                className="min-h-[56px] flex-row items-center gap-item px-inset py-stack active:bg-secondary"
              >
                <T style={{ flex: 1 }} weight={role ? "600" : "400"}>
                  {domainOf(p, id).name}
                </T>
                {role ? (
                  <View className={`rounded-full px-3 py-1 ${prefs.primary === id ? "bg-primary" : "bg-secondary"}`}>
                    <T size={13} weight="600" tone={prefs.primary === id ? "onPrimary" : "default"}>
                      {role}
                    </T>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </Group>
      </RevealEach>
    );
  } else if (step === 3) {
    body = (
      <RevealEach>
        {head("Where are you starting from?", "Set this per area. Being new at one thing says nothing about the others.")}
        <View style={{ gap: 20 }}>
          {prefs.domains.map((id) => (
            <View key={id} style={{ gap: 8 }}>
              <T weight="600">{domainOf(p, id).name}</T>
              <SegmentedControl
                options={levels.map((l) => ({
                  label: l === "new" ? "New to it" : l === "building" ? "Building" : "Experienced",
                  value: l,
                }))}
                value={prefs.levels[id] ?? "new"}
                onChange={(l) => {
                  hapticSelect();
                  setPrefs({ levels: { ...prefs.levels, [id]: l } });
                }}
              />
            </View>
          ))}
        </View>
      </RevealEach>
    );
  } else if (step === 4) {
    body = (
      <RevealEach>
        {head("How much time is realistic?", "Be honest rather than ambitious. You can change this any day.")}
        <Group>
          <View style={{ padding: 16 }}>
            <Slider
              label="Time each day"
              value={prefs.dailyMinutes}
              min={10}
              max={120}
              step={5}
              exact
              defaultValue={planDefaults.dailyMinutes}
              format={(v) => minutesText(v)}
              minLabel="10 min"
              maxLabel="2 h"
              onChange={(v) => setPrefs({ dailyMinutes: v })}
            />
          </View>
          <View style={{ padding: 16 }}>
            <Slider
              label="Sessions each week"
              value={prefs.sessionsPerWeek}
              min={1}
              max={7}
              ticks
              defaultValue={planDefaults.sessionsPerWeek}
              format={(v) => `${v} ${v === 1 ? "session" : "sessions"}/week`}
              onChange={(v) => setPrefs({ sessionsPerWeek: v })}
            />
          </View>
          <View style={{ padding: 16 }}>
            <Toggle
              label="It varies each week"
              detail="Suggestions stay short"
              value={prefs.varies}
              onChange={(v) => {
                hapticSelect();
                setPrefs({ varies: v, sessionMinutes: v ? 15 : planDefaults.sessionMinutes });
              }}
            />
          </View>
        </Group>
        {preview.length ? (
          <View className="mt-group">
            <T size={15} tone="muted" style={{ marginBottom: 4 }}>
              A day at {minutesText(prefs.dailyMinutes)} could look like this
            </T>
            {preview.map((a, i) => (
              <View key={a.id}>
                {i > 0 ? <View className="h-hairline bg-border" /> : null}
                <QuestRow activity={a} />
              </View>
            ))}
          </View>
        ) : null}
      </RevealEach>
    );
  } else if (step === 5) {
    body = (
      <RevealEach>
        {head("What motivates you?", "Pick any. This shapes which activities come first.")}
        <View className="flex-row flex-wrap gap-stack">
          {motivations.map((m) => (
            <Chip key={m.id} label={m.label} selected={prefs.motivations.includes(m.id)} onPress={() => toggle("motivations", m.id)} />
          ))}
        </View>
      </RevealEach>
    );
  } else if (step === 6) {
    const extra = prefs.obstacles.filter((o) => !obstacles.some((x) => x.id === o));
    body = (
      <RevealEach>
        {head("What gets in the way?", "So suggestions can work around it.")}
        <View className="flex-row flex-wrap gap-stack">
          {obstacles.map((m) => (
            <Chip key={m.id} label={m.label} selected={prefs.obstacles.includes(m.id)} onPress={() => toggle("obstacles", m.id)} />
          ))}
          {extra.map((o) => (
            <Chip key={o} label={o} selected onPress={() => toggle("obstacles", o)} />
          ))}
        </View>
        <View className="mt-group flex-row items-center gap-stack">
          <Input
            accessibilityLabel="Something else that gets in the way"
            value={other}
            onChangeText={setOther}
            onSubmitEditing={handleAddObstacle}
            returnKeyType="done"
            placeholder="Something else"
            className="flex-1 bg-card"
          />
          <Pressable
            accessibilityRole="button"
            disabled={!other.trim()}
            onPress={handleAddObstacle}
            className="min-h-[44px] justify-center rounded-control bg-secondary px-inset active:opacity-60"
            style={{ opacity: other.trim() ? 1 : 0.4 }}
          >
            <T weight="600">Add</T>
          </Pressable>
        </View>
      </RevealEach>
    );
  } else {
    body = (
      <RevealEach>
        {head(
          "Make it yours",
          `From your choices, ${archetypes[prefs.archetype].name} looks like a good starting layout. It only decides what leads on Today.`
        )}
        <View className="flex-row flex-wrap gap-stack">
          {archetypeOrder.map((id) => (
            <Chip
              key={id}
              label={id === "mix" ? "Build my own mix" : archetypes[id].name.replace("The ", "")}
              selected={prefs.archetype === id}
              onPress={() => {
                hapticSelect();
                setPicked(true);
                applyLayout(id);
              }}
            />
          ))}
        </View>
        <T size={15} tone="muted" style={{ marginTop: 8 }}>
          {archetypes[prefs.archetype].line}
        </T>

        <T size={22} display style={{ marginTop: 32, marginBottom: 12, color: burnt }}>
          Theme
        </T>
        <View className="flex-row flex-wrap gap-stack">
          {themeOrder.map((id) => (
            <Chip
              key={id}
              label={themes[id].name}
              selected={prefs.theme === id}
              onPress={() => {
                hapticSelect();
                setPrefs({ theme: id, accent: "theme" });
              }}
            />
          ))}
        </View>
        <T size={15} tone="muted" style={{ marginTop: 8 }}>
          {themes[prefs.theme].line}
        </T>

        <T size={22} display style={{ marginTop: 32, marginBottom: 12, color: burnt }}>
          Appearance
        </T>
        <SegmentedControl
          options={[
            { label: "System", value: "system" },
            { label: "Light", value: "light" },
            { label: "Dark", value: "dark" },
            { label: "Contrast", value: "contrast" },
          ]}
          value={prefs.appearance}
          onChange={(v) => {
            hapticSelect();
            setPrefs({ appearance: v });
          }}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showA11y }}
          onPress={() => {
            hapticSelect();
            setShowA11y((v) => !v);
          }}
          className="mt-inset min-h-[44px] flex-row items-center justify-between rounded-control bg-secondary px-inset active:opacity-70"
        >
          <T size={15} weight="600">
            Display & accessibility
          </T>
          <T size={14} tone="muted">
            {showA11y ? "Hide" : "Show"}
          </T>
        </Pressable>

        {showA11y ? (
          <View className="mt-stack">
            <Group>
              <View style={{ padding: 16 }}>
                <Toggle label="Reduce motion" value={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} />
              </View>
              <View style={{ padding: 16 }}>
                <Toggle label="Larger text" value={prefs.largerText} onChange={(v) => setPrefs({ largerText: v })} />
              </View>
              <View style={{ padding: 16 }}>
                <Toggle label="Reduce transparency" value={prefs.reduceTransparency} onChange={(v) => setPrefs({ reduceTransparency: v })} />
              </View>
              <View style={{ padding: 16 }}>
                <Toggle label="Low clutter" value={prefs.lowClutter} onChange={(v) => setPrefs({ lowClutter: v })} />
              </View>
            </Group>
          </View>
        ) : null}

        <T size={22} display style={{ marginTop: 32, marginBottom: 12, color: burnt }}>
          About you
        </T>
        <View style={{ gap: 20 }}>
          <Field label="What should we call you? Optional." value={prefs.name} onChangeText={(t) => setPrefs({ name: t })} placeholder="First name" />
          <View style={{ gap: 6 }}>
            <T size={15} tone="muted">Age band, optional. Only used to keep suggestions age-appropriate.</T>
            <View className="flex-row flex-wrap gap-stack">
              {ages.map((a) => (
                <Chip key={a.value} label={a.label} selected={prefs.ageBand === a.value} onPress={() => { hapticSelect(); setPrefs({ ageBand: prefs.ageBand === a.value ? "" : a.value }); }} />
              ))}
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <T size={15} tone="muted">Life stage. This keeps the default feed relevant without hiding anything permanently.</T>
            <View className="flex-row flex-wrap gap-stack">
              {stages.map((stage) => (
                <Chip
                  key={stage.value}
                  label={stage.label}
                  selected={prefs.lifeStage === stage.value}
                  onPress={() => {
                    hapticSelect();
                    const defaults = stage.value === "school" ? ["academics", "focus", "sleep", "wellbeing"] : stage.value === "university" ? ["academics", "focus", "sleep", "fitness"] : [];
                    setPrefs({ lifeStage: stage.value, domains: prefs.domains.length ? prefs.domains : defaults });
                  }}
                />
              ))}
            </View>
          </View>
          {prefs.lifeStage === "school" || prefs.lifeStage === "university" ? (
            <View style={{ gap: 6 }}>
              <T size={15} tone="muted">What kind of study support would help?</T>
              <View className="flex-row flex-wrap gap-stack">
                {studyFocuses.map((focus) => (
                  <Chip key={focus} label={focus} selected={prefs.studyFocus.includes(focus)} onPress={() => setPrefs({ studyFocus: prefs.studyFocus.includes(focus) ? prefs.studyFocus.filter((x) => x !== focus) : [...prefs.studyFocus, focus] })} />
                ))}
              </View>
            </View>
          ) : null}
          <View style={{ gap: 6 }}>
            <T size={15} tone="muted">How should suggestions feel?</T>
            <View className="flex-row flex-wrap gap-stack">
              {[
                ["Timed focus", "timed"],
                ["Simple checklist", "checklist"],
                ["Writing + reflection", "writing"],
                ["Breathing / reset", "reset"],
                ["Quick challenges", "challenge"],
              ].map(([label, value]) => (
                <Chip key={value} label={label} selected={prefs.taskStyle === value} onPress={() => setPrefs({ taskStyle: value as Prefs["taskStyle"] })} />
              ))}
            </View>
          </View>
          <Group>
            <View style={{ padding: 16 }}>
              <Toggle label="Weekdays differ from weekends" detail="Use a separate time budget for Saturday and Sunday." value={prefs.weekendDiffers} onChange={(v) => setPrefs({ weekendDiffers: v })} />
            </View>
            {prefs.weekendDiffers ? (
              <View style={{ padding: 16 }}>
                <Slider label="Weekend minutes" value={prefs.weekendMinutes} min={5} max={120} step={5} defaultValue={planDefaults.dailyMinutes} format={(v) => minutesText(v)} onChange={(v) => setPrefs({ weekendMinutes: v })} />
              </View>
            ) : null}
          </Group>
        </View>
      </RevealEach>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Wash offset={still ? undefined : offset} />
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: -90,
          left: -110,
          width: 320,
          height: 320,
          borderRadius: 180,
          opacity: energy.interpolate({ inputRange: [0, 1], outputRange: [0.22, 0.5] }),
          transform: [
            { translateX: energy.interpolate({ inputRange: [0, 1], outputRange: [-16, 22] }) },
            { translateY: energy.interpolate({ inputRange: [0, 1], outputRange: [18, -10] }) },
            { scale: energy.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1.12] }) },
          ],
        }}
      >
        <LinearGradient
          colors={["#05030200", "#e86d1f66", "#ffb36b22"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1, borderRadius: 180 }}
        />
      </Animated.View>
      <Reanimated.ScrollView
        ref={scrollRef}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: top, paddingBottom: insets.bottom + 120 }]}
      >
        <RevealScope offset={offset} base={top} height={viewport} off={still}>
          <Animated.View style={{ opacity: fade, transform: [{ translateX: slide }] }}>{body}</Animated.View>
        </RevealScope>
      </Reanimated.ScrollView>

      <View style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 16 }}>
        <LinearGradient
          colors={[wash.colors[0], wash.colors[0], `${wash.colors[0]}00`]}
          locations={[0, 0.7, 1]}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, pointerEvents: "none" }}
        />
        <View className="min-h-[44px] flex-row items-center gap-item">
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={`Step ${step + 1} of ${STEPS}`}
            accessibilityValue={{ min: 1, max: STEPS, now: step + 1 }}
            className="flex-1 flex-row"
            style={{ gap: 4 }}
          >
            {Array.from({ length: STEPS }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= step ? burnt : c.secondary }} />
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={leave} hitSlop={8} className="min-h-[44px] justify-center active:opacity-60">
            <T size={15} tone="primary">
              {state.onboarded ? "Close" : prefs.domains.length ? "Finish later" : "Look around first"}
            </T>
          </Pressable>
        </View>
      </View>

      <Glass
        style={{
          position: "absolute",
          left: 12,
          right: 12,
          bottom: insets.bottom + 12,
          borderRadius: 28,
          padding: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
        }}
      >
        {step > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => go(step - 1)} className="min-h-[52px] justify-center px-inset active:opacity-60">
            <T weight="600">Back</T>
          </Pressable>
        ) : null}
        {step > 0 && step < STEPS - 1 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip this question"
            onPress={() => go(step + 1)}
            className="min-h-[52px] justify-center px-item active:opacity-60"
          >
            <T tone="muted">Skip</T>
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <PrimaryButton
            label={step === 0 ? "Get started" : step === STEPS - 1 ? "Open my Today" : "Continue"}
            onPress={() => go(step + 1)}
          />
        </View>
      </Glass>
    </KeyboardAvoidingView>
  );
}
