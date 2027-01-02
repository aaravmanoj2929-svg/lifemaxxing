import { router } from "expo-router";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { Platform, Pressable, ScrollView, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChapterMapSvg } from "@/components/ChapterMapSvg";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { HeaderActions, LiveTime, Meter } from "@/components/native";
import { useNow } from "@/components/native/useNow";
import { DomainArt, PrimaryButton, QuietButton, SectionTitle } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { Week } from "@/components/Week";
import { useRemainingToday } from "@/lib/ai/client";
import { isAIFeaturesVisible } from "@/lib/ai/types";
import { useAccount } from "@/lib/auth";
import { formatChapterLabel, goalDeadlineText } from "@/lib/chapters";
import { addDays, daysBetween, getReturnOffer, milestones, planMinutes, skillStep, weekKeys } from "@/lib/engine";
import { impact, success, tick } from "@/lib/haptics";
import { useComplete, useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { useEntrance } from "@/lib/motion";
import { useRunsState } from "@/lib/runs-store";
import {
  addToPlan,
  dismissFreshStart,
  dismissReturn,
  dismissWeeklySideQuest,
  domainOf,
  replaceInPlan,
  restoreInPlan,
  restoreWeeklySideQuest,
  setLighter,
  startLightReturn,
  startSession,
  undoCompletion,
} from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";
import { getLatestToolRecord, toolForArea } from "@/lib/tools";
import type { ModuleId } from "@/lib/types";
import { dailyMessage, firstName, minutesText, personalGreeting, personalLine } from "@/lib/words";

const TWO_MINUTES_SEC = 120;

function formatClock(sec: number): string {
  const clamped = Math.max(0, sec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function Today() {
  const d = useDay();
  const { p, today, plan, done } = d;
  const { prefs } = p;
  const complete = useComplete();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const enter = useEntrance("today");
  const c = useThemeColors();
  const burnt = useBurnt();
  const account = useAccount();
  const remainingToday = useRemainingToday();
  const now = useNow("minute");
  const { runs } = useRunsState();
  const [recentSwaps, setRecentSwaps] = useState<string[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [justFinishedTitle, setJustFinishedTitle] = useState<string | null>(null);
  const [twoMinTargetId, setTwoMinTargetId] = useState<string | null>(null);
  const [twoMinEndsAt, setTwoMinEndsAt] = useState<number | null>(null);
  const [twoMinLeft, setTwoMinLeft] = useState(TWO_MINUTES_SEC);

  const header = useHeaderHeight();
  const top = Platform.OS === "ios" ? 8 : header + 8;
  const minimal = prefs.density === "minimal";
  const data = prefs.density === "data";

  useEffect(() => {
    if (!twoMinEndsAt) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.ceil((twoMinEndsAt - Date.now()) / 1000));
      setTwoMinLeft(left);
      if (left <= 0) clearInterval(id);
    }, 500);
    return () => clearInterval(id);
  }, [twoMinEndsAt]);

  const startTwoMinutes = (activityId: string) => {
    impact();
    setTwoMinTargetId(activityId);
    setTwoMinEndsAt(Date.now() + TWO_MINUTES_SEC * 1000);
    setTwoMinLeft(TWO_MINUTES_SEC);
    startSession(activityId);
  };

  const stopTwoMinutes = () => {
    tick();
    setTwoMinTargetId(null);
    setTwoMinEndsAt(null);
    setTwoMinLeft(TWO_MINUTES_SEC);
  };

  const toggle = (id: string) => {
    const existing = d.doneToday.find((x) => x.activityId === id);
    if (existing) {
      tick();
      undoCompletion(existing.id);
      setJustFinishedTitle(null);
      return;
    }
    const res = complete(id);
    if (res) {
      success();
      setJustFinishedTitle(res.completion.title);
      if (twoMinTargetId === id) stopTwoMinutes();
    }
  };

  const swapTask = (oldId: string) => {
    tick();
    const next = replaceInPlan(oldId, recentSwaps);
    if (!next) {
      toast.show({ message: "Nothing else fits right now" });
      return;
    }
    setRecentSwaps((prev) => [...prev.slice(-6), oldId]);
    toast.show({
      message: `Swapped for ${next.title}`,
      action: { label: "Undo", onPress: () => restoreInPlan(oldId, next.id) },
    });
  };

  const planned = planMinutes(plan.map((a) => a.id), d.all);
  const doneCount = plan.filter((a) => done.has(a.id)).length;
  const doneMinutes = d.doneToday.reduce((s, x) => s + x.minutes, 0);
  const earnedToday = d.doneToday.reduce((s, x) => s + x.xp, 0);
  const allDone = plan.length > 0 && plan.every((a) => done.has(a.id));
  const session = p.session ? d.byId.get(p.session.activityId) : undefined;
  const activeGoal = d.activeGoal;
  const deadlineLabel = goalDeadlineText(activeGoal?.deadline, today);
  const freshStartOffer = d.freshStartOffer;
  const rawReturnOffer = getReturnOffer(p.completions, today, prefs.restDays, p.returnDismissedOn);
  const returnOffer = !freshStartOffer && rawReturnOffer && rawReturnOffer.missedDays >= 3 ? rawReturnOffer : null;
  const shortReturnTask = (freshStartOffer || returnOffer)
    ? [...d.ranked].sort((a, b) => a.activity.minutes - b.activity.minutes)[0]?.activity
    : undefined;
  const shortcutTool = toolForArea(prefs.primary || "growth");
  const shortcutRecord = getLatestToolRecord(shortcutTool.id, p, runs);
  const hour = now.getHours();
  const weekSet = new Set(weekKeys(today));
  const goalSessionsThisWeek = activeGoal
    ? p.completions.filter((x) => x.domain === activeGoal.domain && weekSet.has(x.date)).length
    : 0;

  const twoMinActivity = twoMinTargetId ? d.byId.get(twoMinTargetId) : undefined;
  const nextStep = d.next;
  const restOfList = plan.filter((a) => a.id !== nextStep?.id);
  const isEmptyNewUser = !prefs.domains.length && !plan.length && !activeGoal;

  const heroCard = () => {
    const who = firstName(prefs.name);
    const goalTitle = activeGoal?.title ?? (who ? `A calm step, ${who}` : "Start small today");
    const progressMax = Math.max(1, plan.length);
    const progressLabel = allDone
      ? `All ${plan.length} done today`
      : plan.length
        ? `${doneCount} of ${plan.length} steps done`
        : "No steps yet";

    return (
      <Animated.View
        entering={enter(0)}
        className="mx-margin overflow-hidden rounded-card bg-card"
        style={{
          gap: 16,
          paddingHorizontal: 22,
          paddingVertical: 20,
          borderWidth: 0.5,
          borderColor: c.border,
        }}
      >
        <View style={{ gap: 4 }}>
          <View className="flex-row items-center justify-between" style={{ gap: 8, flexWrap: "wrap" }}>
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
              {activeGoal ? "GOAL" : "TODAY"}
            </T>
            {deadlineLabel ? (
              <T size={13} weight="600" tone="primary" tabular>
                {deadlineLabel}
              </T>
            ) : null}
          </View>
          <T size={28} display accessibilityRole="header" style={{ color: burnt }}>
            {goalTitle}
          </T>
          {activeGoal && d.chapterState ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${formatChapterLabel(d.chapterState)}. Tap to view or edit goal.`}
              onPress={() => router.push({ pathname: "/goal", params: { id: activeGoal.id } })}
              style={{ gap: 6, marginTop: 2 }}
              className="active:opacity-80"
            >
              <T size={14} weight="600" tabular style={{ color: burnt }}>
                {formatChapterLabel(d.chapterState)}
              </T>
              {d.gameFeatures ? (
                <ChapterMapSvg
                  chapterNumber={d.chapterState.chapterNumber}
                  stepInChapter={d.chapterState.stepInChapter}
                  chapterLength={d.chapterState.chapterLength}
                  compact
                />
              ) : null}
            </Pressable>
          ) : null}
          {!minimal && activeGoal ? (
            <T size={14} tone="muted">
              {goalSessionsThisWeek} of {activeGoal.perWeek} this week
            </T>
          ) : !minimal && !activeGoal && !isEmptyNewUser ? (
            <T size={14} tone="muted">{dailyMessage(today)}</T>
          ) : null}
        </View>

        {isEmptyNewUser ? (
          <View style={{ gap: 12 }}>
            <T tone="muted">Turn your goal into one small step you can do today.</T>
            <PrimaryButton label="Add a goal" icon="plus" onPress={() => router.push("/goal")} />
            <QuietButton label="Explore steps" onPress={() => router.push("/explore")} />
          </View>
        ) : prefs.paused ? (
          <View style={{ gap: 12 }}>
            <T tone="muted">Your plan is paused. Everything you have done is kept safe.</T>
            <QuietButton label="Open my plan" onPress={() => router.push("/plan")} />
          </View>
        ) : allDone ? (
          <View style={{ gap: 6 }}>
            <T size={20} display>{who ? `That is today, ${who}.` : "That is today."}</T>
            <T size={15} tone="muted">
              {d.doneToday.length} {d.doneToday.length === 1 ? "step" : "steps"} done, {minutesText(doneMinutes)}
              {d.gameFeatures ? `, +${earnedToday} XP` : ""}. The rest of the day is yours.
            </T>
          </View>
        ) : nextStep ? (
          <View style={{ gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Next step: ${nextStep.title}, ${minutesText(nextStep.minutes)}`}
              onPress={() => router.push({ pathname: "/activity/[id]", params: { id: nextStep.id } })}
              className="flex-row items-center gap-item rounded-control bg-secondary p-item active:opacity-80"
            >
              <DomainArt domain={domainOf(p, nextStep.domain)} rounded={12} style={{ width: 52, height: 52 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1.1 }}>
                  ONE NEXT STEP
                </T>
                <T size={17} weight="600">{nextStep.title}</T>
                <T size={13} tone="muted">
                  {domainOf(p, nextStep.domain).short} · {minutesText(nextStep.minutes)}
                </T>
              </View>
            </Pressable>

            <PrimaryButton
              label="Start"
              icon="play.fill"
              onPress={() => {
                startSession(nextStep.id);
                router.push({ pathname: "/activity/[id]", params: { id: nextStep.id } });
              }}
            />

            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Start just 2 minutes of ${nextStep.title}`}
                onPress={() => startTwoMinutes(nextStep.id)}
                className="min-h-[48px] flex-1 items-center justify-center rounded-control bg-secondary px-3 active:opacity-70"
                style={{ minWidth: 132 }}
              >
                <T size={14} weight="600">Just 2 minutes</T>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Mark ${nextStep.title} done`}
                onPress={() => toggle(nextStep.id)}
                className="min-h-[48px] items-center justify-center rounded-control bg-secondary px-4 active:opacity-70"
                style={{ minWidth: 108, flexGrow: 1 }}
              >
                <T size={14} weight="600">Mark done</T>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <T tone="muted">No steps planned for today yet.</T>
            <PrimaryButton label="Explore steps" onPress={() => router.push("/explore")} />
          </View>
        )}

        {plan.length > 0 && !prefs.paused ? (
          <View style={{ paddingTop: 2 }}>
            <Meter
              label={progressLabel}
              value={doneCount}
              max={progressMax}
              valueText={`${minutesText(doneMinutes)} / ${minutesText(planned)}`}
            />
          </View>
        ) : null}
      </Animated.View>
    );
  };

  const restList = () => {
    if (!restOfList.length || prefs.paused) return null;
    return (
      <View>
        <SectionTitle>Rest of today</SectionTitle>
        <View
          className="overflow-hidden rounded-card bg-card"
          style={{
            paddingHorizontal: 14,
            borderWidth: 0.5,
            borderColor: c.border,
          }}
        >
          {restOfList.map((a, i) => (
            <Fragment key={a.id}>
              {i > 0 ? <View className="ml-[44px] h-hairline bg-border" /> : null}
              <QuestRow
                activity={a}
                done={done.has(a.id)}
                onToggle={() => toggle(a.id)}
                trailing={data && d.gameFeatures ? `${minutesText(a.minutes)}  +${Math.round(5 + a.minutes * (0.6 + 0.2 * a.effort))} XP` : undefined}
              />
            </Fragment>
          ))}
        </View>
      </View>
    );
  };

  const focus = (large: boolean) => {
    if (!prefs.primary) return null;
    const domain = domainOf(p, prefs.primary);
    const goal = p.goals.find((g) => g.domain === prefs.primary && g.status === "active");
    const count = p.completions.filter((x) => x.domain === prefs.primary).length;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Focus area: ${domain.name}`} onPress={() => router.push({ pathname: "/domain/[id]", params: { id: domain.id } })} className="active:opacity-80">
        <DomainArt domain={domain} style={{ height: large ? 196 : 120 }} />
        <View style={{ gap: 2, marginTop: 12 }}>
          <T size={13} tone="muted">Focus area</T>
          <T size={22} display>{goal?.title ?? domain.name}</T>
          <T size={15} tone="muted">{goal ? `Next step: ${goal.nextAction}` : `${skillStep(count).name}. ${domain.blurb}`}</T>
        </View>
      </Pressable>
    );
  };

  const special = () => {
    const kind = prefs.archetype;
    if (kind === "scholar") {
      const due = d.ranked.filter((r) => r.reason.includes("spaced practice")).slice(0, 3);
      return (
        <View>
          <SectionTitle>Due for review</SectionTitle>
          {due.length ? (
            due.map((r, i) => {
              const last = p.completions.filter((x) => x.activityId === r.activity.id).map((x) => x.date).sort().pop();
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
      const days = new Set(p.completions.filter((x) => x.domain === "fitness").map((x) => x.date));
      let streakDays = 0;
      for (let i = 0; i < 14; i++) {
        if (days.has(addDays(today, -i))) streakDays++;
        else if (i > 0) break;
      }
      const restPlanned = plan.some((a) => a.id === "sl-rest");
      return (
        <View style={{ gap: 12 }}>
          <SectionTitle>Recovery</SectionTitle>
          <T>
            {streakDays >= 3
              ? `${streakDays} training days in a row. A rest day now helps the work settle.`
              : streakDays > 0
                ? `${streakDays} training ${streakDays === 1 ? "day" : "days"} in a row. You have room before you need a rest day.`
                : "No training logged yesterday. Rested legs are ready when you are."}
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
          <SectionTitle action={{ label: "All goals", onPress: () => router.push("/goals") }}>Projects</SectionTitle>
          {goals.length ? (
            goals.map((g) => {
              const n = p.completions.filter((x) => x.domain === g.domain && week.has(x.date)).length;
              return <Meter key={g.id} label={g.title} value={Math.min(n, g.perWeek)} max={g.perWeek} valueText={`${n} of ${g.perWeek} this week`} />;
            })
          ) : (
            <T tone="muted">Add a goal and it shows up here with your week.</T>
          )}
        </View>
      );
    }
    if (kind === "builder") {
      const open = milestones(p.completions, p.reviews.length, today).filter((m) => !m.earned).slice(0, 3);
      return (
        <View>
          <SectionTitle action={{ label: "Progress", onPress: () => router.push("/progress") }}>Milestones</SectionTitle>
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
      const tried = new Set(p.completions.map((x) => x.activityId));
      const fresh = d.ranked.filter((r) => !tried.has(r.activity.id) && !plan.includes(r.activity)).slice(0, 3);
      return (
        <View>
          <SectionTitle action={{ label: "Explore", onPress: () => router.push("/explore") }}>Discover</SectionTitle>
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
    const per = prefs.domains.map((id) => ({ id, minutes: p.completions.filter((x) => x.domain === id && week.has(x.date)).reduce((s, x) => s + x.minutes, 0) }));
    const top = Math.max(30, ...per.map((x) => x.minutes));
    const quiet = per.filter((x) => x.minutes === 0);
    return (
      <View style={{ gap: 12 }}>
        <SectionTitle>Balance</SectionTitle>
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
            const count = p.completions.filter((x) => x.domain === id).length;
            return (
              <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${domain.name}, ${skillStep(count).name}`} onPress={() => router.push({ pathname: "/domain/[id]", params: { id } })} style={{ width: 128, gap: 8 }} className="active:opacity-70">
                <DomainArt domain={domain} rounded={16} style={{ width: 128, height: 128 }} />
                <View>
                  <T size={15} weight="600">{domain.short}</T>
                  <T size={13} tone="muted">{skillStep(count).name}</T>
                </View>
              </Pressable>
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
      {prefs.streaks && d.run > 0 ? <T size={15} tone="muted">{d.run}-day streak (rest days included).</T> : null}
    </View>
  );

  const render: Record<ModuleId, (large: boolean) => ReactNode> = {
    quests: () => null,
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
  const hidden = new Set<ModuleId>(
    prefs.lowClutter
      ? ["special", "domains", "level"]
      : d.gameFeatures
        ? []
        : ["level"],
  );
  const extraModules = prefs.modules.filter((m) => m.shown && m.id !== "quests" && !hidden.has(m.id));

  return (
    <View className="flex-1 bg-background">
      <HeaderActions actions={[{ icon: "plus", label: "Add step", onPress: () => router.push("/add") }]} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[readable, { paddingTop: top, paddingBottom: clearance + insets.bottom + 32 }]}>
        {/* 1. Greeting */}
        <View className="mx-margin mb-item" style={{ gap: 2 }}>
          <T size={28} display style={{ color: burnt }}>
            {personalGreeting(hour, prefs.name)}
          </T>
          <T size={14} tone="muted">
            {now.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
            {planned > 0 && !prefs.paused ? ` · ${minutesText(planned)} planned` : ""}
          </T>
        </View>

        {/* Fresh start (5+ days away) or Welcome back */}
        {freshStartOffer ? (
          <Animated.View entering={enter(0)} className="mx-margin mb-inset rounded-card bg-card p-inset" style={{ gap: 10 }}>
            <T size={12} weight="700" style={{ letterSpacing: 1.5, color: burnt }}>
              FRESH START
            </T>
            <T size={22} display style={{ color: burnt }}>
              {personalLine(prefs.name, "Welcome back")}.
            </T>
            <T size={15} tone="muted">
              It has been {freshStartOffer.missedDays} days. Nothing is lost and there is no backlog — pick one easy step when you are ready.
            </T>
            {shortReturnTask ? (
              <View className="rounded-control bg-secondary px-item py-stack">
                <QuestRow
                  activity={shortReturnTask}
                  note={`Easy restart · ${minutesText(shortReturnTask.minutes)}`}
                  onPress={() => {
                    startLightReturn();
                    router.push({ pathname: "/activity/[id]", params: { id: shortReturnTask.id } });
                  }}
                />
              </View>
            ) : null}
            <View style={{ gap: 8, marginTop: 2 }}>
              <PrimaryButton
                label="Take a fresh start"
                icon="leaf"
                onPress={() => {
                  startLightReturn();
                  toast.show({ message: "Fresh start set. Today is lighter." });
                }}
              />
              <Pressable
                accessibilityRole="button"
                onPress={dismissFreshStart}
                className="min-h-[48px] items-center justify-center rounded-control bg-secondary px-inset active:opacity-70"
              >
                <T size={15} weight="600">Keep regular plan</T>
              </Pressable>
            </View>
          </Animated.View>
        ) : returnOffer ? (
          <Animated.View entering={enter(0)} className="mx-margin mb-inset rounded-card bg-card p-inset" style={{ gap: 10 }}>
            <T size={12} weight="700" style={{ letterSpacing: 1.5, color: burnt }}>
              WELCOME BACK
            </T>
            <T size={22} display style={{ color: burnt }}>
              Good to have you back{prefs.name ? `, ${prefs.name}` : ""}.
            </T>
            <T size={15} tone="muted">
              You were away for {returnOffer.missedDays} days. No backlog — just one short step today.
            </T>
            <View style={{ gap: 8, marginTop: 2 }}>
              <PrimaryButton
                label="Start light today"
                icon="leaf"
                onPress={() => {
                  startLightReturn();
                  toast.show({ message: "Today is lighter. Welcome back." });
                }}
              />
              <Pressable
                accessibilityRole="button"
                onPress={dismissReturn}
                className="min-h-[48px] items-center justify-center rounded-control bg-secondary px-inset active:opacity-70"
              >
                <T size={15} weight="600">Resume as usual</T>
              </Pressable>
            </View>
          </Animated.View>
        ) : null}

        {/* Active "Just 2 minutes" countdown card */}
        {twoMinActivity && twoMinEndsAt ? (
          <Animated.View entering={enter(0)} className="mx-margin mb-inset rounded-card bg-card p-inset" style={{ gap: 10 }}>
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
              {twoMinLeft > 0 ? "JUST 2 MINUTES" : "2 MINUTES DONE"}
            </T>
            <View className="flex-row items-baseline justify-between" style={{ gap: 8 }}>
              <T size={20} display style={{ flex: 1, color: burnt }}>
                {twoMinActivity.title}
              </T>
              <T size={28} display tabular style={{ color: burnt }}>
                {formatClock(twoMinLeft)}
              </T>
            </View>
            <T size={14} tone="muted">
              {twoMinLeft > 0
                ? "You can stop when the timer ends or keep going."
                : "Nice start. Mark it done, keep going, or take a break."}
            </T>
            <View className="flex-row" style={{ gap: 8 }}>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label="Mark done"
                  icon="checkmark"
                  onPress={() => toggle(twoMinActivity.id)}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={stopTwoMinutes}
                className="min-h-[52px] justify-center rounded-control bg-secondary px-inset active:opacity-70"
              >
                <T size={14} weight="600">Stop</T>
              </Pressable>
            </View>
          </Animated.View>
        ) : null}

        {/* "What's next?" prompt shown right after finishing a step */}
        {justFinishedTitle ? (
          <Animated.View entering={enter(0)} className="mx-margin mb-inset rounded-card bg-card p-inset" style={{ gap: 8 }}>
            <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
              <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                WHAT&apos;S NEXT?
              </T>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss"
                onPress={() => setJustFinishedTitle(null)}
                hitSlop={8}
              >
                <SymbolView {...symbolProps("xmark")} size={14} tintColor={c.mutedForeground} />
              </Pressable>
            </View>
            <T size={15} tone="muted">
              Finished {justFinishedTitle}.
            </T>
            {nextStep ? (
              <>
                <T size={18} weight="600">{nextStep.title} · {minutesText(nextStep.minutes)}</T>
                <View className="flex-row" style={{ gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <PrimaryButton
                      label="Start next step"
                      icon="play.fill"
                      onPress={() => {
                        setJustFinishedTitle(null);
                        startSession(nextStep.id);
                        router.push({ pathname: "/activity/[id]", params: { id: nextStep.id } });
                      }}
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setJustFinishedTitle(null)}
                    className="min-h-[52px] justify-center rounded-control bg-secondary px-inset active:opacity-70"
                  >
                    <T size={14} weight="600">Rest</T>
                  </Pressable>
                </View>
              </>
            ) : (
              <T size={16} weight="600">You finished every step planned for today.</T>
            )}
          </Animated.View>
        ) : null}

        {/* 2. Goal + One next step with large Start button */}
        {heroCard()}

        {/* Active in-progress session banner */}
        {session && !twoMinActivity ? (
          <Pressable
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
          </Pressable>
        ) : null}

        {/* 3. Rest of today's list (keeps daily plan right under the hero action) */}
        {restOfList.length > 0 && !prefs.paused ? (
          <Animated.View entering={enter(1)} className="mt-group px-margin">
            {restList()}
          </Animated.View>
        ) : null}

        {/* 3.5 Quiet Quick helpers strip + shortcut to Tools Studio */}
        {isAIFeaturesVisible() && !prefs.paused ? (
          <Animated.View
            entering={enter(1)}
            className="mx-margin mt-group overflow-hidden rounded-card bg-card"
            style={{ borderWidth: 0.5, borderColor: c.border }}
          >
            <View
              className="flex-row items-center justify-between px-inset pt-item pb-stack"
              style={{ gap: 8 }}
            >
              <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                QUICK HELPERS
              </T>
              {account.status === "signedIn" ? (
                <T size={12} tone="muted" tabular>
                  {remainingToday} left today
                </T>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Sign in to run AI helpers"
                  onPress={() => {
                    tick();
                    router.push("/sign-in");
                  }}
                  hitSlop={6}
                  className="active:opacity-70"
                >
                  <T size={12} weight="600" tone="primary">
                    Sign in to run
                  </T>
                </Pressable>
              )}
            </View>
            {(
              [
                {
                  route: "/ai/unstick" as const,
                  title: "Unstick today",
                  detail: "Turn a stuck step into something smaller",
                  symbol: "sparkles" as const,
                },
                {
                  route: "/ai/brain-dump" as const,
                  title: "Brain dump",
                  detail: "Sort a messy list into Now, Later, Let go",
                  symbol: "list.bullet" as const,
                },
                {
                  route: "/ai/goal-to-chapter" as const,
                  title: "Goal to chapter",
                  detail: "Draft editable steps from one goal",
                  symbol: "flag" as const,
                },
              ] as const
            ).map((helper, idx) => (
              <Fragment key={helper.route}>
                {idx > 0 ? <View className="ml-[54px] h-hairline bg-border" /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${helper.title}. ${helper.detail}`}
                  onPress={() => {
                    tick();
                    router.push(helper.route);
                  }}
                  className="min-h-[54px] flex-row items-center gap-item px-inset py-stack active:bg-secondary"
                >
                  <View className="h-[32px] w-[32px] items-center justify-center rounded-[10px] bg-secondary">
                    <SymbolView {...symbolProps(helper.symbol)} size={16} tintColor={c.primary} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <T size={15} weight="600">{helper.title}</T>
                    <T size={12.5} tone="muted" numberOfLines={1}>{helper.detail}</T>
                  </View>
                  <SymbolView {...symbolProps("chevron.right")} size={13} tintColor={c.mutedForeground} />
                </Pressable>
              </Fragment>
            ))}
            <View className="h-hairline bg-border" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open camera and AI tools in Tools tab"
              onPress={() => {
                tick();
                router.push("/tools");
              }}
              className="min-h-[48px] flex-row items-center justify-between px-inset active:bg-secondary"
            >
              <T size={13.5} weight="600" tone="primary">Open camera & AI tools</T>
              <SymbolView {...symbolProps("chevron.right")} size={13} tintColor={c.primary} />
            </Pressable>
          </Animated.View>
        ) : null}

        {/* 4. Collapsed More section holding Swap, lighter day, plan settings, side quest & tool shortcut */}
        <View className="mx-margin mt-group">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: moreOpen }}
            onPress={() => setMoreOpen((v) => !v)}
            className="min-h-[52px] flex-row items-center justify-between rounded-card bg-card px-inset active:opacity-75"
            style={{ borderWidth: 0.5, borderColor: c.border }}
          >
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, flex: 1 }}>
              <T weight="600">More</T>
              {!moreOpen ? (
                <T size={13} tone="muted" numberOfLines={1}>
                  Swap · Lighter day · Plan
                </T>
              ) : null}
            </View>
            <SymbolView
              {...symbolProps(moreOpen ? "chevron.up" : "chevron.down")}
              size={15}
              tintColor={c.mutedForeground}
            />
          </Pressable>
        </View>

        {moreOpen ? (
          <>
            {/* Swap, lighter day, and plan settings */}
            <View className="mx-margin mt-inset rounded-card bg-card p-inset" style={{ gap: 10 }}>
              <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                ADJUST TODAY
              </T>
              <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                {nextStep ? (
                  <QuietButton
                    label="Swap next step"
                    icon="arrow.triangle.2.circlepath"
                    onPress={() => swapTask(nextStep.id)}
                  />
                ) : null}
                <QuietButton
                  label={d.lighter ? "Back to a full day" : "Make today lighter"}
                  icon={d.lighter ? "sun.max" : "leaf"}
                  onPress={() => setLighter(!d.lighter)}
                />
                <QuietButton
                  label="Plan settings"
                  icon="slider.horizontal.3"
                  onPress={() => router.push("/plan")}
                />
              </View>
            </View>

            {d.gameFeatures && d.dailyThree.length > 0 && !prefs.paused ? (
              <Animated.View entering={enter(0)} className="mx-margin mt-group" style={{ gap: 8 }}>
                <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                  DAILY THREE
                </T>
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  {d.dailyThree.map((item) => (
                    <Pressable
                      key={item.slot}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.label}: ${item.activity.title}, ${minutesText(item.activity.minutes)}${item.done ? ", done" : ""}`}
                      onPress={() => toggle(item.activity.id)}
                      onLongPress={() => router.push({ pathname: "/activity/[id]", params: { id: item.activity.id } })}
                      style={{ flex: 1, minWidth: 96, gap: 3, opacity: item.done ? 0.65 : 1 }}
                      className="rounded-card bg-card px-item py-item active:opacity-75"
                    >
                      <T size={12} weight="700" tone={item.done ? "primary" : "muted"}>
                        {item.label.toUpperCase()}{item.done ? " · DONE" : ""}
                      </T>
                      <T size={14} weight="600" numberOfLines={2}>
                        {item.activity.title}
                      </T>
                      <T size={12} tone="muted" tabular>
                        {minutesText(item.activity.minutes)}
                      </T>
                    </Pressable>
                  ))}
                </View>
              </Animated.View>
            ) : null}

            {d.gameFeatures && d.weeklySideQuest ? (
              <Animated.View entering={enter(0)} className="mx-margin mt-group rounded-card bg-card p-inset" style={{ gap: 10 }}>
                <View style={{ gap: 2 }}>
                  <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                    OPTIONAL BONUS STEP
                  </T>
                  <T size={20} display style={{ color: burnt }}>
                    {d.weeklySideQuest.activity.title}
                  </T>
                  <T size={14} tone="muted">
                    One small bonus for the week · {minutesText(d.weeklySideQuest.activity.minutes)}. Skip freely.
                  </T>
                </View>
                <View className="flex-row" style={{ gap: 8, flexWrap: "wrap" }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      startSession(d.weeklySideQuest!.activity.id);
                      router.push({ pathname: "/activity/[id]", params: { id: d.weeklySideQuest!.activity.id } });
                    }}
                    className="min-h-[44px] justify-center rounded-control bg-primary px-inset active:opacity-80"
                  >
                    <T size={14} weight="600" tone="onPrimary">Start</T>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      const prev = p.weeklySideQuest;
                      dismissWeeklySideQuest(d.weeklySideQuest!.weekStart);
                      toast.show({
                        message: "Bonus step hidden for this week",
                        action: { label: "Undo", onPress: () => restoreWeeklySideQuest(prev) },
                      });
                    }}
                    className="min-h-[44px] justify-center rounded-control bg-secondary px-inset active:opacity-70"
                  >
                    <T size={14} weight="600">Not this week</T>
                  </Pressable>
                </View>
              </Animated.View>
            ) : null}

            {extraModules.map((m, i) => {
              const body = render[m.id](m.large);
              if (!body) return null;
              return (
                <Animated.View key={m.id} entering={enter(i)} className={m.id === "domains" ? "mt-group" : "mt-group px-margin"}>
                  {body}
                </Animated.View>
              );
            })}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${shortcutTool.name}`}
              onPress={() => router.push(shortcutTool.route as never)}
              className="mx-margin mt-group rounded-card bg-card p-inset active:opacity-80"
              style={{ gap: 4 }}
            >
              <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                TOOL SHORTCUT
              </T>
              <T size={20} display style={{ color: burnt }}>
                {shortcutTool.name}
              </T>
              <T size={14} tone="muted">
                {shortcutRecord ?? shortcutTool.purpose}
              </T>
            </Pressable>
          </>
        ) : null}

        {p.sample ? (
          <View className="mt-pause px-margin" style={{ gap: 12 }}>
            <T size={15} tone="muted">{prefs.name} is an example profile with four weeks of made-up history.</T>
            <View className="flex-row"><QuietButton label="Set up my own" onPress={() => router.push("/onboarding")} /></View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
