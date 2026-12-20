import { router } from "expo-router";
import { View } from "react-native";

import { HeaderActions } from "@/components/native";
import { Group, PrimaryButton, Row } from "@/components/parts";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { keyToDate } from "@/lib/engine";
import { domainOf, useProfile } from "@/lib/store";

export default function Goals() {
  const p = useProfile();
  const active = p.goals.filter((g) => g.status === "active");
  const paused = p.goals.filter((g) => g.status === "paused");
  const row = (g: (typeof p.goals)[number], i: number) => (
    <Row
      key={g.id}
      title={g.title}
      detail={`${domainOf(p, g.domain).short} · ${g.perWeek}× a week · review ${keyToDate(g.reviewDate).toLocaleDateString(undefined, { month: "short", day: "numeric" })}${i === 0 && g.status === "active" ? " · first priority" : ""}`}
      onPress={() => router.push({ pathname: "/goal", params: { id: g.id } })}
    />
  );
  return (
    <Screen>
      <HeaderActions actions={[{ icon: "plus", label: "New goal", onPress: () => router.push("/goal") }]} />
      {!p.goals.length ? (
        <View style={{ gap: 12 }}>
          <T size={22} display>No goals yet</T>
          <T tone="muted">A goal turns something you want into a clear outcome and one next step.</T>
          <PrimaryButton label="Write a goal" icon="plus" onPress={() => router.push("/goal")} />
        </View>
      ) : (
        <>
          <T tone="muted">Open a goal to change it, pause it, put it first or remove it.</T>
          {active.length ? <Block title="Active"><Group>{active.map(row)}</Group></Block> : null}
          {paused.length ? <Block title="Paused"><Group>{paused.map(row)}</Group></Block> : null}
          <View className="mt-group"><PrimaryButton label="New goal" icon="plus" onPress={() => router.push("/goal")} /></View>
        </>
      )}
    </Screen>
  );
}
