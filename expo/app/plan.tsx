import { Fragment } from "react";
import { View } from "react-native";

import { Toggle } from "@/components/native";
import { Group } from "@/components/parts";
import { QuestRow } from "@/components/QuestRow";
import { Block, Screen } from "@/components/Screen";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { planMinutes } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { planDefaults } from "@/lib/samples";
import { domainOf, setPrefs } from "@/lib/store";
import { effortName, minutesText } from "@/lib/words";

const paceName = ["", "Very gentle", "Gentle", "Steady", "Stretching", "Ambitious"];

export default function Plan() {
  const d = useDay();
  const { p, plan } = d;
  const { prefs } = p;
  const planned = planMinutes(plan.map((a) => a.id), d.all);
  const weekly = prefs.sessionsPerWeek * prefs.sessionMinutes;
  const pad = { padding: 16 } as const;

  return (
    <Screen>
      <T tone="muted">Move a slider and today's plan changes straight away.</T>
      <View className="mt-inset rounded-card bg-card p-inset">
        <T size={15} tone="muted">
          {prefs.paused ? "Paused" : `Today: ${plan.length} ${plan.length === 1 ? "activity" : "activities"}, ${minutesText(planned)}`}
        </T>
        {prefs.paused ? null : plan.map((a, i) => (
          <Fragment key={a.id}>
            {i > 0 ? <View className="h-hairline bg-border" /> : null}
            <QuestRow activity={a} done={d.done.has(a.id)} />
          </Fragment>
        ))}
      </View>

      <Block title="Time">
        <Group>
          <View style={pad}>
            <Slider label="Time each day" value={prefs.dailyMinutes} min={10} max={120} step={5} exact defaultValue={planDefaults.dailyMinutes} format={(v) => minutesText(v)} minLabel="10 min" maxLabel="2 h" onChange={(v) => setPrefs({ dailyMinutes: v }, true)} />
          </View>
          <View style={pad}>
            <Slider label="Longest session" value={prefs.sessionMinutes} min={5} max={60} step={5} defaultValue={planDefaults.sessionMinutes} format={(v) => `${v} min`} minLabel="5 min" maxLabel="60 min" onChange={(v) => setPrefs({ sessionMinutes: v }, true)} />
          </View>
          <View style={pad}>
            <Slider label="Sessions each week" value={prefs.sessionsPerWeek} min={1} max={7} ticks defaultValue={planDefaults.sessionsPerWeek} format={(v) => `${v} ${v === 1 ? "session" : "sessions"}/week`} detail={`About ${minutesText(weekly)} a week at your longest session.`} onChange={(v) => setPrefs({ sessionsPerWeek: v })} />
          </View>
          <View style={pad}>
            <Toggle label="My weeks vary" detail="Suggestions stay short so they fit a busy week" value={prefs.varies} onChange={(v) => setPrefs({ varies: v, sessionMinutes: v ? Math.min(prefs.sessionMinutes, 15) : prefs.sessionMinutes }, true)} />
          </View>
        </Group>
      </Block>

      <Block title="Challenge">
        <Group>
          <View style={pad}>
            <Slider label="Effort" value={prefs.effort} min={1} max={3} ticks defaultValue={planDefaults.effort} format={(v) => effortName[v]} minIcon="leaf" maxIcon="bolt" detail="Gentle keeps to easy activities. Demanding allows harder ones, never unsafe ones." onChange={(v) => setPrefs({ effort: v }, true)} />
          </View>
          <View style={pad}>
            <Slider label="Pace of progression" value={prefs.pace} min={1} max={5} ticks defaultValue={planDefaults.pace} format={(v) => paceName[v]} detail="Higher brings in activities from the next level up sooner." onChange={(v) => setPrefs({ pace: v }, true)} />
          </View>
        </Group>
      </Block>

      {prefs.domains.length > 1 ? (
        <Block title="Emphasis">
          <T size={15} tone="muted">How much each area shows up in suggestions.</T>
          <Group>
            {prefs.domains.map((id) => (
              <View key={id} style={pad}>
                <Slider label={domainOf(p, id).short} value={prefs.emphasis[id] ?? 50} min={0} max={100} step={10} defaultValue={50} format={(v) => `${v}%`} onChange={(v) => setPrefs({ emphasis: { ...prefs.emphasis, [id]: v } }, true)} />
              </View>
            ))}
          </Group>
        </Block>
      ) : null}

      <Block title="Rest and streaks">
        <Group>
          <View style={pad}>
            <Toggle label="Show my active-day streak" value={prefs.streaks} onChange={(v) => setPrefs({ streaks: v })} />
          </View>
          {prefs.streaks ? (
            <View style={pad}>
              <Slider label="Rest days that keep a streak" value={prefs.restDays} min={0} max={3} ticks defaultValue={2} format={(v) => `${v} in a row`} detail="Missing more starts a new streak. Nothing you earned is taken away." onChange={(v) => setPrefs({ restDays: v })} />
            </View>
          ) : null}
          <View style={pad}>
            <Toggle label="Pause my plan" detail="For holidays, illness or a heavy week" value={prefs.paused} onChange={(v) => setPrefs({ paused: v })} />
          </View>
        </Group>
      </Block>
    </Screen>
  );
}
