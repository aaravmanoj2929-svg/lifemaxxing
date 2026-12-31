import { router } from "expo-router";
import { Fragment, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import Animated, { Extrapolation, interpolate, useAnimatedRef, useAnimatedStyle, useScrollOffset } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions, LiveTime, Meter } from "@/components/native";
import { DomainArt, PrimaryButton, QuietButton, SectionTitle } from "@/components/parts";
import { Glass } from "@/components/Glass";
import { PressScale } from "@/components/PressScale";
import { RitualLauncher } from "@/components/RitualLauncher";
import { QuestRow } from "@/components/QuestRow";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { TabActionFab } from "@/components/tab-action";
import { Week } from "@/components/Week";
import { addDays, daysBetween, milestones, planMinutes, skillStep, weekKeys } from "@/lib/engine";
import { useComplete, useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { useEntrance, useReduceMotion } from "@/lib/motion";
import { addToPlan, domainOf, setLighter, undoCompletion } from "@/lib/store";
import { tabAction } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";
import { archetypes } from "@/lib/themes";
import type { ModuleId } from "@/lib/types";
import { dailyMessage, greeting, minutesText } from "@/lib/words";

export default function Today() {
  const d = useDay();
  const { p, today, plan, done } = d;
  const { prefs } = p;
  const complete = useComplete();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const enter = useEntrance("today");
  const reduceMotion = useReduceMotion();
  const scrollRef = useAnimatedRef<ScrollView>();
  const scrollOffset = useScrollOffset(scrollRef);
  const frostStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0 : interpolate(scrollOffset.value, [0, 20, 72], [0, 0.55, 0.78], Extrapolation.CLAMP),
  }), [reduceMotion]);
  const c = useThemeColors();
  const minimal = prefs.density === "minimal";
  const data = prefs.density === "data";

  const toggle = (id: string) => {
    const existing = d.doneToday.find((c) => c.activityId === id);
    if (existing) undoCompletion(existing.id);
    else complete(id);
  };

  const planned = planMinutes(plan.map((a) => a.id), d.all);
  const allDone = plan.length > 0 && plan.every((a) => done.has(a.id));
  const orderedPlan = [...plan].sort((a, b) => Number(done.has(a.id)) - Number(done.has(b.id)));
  const session = p.session ? d.byId.get(p.session.activityId) : undefined;

  const quests = (large: boolean) => {
    if (!prefs.domains.length && !plan.length) {
      return (
        <View style={{ gap: 12 }}>
          <T size={22} display>Nothing chosen yet</T>
          <T tone="muted">Pick an area you would like to get better at and today fills in around it.</T>
          <PrimaryButton label="Choose what to improve" onPress={() => router.push("/explore")} />
        </View>
      );
    }
    if (prefs.paused) {
      return (
        <View style={{ gap: 12 }}>
          <T size={22} display>Your plan is paused</T>
          <T tone="muted">Nothing is suggested while you are away. Everything you have done is kept.</T>
          <QuietButton label="Open my plan" onPress={() => router.push("/plan")} />
        </View>
      );
    }
    const earnedToday = d.doneToday.reduce((s, c) => s + c.xp, 0);
    const tomorrow = d.ranked.find((r) => !done.has(r.activity.id));
    return (
      <View>
        {allDone ? (
          <View style={{ gap: 4, marginBottom: 12 }}>
            <T size={28} display accessibilityRole="header">That is today.</T>
            <T tone="muted">
              {d.doneToday.length} done, {minutesText(d.doneToday.reduce((s, c) => s + c.minutes, 0))}, +{earnedToday} XP. The rest of the day is yours.
            </T>
            {tomorrow ? <T size={15} tone="muted">Tomorrow could start with {tomorrow.activity.title}.</T> : null}
          </View>
        ) : (
          <T size={15} tone="muted" style={{ marginBottom: 4 }}>
            {d.lighter ? `Lighter day: ${minutesText(planned)} planned.` : `${minutesText(planned)} planned of your ${minutesText(prefs.dailyMinutes)}.`}
          </T>
        )}
        {orderedPlan.map((a, i) => {
          const isNext = a.id === d.next?.id;
          return (
            <Fragment key={a.id}>
              {i > 0 ? <View className="ml-[44px] h-hairline bg-border" /> : null}
              <QuestRow
                activity={a}
                done={done.has(a.id)}
                onToggle={() => toggle(a.id)}
                strong={isNext}
                picture={large && isNext}
                note={isNext && !minimal ? d.reasons.get(a.id) : undefined}
                trailing={data ? `${minutesText(a.minutes)}  +${Math.round(5 + a.minutes * (0.6 + 0.2 * a.effort))} XP` : undefined}
              />
            </Fragment>
          );
        })}
        <View className="mt-inset flex-row gap-item">
          <QuietButton label={d.lighter ? "Back to a full day" : "Make today lighter"} icon={d.lighter ? "sun.max" : "leaf"} onPress={() => setLighter(!d.lighter)} />
          <QuietButton label="Adjust my plan" icon="slider.horizontal.3" onPress={() => router.push("/plan")} />
        </View>
      </View>
    );
  };

  const focus = (large: boolean) => {
    if (!prefs.primary) return null;
    const domain = domainOf(p, prefs.primary);
    const goal = p.goals.find((g) => g.domain === prefs.primary && g.status === "active");
    const count = p.completions.filter((c) => c.domain === prefs.primary).length;
    return (
      <PressScale accessibilityRole="button" accessibilityLabel={`Main focus: ${domain.name}`} onPress={() => router.push({ pathname: "/domain/[id]", params: { id: domain.id } })} className="active:opacity-80">
        <DomainArt domain={domain} style={{ height: large ? 196 : 120 }} />
        <View style={{ gap: 2, marginTop: 12 }}>
          <T size={13} tone="muted">Main focus</T>
          <T size={22} display>{goal?.title ?? domain.name}</T>
          <T size={15} tone="muted">{goal ? `Next: ${goal.nextAction}` : `${skillStep(count).name}. ${domain.blurb}`}</T>
        </View>
      </PressScale>
    );
  };

  const special = () => {
    const kind = prefs.archetype;
    const title = archetypes[kind].special;
    if (kind === "scholar") {
      const due = d.ranked.filter((r) => r.reason.includes("spaced practice")).slice(0, 3);
      return (
        <View>
          <SectionTitle>{title}</SectionTitle>
          {due.length ? (
            due.map((r, i) => {
              const last = p.completions.filter((c) => c.activityId === r.activity.id).map((c) => c.date).sort().pop();
              return (
                <Fragment key={r.activity.id}>
                  {i > 0 ? <View className="h-hairline bg-border" /> : null}
                  <QuestRow activity={r.activity} note={last ? `Last done ${daysBetween(last, today)} days ago` : undefined} />
                </Fragment>
              );
            })
          ) : (
            <T tone="muted">Nothing is due. What you practise will come back here after a few days.</T>
          )}
        </View>
      );
    }
    if (kind === "athlete") {
      const days = new Set(p.completions.filter((c) => c.domain === "fitness").map((c) => c.date));
      let row = 0;
      for (let i = 0; i < 14; i++) {
        if (days.has(addDays(today, -i))) row++;
        else if (i > 0) break;
      }
      const restPlanned = plan.some((a) => a.id === "sl-rest");
      return (
        <View style={{ gap: 12 }}>
          <SectionTitle>{title}</SectionTitle>
          <T>
            {row >= 3 ? `${row} training days in a row. A rest day now helps the work settle.` : row > 0 ? `${row} training ${row === 1 ? "day" : "days"} in a row. You have room before you need a rest day.` : "No training logged yesterday. Rested legs are ready when you are."}
          </T>
          {restPlanned ? <T size={15} tone="muted">A rest day is on today's list.</T> : <View className="flex-row"><QuietButton label="Add a rest day to today" icon="moon.zzz" onPress={() => addToPlan("sl-rest")} /></View>}
        </View>
      );
    }
    if (kind === "creator") {
      const week = new Set(weekKeys(today));
      const goals = p.goals.filter((g) => g.status === "active");
      return (
        <View style={{ gap: 12 }}>
          <SectionTitle action={{ label: "All goals", onPress: () => router.push("/goals") }}>{title}</SectionTitle>
          {goals.length ? (
            goals.map((g) => {
              const n = p.completions.filter((c) => c.domain === g.domain && week.has(c.date)).length;
              return <Meter key={g.id} label={g.title} value={Math.min(n, g.perWeek)} max={g.perWeek} valueText={`${n} of ${g.perWeek} this week`} />;
            })
          ) : (
            <T tone="muted">Give a project a name and it shows up here with its week.</T>
          )}
        </View>
      );
    }
    if (kind === "builder") {
      const open = milestones(p.completions, p.reviews.length, today).filter((m) => !m.earned).slice(0, 3);
      return (
        <View>
          <SectionTitle action={{ label: "Progress", onPress: () => router.push("/progress") }}>{title}</SectionTitle>
          {open.map((m, i) => (
            <View key={m.id} className="min-h-[52px] flex-row items-center gap-item py-stack">
              <View className="h-[28px] w-[28px] items-center justify-center rounded-[6px] bg-secondary">
                <T size={13} weight="700" tabular>{i + 1}</T>
              </View>
              <View style={{ flex: 1 }}>
                <T>{m.title}</T>
                <T size={13} tone="muted">{m.detail}</T>
              </View>
            </View>
          ))}
          {!open.length ? <T tone="muted">Every milestone so far is reached.</T> : null}
        </View>
      );
    }
    if (kind === "explorer") {
      const tried = new Set(p.completions.map((c) => c.activityId));
      const fresh = d.ranked.filter((r) => !tried.has(r.activity.id) && !plan.includes(r.activity)).slice(0, 3);
      return (
        <View>
          <SectionTitle action={{ label: "Explore", onPress: () => router.push("/explore") }}>{title}</SectionTitle>
          {fresh.map((r, i) => (
            <Fragment key={r.activity.id}>
              {i > 0 ? <View className="h-hairline bg-border" /> : null}
              <QuestRow activity={r.activity} picture note="You have not tried this yet" />
            </Fragment>
          ))}
        </View>
      );
    }
    const week = new Set(weekKeys(today));
    const per = prefs.domains.map((id) => ({ id, minutes: p.completions.filter((c) => c.domain === id && week.has(c.date)).reduce((s, c) => s + c.minutes, 0) }));
    const top = Math.max(30, ...per.map((x) => x.minutes));
    const quiet = per.filter((x) => x.minutes === 0);
    return (
      <View style={{ gap: 12 }}>
        <SectionTitle>{title}</SectionTitle>
        {prefs.domains.length > 5 ? <T size={15} tone="muted">You have {prefs.domains.length} areas going. It is fine to let some rest for a while.</T> : null}
        {per.map((x) => (
          <Meter key={x.id} label={domainOf(p, x.id).short} value={x.minutes} max={top} valueText={minutesText(x.minutes)} />
        ))}
        {quiet.length && quiet.length < per.length ? <T size={15} tone="muted">{domainOf(p, quiet[0].id).short} has had no time this week. Only if you want it to.</T> : null}
      </View>
    );
  };

  const areas = () => {
    if (!prefs.domains.length) return null;
    return (
      <View>
        <View className="px-margin"><SectionTitle>Your areas</SectionTitle></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
          {prefs.domains.map((id) => {
            const domain = domainOf(p, id);
            const count = p.completions.filter((c) => c.domain === id).length;
            return (
              <PressScale key={id} accessibilityRole="button" accessibilityLabel={`${domain.name}, ${skillStep(count).name}`} onPress={() => router.push({ pathname: "/domain/[id]", params: { id } })} style={{ width: 128, gap: 8 }} className="active:opacity-70">
                <DomainArt domain={domain} rounded={16} style={{ width: 128, height: 128 }} />
                <View>
                  <T size={15} weight="600">{domain.short}</T>
                  <T size={13} tone="muted">{skillStep(count).name}</T>
                </View>
              </PressScale>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const level = () => (
    <View style={{ gap: 12 }}>
      <SectionTitle>{`Level ${d.level.level}`}</SectionTitle>
      <Meter label={`Toward level ${d.level.level + 1}`} value={d.level.into} max={d.level.span} valueText={`${d.level.into} of ${d.level.span} XP`} />
      {prefs.streaks && d.run > 0 ? <T size={15} tone="muted">{d.run} active {d.run === 1 ? "day" : "days"} in your current run, rest days included.</T> : null}
    </View>
  );

  const render: Record<ModuleId, (large: boolean) => ReactNode> = {
    quests,
    focus,
    week: (large) => (
      <View>
        <SectionTitle>This week</SectionTitle>
        <Week stats={d.stats} today={today} target={prefs.sessionsPerWeek} density={prefs.density} height={large ? 120 : 72} />
      </View>
    ),
    special,
    domains: areas,
    level,
  };
  const hidden = new Set<ModuleId>(prefs.lowClutter ? ["special", "domains", "level"] : []);
  const shown = prefs.modules.filter((m) => m.shown && !hidden.has(m.id));
  const hour = new Date().getHours();

  return (
    <View className="flex-1 bg-background">
      <Wash offset={reduceMotion ? undefined : scrollOffset} />
      <HeaderActions actions={[{ icon: "slider.horizontal.3", label: "Adjust my plan", onPress: () => router.push("/plan") }]} />
      <Animated.ScrollView ref={scrollRef} scrollEventThrottle={16} style={{ backgroundColor: "transparent" }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { paddingTop: 8, paddingBottom: clearance + insets.bottom + 32 }]}>
        <Animated.View
          entering={enter(0)}
          className="px-margin"
          style={{
            gap: 6,
            paddingVertical: 20,
          }}
        >
          <T size={28} display accessibilityRole="header">
            {greeting(hour)}{prefs.name ? `, ${prefs.name}` : ""}
          </T>
          {minimal ? null : <T tone="muted">{dailyMessage(today)}</T>}
        </Animated.View>

        <View className="px-margin">
          <RitualLauncher activity={d.next} />
        </View>

        {session ? (
          <PressScale
            accessibilityRole="button"
            accessibilityLabel={`Resume ${session.title}`}
            onPress={() => router.push({ pathname: "/activity/[id]", params: { id: session.id } })}
            className="mx-margin mt-inset min-h-[56px] flex-row items-center gap-item rounded-card bg-primary px-inset py-item active:opacity-85"
          >
            <View style={{ flex: 1 }}>
              <T size={13} tone="onPrimary">In progress</T>
              <T weight="600" tone="onPrimary">{session.title}</T>
            </View>
            <LiveTime date={new Date(p.session!.startedAt)} format="timer" size={17} weight="semibold" color={c.primaryForeground} />
          </PressScale>
        ) : null}

        {shown.map((m, i) => {
          const body = render[m.id](m.large);
          if (!body) return null;
          return (
            <Animated.View key={m.id} entering={enter(i + 1)} className={m.id === "domains" ? "mt-group" : "mt-group px-margin"}>
              {body}
            </Animated.View>
          );
        })}

        {p.sample ? (
          <View className="mt-pause px-margin" style={{ gap: 12 }}>
            <T size={15} tone="muted">{prefs.name} is an example profile with four weeks of made-up history.</T>
            <View className="flex-row"><QuietButton label="Set up my own" onPress={() => router.push("/onboarding")} /></View>
          </View>
        ) : null}
      </Animated.ScrollView>
      <Animated.View pointerEvents="none" style={[{ position: "absolute", left: 0, right: 0, top: insets.top + 64, height: 20, zIndex: 2 }, frostStyle]}>
        <Glass style={{ flex: 1, borderRadius: 0, padding: 0, shadowOpacity: 0, elevation: 0 }}>{null}</Glass>
      </Animated.View>
      <TabActionFab action={tabAction} />
    </View>
  );
}
