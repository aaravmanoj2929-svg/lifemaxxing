import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { Toggle } from "@/components/native";
import { Group, PrimaryButton } from "@/components/parts";
import { Block, Field, Screen } from "@/components/Screen";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { keyToDate } from "@/lib/engine";
import { useDay } from "@/lib/hooks";
import { domainOf, newId, saveReview } from "@/lib/store";
import { minutesText } from "@/lib/words";

export default function Review() {
  const d = useDay();
  const { p, today } = d;
  const toast = useToast();
  const [well, setWell] = useState("");
  const [hard, setHard] = useState("");
  const [next, setNext] = useState("");
  const [pause, setPause] = useState<string[]>([]);
  const [daily, setDaily] = useState(p.prefs.dailyMinutes);
  const week = new Set(d.stats.map((s) => s.key));
  const done = p.completions.filter((c) => week.has(c.date));
  const minutes = done.reduce((s, c) => s + c.minutes, 0);
  const per = new Map<string, number>();
  for (const c of done) per.set(c.domain, (per.get(c.domain) ?? 0) + 1);
  const top = [...per.entries()].sort((a, b) => b[1] - a[1]);
  const active = p.goals.filter((g) => g.status === "active");
  const summary = `${done.length} activities, ${minutesText(minutes)}`;

  const save = () => {
    saveReview({ id: newId(), date: today, well: well.trim(), hard: hard.trim(), next: next.trim(), summary }, { pause, lighter: daily < p.prefs.dailyMinutes, dailyMinutes: daily });
    toast.show({ message: "Review saved. Next week is set." });
    router.back();
  };

  return (
    <Screen>
      <T size={28} display accessibilityRole="header">Your week</T>
      <T style={{ marginTop: 4 }}>
        {done.length ? `You did ${summary} across ${d.stats.filter((s) => s.count).length} days.` : "A quiet week. That happens, and it is a fine place to start from."}
        {top.length ? ` Most of it went to ${top.slice(0, 2).map(([id]) => domainOf(p, id).short).join(" and ")}.` : ""}
      </T>

      <Block title="Look back">
        <Field label="What went well?" value={well} onChangeText={setWell} multiline placeholder="Anything, however small" />
        <Field label="What felt difficult?" value={hard} onChangeText={setHard} multiline placeholder="No judgement, just noticing" />
        <Field label="What do you want to continue, change or pause?" value={next} onChangeText={setNext} multiline />
      </Block>

      <Block title="Next week">
        <Group>
          <View style={{ padding: 16 }}>
            <Slider label="Time each day" value={daily} min={10} max={120} step={5} exact defaultValue={p.prefs.dailyMinutes} format={(v) => minutesText(v)} detail={daily < p.prefs.dailyMinutes ? "A lighter week. Good call if this one was heavy." : daily > p.prefs.dailyMinutes ? "A fuller week. Keep a rest day in it." : "Same as this week."} onChange={setDaily} />
          </View>
          {active.map((g) => (
            <View key={g.id} style={{ padding: 16 }}>
              <Toggle label={g.title} detail={pause.includes(g.id) ? "Pausing for now" : "Continuing"} value={!pause.includes(g.id)} onChange={(on) => setPause((x) => (on ? x.filter((i) => i !== g.id) : [...x, g.id]))} />
            </View>
          ))}
        </Group>
        <PrimaryButton label="Save and set next week" onPress={save} />
      </Block>

      {p.reviews.length ? (
        <Block title="Earlier reviews">
          {[...p.reviews].reverse().slice(0, 6).map((r) => (
            <View key={r.id} className="rounded-card bg-card p-inset" style={{ gap: 4 }}>
              <T size={15} tone="muted">{keyToDate(r.date).toLocaleDateString(undefined, { month: "long", day: "numeric" })} · {r.summary}</T>
              {r.well ? <T>Went well: {r.well}</T> : null}
              {r.hard ? <T>Difficult: {r.hard}</T> : null}
              {r.next ? <T>Next: {r.next}</T> : null}
            </View>
          ))}
        </Block>
      ) : null}
    </Screen>
  );
}
