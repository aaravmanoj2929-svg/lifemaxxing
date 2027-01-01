import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { ChapterMapSvg } from "@/components/ChapterMapSvg";
import { DateField, SegmentedControl, Stepper, Toggle } from "@/components/native";
import { Chip, Group, PrimaryButton, QuietButton, Row } from "@/components/parts";
import { Block, Field, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import {
  CHAPTER_LENGTHS,
  formatChapterLabel,
  getGoalChapterState,
  goalDeadlineText,
  normalizeChapterLength,
} from "@/lib/chapters";
import { domains as allDomains } from "@/lib/domains";
import { addDays, dayKey, keyToDate } from "@/lib/engine";
import { deleteGoal, domainOf, newId, prioritiseGoal, saveGoal, useProfile, useToday } from "@/lib/store";
import { isAIFeaturesVisible } from "@/lib/ai/types";
import type { Goal } from "@/lib/types";

export default function GoalSheet() {
  const params = useLocalSearchParams<{ id?: string; domain?: string; title?: string }>();
  const p = useProfile();
  const today = useToday();
  const toast = useToast();
  const existing = p.goals.find((g) => g.id === params.id);
  const choices = p.prefs.domains.length ? p.prefs.domains : allDomains.map((d) => d.id);
  const [g, setG] = useState<Goal>(
    existing ?? {
      id: newId(),
      title: params.title ?? "",
      domain: params.domain ?? p.prefs.primary ?? choices[0],
      outcome: "",
      nextAction: "",
      perWeek: 3,
      reviewDate: addDays(today, 14),
      deadline: undefined,
      status: "active",
      chapterLength: 10,
    },
  );
  const [hasDeadline, setHasDeadline] = useState(Boolean(existing?.deadline));
  const set = (patch: Partial<Goal>) => setG((x) => ({ ...x, ...patch }));
  const chapterLength = normalizeChapterLength(g.chapterLength);
  const chapterState = getGoalChapterState({ ...g, chapterLength }, p.completions);
  const deadlineLabel = hasDeadline ? goalDeadlineText(g.deadline, today) : null;
  const domain = domainOf(p, g.domain || choices[0]);
  const templates = domain.goals.filter((t) => t !== g.title);
  const options = choices.includes(g.domain) || !g.domain ? choices : [g.domain, ...choices];

  const save = () => {
    saveGoal({
      ...g,
      title: g.title.trim(),
      domain: g.domain || choices[0],
      nextAction: g.nextAction.trim() || "Decide the first small step",
      deadline: hasDeadline ? g.deadline : undefined,
      chapterLength,
    });
    toast.show({ message: existing ? "Goal updated" : "Goal added" });
    router.back();
  };

  return (
    <Screen sheet>
      <Stack.Screen options={{ title: existing ? "Edit goal" : "New goal" }} />
      <View style={{ gap: 16 }}>
        <Field label="What is your goal?" value={g.title} onChangeText={(t) => set({ title: t })} placeholder="In your own words" autoFocus={!existing && !params.title} />
        {!existing && templates.length ? (
          <View className="flex-row flex-wrap gap-stack">
            {templates.map((t) => <Chip key={t} label={t} onPress={() => set({ title: t })} />)}
          </View>
        ) : null}
        <View style={{ gap: 6 }}>
          <T size={15} tone="muted">Area</T>
          <View className="flex-row flex-wrap gap-stack">
            {options.map((id) => <Chip key={id} label={domainOf(p, id).short} selected={g.domain === id} onPress={() => set({ domain: id })} />)}
          </View>
        </View>
        <View className="rounded-card bg-card p-inset" style={{ gap: 12 }}>
          <View style={{ gap: 2 }}>
            <T size={15} weight="600">Progress map</T>
            <T size={13} tone="muted">
              {formatChapterLabel(chapterState)}. Each completed step moves one spot; undo moves it back.
            </T>
          </View>
          <ChapterMapSvg
            chapterNumber={chapterState.chapterNumber}
            stepInChapter={chapterState.stepInChapter}
            chapterLength={chapterState.chapterLength}
          />
          <SegmentedControl
            options={CHAPTER_LENGTHS.map((n) => ({ label: `${n} steps`, value: String(n) }))}
            value={String(chapterLength)}
            onChange={(value) => set({ chapterLength: normalizeChapterLength(Number(value)) })}
          />
        </View>
        <Field label="What will done look like?" value={g.outcome} onChangeText={(t) => set({ outcome: t })} placeholder="A clear outcome you could tick off" multiline />
        <Field label="Smallest next step" value={g.nextAction} onChangeText={(t) => set({ nextAction: t })} placeholder="Something you could do today" />
        <Group>
          <View style={{ padding: 16 }}>
            <Stepper label="Times a week" detail="Flexible. Change it whenever life does." value={g.perWeek} min={1} max={7} onChange={(v) => set({ perWeek: v })} format={(v) => `${v}×`} />
          </View>
          <View style={{ padding: 16, gap: 10 }}>
            <Toggle
              label="Optional deadline"
              detail={deadlineLabel ?? "Show days left on Today and Progress"}
              value={hasDeadline}
              onChange={(on) => {
                setHasDeadline(on);
                if (on && !g.deadline) set({ deadline: addDays(today, 30) });
              }}
            />
            {hasDeadline && g.deadline ? (
              <DateField
                label="Target date"
                value={keyToDate(g.deadline)}
                onChange={(d) => set({ deadline: dayKey(d) })}
              />
            ) : null}
          </View>
          <View style={{ padding: 16 }}>
            <DateField label="Check-in date" value={keyToDate(g.reviewDate)} onChange={(d) => set({ reviewDate: dayKey(d) })} />
          </View>
        </Group>
        <PrimaryButton label={existing ? "Save changes" : "Add goal"} disabled={!g.title.trim()} onPress={save} />
        {isAIFeaturesVisible() ? (
          <QuietButton
            label="Break into steps"
            icon="sparkles"
            onPress={() =>
              router.push({
                pathname: "/ai/goal-to-chapter",
                params: { goal: g.title, domain: g.domain || choices[0] },
              })
            }
          />
        ) : null}
      </View>
      {existing ? (
        <Block>
          <Group>
            <Row
              icon={existing.status === "active" ? "pause" : "play"}
              title={existing.status === "active" ? "Pause this goal" : "Resume this goal"}
              detail="Pausing keeps everything you have done"
              onPress={() => {
                saveGoal({ ...g, deadline: hasDeadline ? g.deadline : undefined, chapterLength, status: existing.status === "active" ? "paused" : "active" });
                router.back();
              }}
            />
            {p.goals[0]?.id !== existing.id || p.prefs.primary !== existing.domain ? (
              <Row icon="arrow.up" title="Make this my main goal" detail="Its area becomes your focus" onPress={() => { prioritiseGoal(existing.id); router.back(); }} />
            ) : null}
          </Group>
          <View className="flex-row">
            <QuietButton
              destructive
              icon="trash"
              label="Remove goal"
              onPress={() => {
                deleteGoal(existing.id);
                toast.show({ message: "Goal removed", action: { label: "Undo", onPress: () => saveGoal(existing) } });
                router.back();
              }}
            />
          </View>
        </Block>
      ) : null}
    </Screen>
  );
}
