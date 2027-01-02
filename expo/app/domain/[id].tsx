import { router, Stack, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Fragment } from "react";
import { Pressable, View } from "react-native";

import { LearnItButton } from "@/components/lessons/LearnItButton";
import { Meter, SegmentedControl } from "@/components/native";
import { DomainArt, Group, PrimaryButton, QuietButton, Row } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { getActivityGuide, getAreaGuide } from "@/lib/activity-guide";
import { sources } from "@/lib/domains";
import { skillNames, skillStep } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { domainOf, setPrefs } from "@/lib/store";
import type { Level } from "@/lib/types";
import { pathName } from "@/lib/words";

const order: Level[] = ["new", "building", "experienced"];

export default function DomainScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useDay();
  const { p } = d;
  const domain = domainOf(p, id);
  const chosen = p.prefs.domains.includes(id);
  const acts = d.all.filter((a) => a.domain === id);
  const areaGuide = getAreaGuide(domain, acts);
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
  const newGoal = (title?: string) => router.push({ pathname: "/goal", params: { domain: id, ...(title ? { title } : {}) } });

  return (
    <Screen>
      <Stack.Screen options={{ title: domain.short }} />
      <DomainArt domain={domain} style={{ height: 220 }} />
      <View style={{ gap: 8, marginTop: 16 }}>
        <T size={28} display accessibilityRole="header">{domain.name}</T>
        <T>{areaGuide.helpsWith}</T>
        <View className="rounded-card bg-card p-inset" style={{ gap: 2 }}>
          <T size={12} weight="700" tone="primary" style={{ letterSpacing: 1.1 }}>
            EXAMPLE
          </T>
          <T size={15} tone="muted">{areaGuide.example}</T>
        </View>
        <LearnItButton domainId={id} />
      </View>

      <View className="mt-inset flex-row">
        {chosen ? <QuietButton label="Remove from my areas" onPress={toggle} /> : <View style={{ flex: 1 }}><PrimaryButton label="Add to my areas" icon="plus" onPress={toggle} /></View>}
      </View>

      {chosen ? (
        <Block title="Where you are">
          <SegmentedControl options={order.map((l) => ({ label: pathName[l], value: l }))} value={mine} onChange={(l) => setPrefs({ levels: { ...p.prefs.levels, [id]: l } }, true)} />
          <Meter label={skill.name} value={skill.step} max={5} valueText={skill.toNext ? `${skill.toNext} more to ${skillNames[skill.step + 1]}` : `${count} sessions`} />
          {p.prefs.primary !== id ? (
            <View className="flex-row"><QuietButton label="Make this my main focus" onPress={() => setPrefs({ primary: id, secondary: [p.prefs.primary, ...p.prefs.secondary].filter((x) => x && x !== id).slice(0, 2) }, true)} /></View>
          ) : (
            <T size={15} tone="muted">This is your main focus.</T>
          )}
        </Block>
      ) : null}

      <Block title="Goals">
        <Group>
          {goals.map((g) => (
            <Row key={g.id} title={g.title} detail={g.status === "paused" ? "Paused" : `Next: ${g.nextAction}`} onPress={() => router.push({ pathname: "/goal", params: { id: g.id } })} />
          ))}
          {domain.goals.filter((t) => !goals.some((g) => g.title === t)).map((t) => (
            <Row key={t} title={t} detail="Suggested goal" icon="plus.circle" onPress={() => newGoal(t)} />
          ))}
          <Row title="Write my own goal" icon="square.and.pencil" onPress={() => newGoal()} />
        </Group>
      </Block>

      {order.map((level) => {
        const list = acts.filter((a) => a.levels[0] === level);
        if (!list.length) return null;
        return (
          <Block key={level} title={`${pathName[level]} pathway`}>
            <View>
              {list.map((a, i) => (
                <Fragment key={a.id}>
                  {i > 0 ? <View className="h-hairline bg-border" /> : null}
                  <QuestRow activity={a} note={getActivityGuide(a).whatYouDo} />
                </Fragment>
              ))}
            </View>
          </Block>
        );
      })}
      {!acts.length ? (
        <Block title="Activities">
          <T tone="muted">This area is yours to fill. Add the first activity for it.</T>
          <PrimaryButton label="Add an activity" icon="plus" onPress={() => router.push({ pathname: "/add", params: { domain: id } })} />
        </Block>
      ) : null}

      {domain.note ? (
        <Block title="Good to know">
          <T>{domain.note.text}</T>
          <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(sources[domain.note!.source].url)} className="min-h-[44px] justify-center active:opacity-60">
            <T size={15} tone="primary">Source: {sources[domain.note.source].by}, {sources[domain.note.source].title}</T>
          </Pressable>
        </Block>
      ) : null}
    </Screen>
  );
}
