import { router, Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActivityInteraction } from "@/components/activity/ActivityInteraction";
import { StepByStep } from "@/components/activity/StepByStep";
import { Glass } from "@/components/Glass";
import { LearnItButton } from "@/components/lessons/LearnItButton";
import { HeaderActions, LiveTime } from "@/components/native";
import { DomainArt, PrimaryButton, QuietButton } from "@/components/parts";
import { Block, Field, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { personalizeActivityGuide } from "@/lib/activity-guide";
import { sources } from "@/lib/domains";
import { useComplete, useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import {
  addToPlan,
  dismissActivity,
  domainOf,
  endSession,
  removeFromPlan,
  replaceInPlan,
  restoreDismissed,
  restoreInPlan,
  startSession,
  toggleFavourite,
  toggleSaved,
  undoCompletion,
} from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { effortName, minutesText, pathName } from "@/lib/words";

export default function ActivityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDay();
  const { p } = d;
  const a = d.byId.get(id);
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const toast = useToast();
  const complete = useComplete();
  const [reflection, setReflection] = useState("");

  const activeGoals = useMemo(() => p.goals.filter((g) => g.status === "active"), [p.goals]);
  const domain = a ? domainOf(p, a.domain) : null;
  const guide = useMemo(() => {
    if (!a || !domain) return null;
    return personalizeActivityGuide({
      activity: a,
      prefs: p.prefs,
      domain,
      activeGoals,
    });
  }, [a, activeGoals, domain, p.prefs]);

  if (!a || !domain || !guide) {
    return (
      <Screen>
        <T size={22} display>This activity is no longer here</T>
        <View className="mt-inset">
          <PrimaryButton label="Back" onPress={() => router.back()} />
        </View>
      </Screen>
    );
  }

  const planned = d.plan.some((x) => x.id === id);
  const doneEntry = d.doneToday.find((x) => x.activityId === id);
  const running = p.session?.activityId === id;
  const fav = p.favourites.includes(id);
  const saved = p.saved.includes(id);
  const times = p.completions.filter((x) => x.activityId === id).length;

  const finish = () => {
    complete(id, reflection);
    setReflection("");
  };
  const notForMe = () => {
    dismissActivity(id);
    toast.show({
      message: "Hidden from suggestions",
      action: { label: "Undo", onPress: () => restoreDismissed(id) },
    });
    router.back();
  };
  const swap = () => {
    const next = replaceInPlan(id);
    if (next) {
      toast.show({
        message: `Replaced with ${next.title}`,
        action: {
          label: "Undo",
          onPress: () => {
            restoreInPlan(id, next.id);
            router.replace({ pathname: "/activity/[id]", params: { id } });
          },
        },
      });
      router.replace({ pathname: "/activity/[id]", params: { id: next.id } });
    } else {
      toast.show({ message: "Nothing else fits right now" });
    }
  };

  const footer = (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 12,
        right: 12,
        bottom: insets.bottom + 12,
        alignItems: "center",
      }}
    >
      <Glass
        style={[
          readable,
          {
            borderRadius: 28,
            padding: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
          },
        ]}
      >
      {doneEntry ? (
        <>
          <T style={{ flex: 1, paddingLeft: 12 }} weight="600">
            Done today, +{doneEntry.xp} XP
          </T>
          <Pressable
            accessibilityRole="button"
            onPress={() => undoCompletion(doneEntry.id)}
            className="min-h-[48px] justify-center rounded-full px-inset active:opacity-60"
          >
            <T tone="primary" weight="600">Undo</T>
          </Pressable>
        </>
      ) : running ? (
        <>
          <View style={{ paddingLeft: 12, minWidth: 76 }}>
            <LiveTime
              date={new Date(p.session!.startedAt)}
              format="timer"
              size={22}
              weight="semibold"
              color={c.foreground}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Stop without finishing"
            onPress={endSession}
            className="min-h-[48px] justify-center px-item active:opacity-60"
          >
            <T tone="muted">Stop</T>
          </Pressable>
          <View style={{ flex: 1 }}>
            <PrimaryButton label="Finish" icon="checkmark" onPress={finish} />
          </View>
        </>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={finish}
            className="min-h-[52px] justify-center px-inset active:opacity-60"
          >
            <T weight="600">Mark done</T>
          </Pressable>
          <View style={{ flex: 1 }}>
            <PrimaryButton label="Do now" icon="play.fill" onPress={() => startSession(id)} />
          </View>
        </>
      )}
      </Glass>
    </View>
  );

  const metaParts = [
    domain.short,
    minutesText(a.minutes),
    effortName[a.effort],
    pathName[guide.level],
  ];

  const showSeparateReflection =
    !doneEntry && guide.interaction !== "reflection" && guide.interaction !== "planner";

  return (
    <Screen bottom={96} footer={footer}>
      <Stack.Screen options={{ title: "" }} />
      <HeaderActions
        actions={[
          {
            icon: fav ? "star.fill" : "star",
            label: fav ? "Remove favourite" : "Favourite",
            onPress: () => toggleFavourite(id),
          },
        ]}
      />

      <DomainArt domain={domain} style={{ height: 152 }} />

      <View style={{ gap: 6, marginTop: 16 }}>
        <T size={14} tone="muted">
          {metaParts.join(" · ")}
        </T>
        <T size={28} display accessibilityRole="header">
          {a.title}
        </T>
        {guide.shorterThanDefault ? (
          <T size={13} tone="primary">
            Fits tighter days with the {guide.suggestedMinutes}-min shorter version below.
          </T>
        ) : null}
        <LearnItButton activityId={id} />
      </View>

      {/* 1. What you'll do */}
      <Block title="What you'll do">
        <T size={17}>{guide.whatYouDo}</T>
      </Block>

      {/* 2. Why it helps */}
      <Block title="Why it helps">
        <T>{guide.whyItHelps}</T>
        {a.source ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => WebBrowser.openBrowserAsync(sources[a.source!].url)}
            className="min-h-[40px] justify-center active:opacity-60"
          >
            <T size={14} tone="primary">
              Source: {sources[a.source].by}, {sources[a.source].title}
            </T>
          </Pressable>
        ) : null}
      </Block>

      {/* 3. Worked example */}
      <Block title="Example">
        <View className="rounded-card bg-card p-inset">
          <T size={15}>{guide.example}</T>
        </View>
      </Block>

      {/* 4. Steps — one at a time with "I'm stuck" and "Easier version" */}
      <StepByStep
        steps={a.steps}
        stepHelp={guide.stepHelp}
        fallbackStuckTip={guide.stuckTip}
        fallbackEasier={guide.easierVersion}
      />

      {/* 5. Try it — interaction tailored to the task */}
      <ActivityInteraction
        guide={guide}
        activityTitle={a.title}
        steps={a.steps}
        reflection={reflection}
        onReflectionChange={setReflection}
        onStartSession={() => {
          if (!p.session) startSession(id);
        }}
      />

      {/* 6. Done when */}
      <Block title="Done when">
        <T>{a.done}</T>
        {times > 0 ? (
          <T size={14} tone="muted">
            You have done this {times} {times === 1 ? "time" : "times"}.
          </T>
        ) : null}
      </Block>

      {a.resources.length > 0 ? (
        <T size={14} tone="muted" style={{ marginTop: 12 }}>
          You need: {a.resources.join(", ")}
        </T>
      ) : null}

      {showSeparateReflection ? (
        <Block title="Note">
          <Field
            label={`${a.reflect ?? "Anything you want to remember?"} Optional.`}
            value={reflection}
            onChangeText={setReflection}
            multiline
            placeholder="A line or two"
          />
        </Block>
      ) : doneEntry?.reflection ? (
        <Block title="Your note">
          <T>{doneEntry.reflection}</T>
        </Block>
      ) : null}

      <View className="mt-group flex-row flex-wrap gap-stack">
        <QuietButton
          label={planned ? "Remove from today" : "Add to my plan"}
          icon={planned ? "minus" : "plus"}
          onPress={() => (planned ? removeFromPlan(id) : addToPlan(id))}
        />
        <QuietButton
          label={saved ? "Saved" : "Save for later"}
          icon={saved ? "bookmark.fill" : "bookmark"}
          onPress={() => toggleSaved(id)}
        />
      </View>

      <View className="mt-stack flex-row flex-wrap gap-stack">
        {planned && !doneEntry ? (
          <QuietButton
            label="Replace with another"
            icon="arrow.triangle.2.circlepath"
            onPress={swap}
          />
        ) : null}
        <QuietButton label="Not for me" icon="hand.thumbsdown" onPress={notForMe} />
      </View>
    </Screen>
  );
}
