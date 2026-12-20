import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Chip, PrimaryButton } from "@/components/parts";
import { Field, Screen } from "@/components/Screen";
import { Slider } from "@/components/Slider";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { domains as allDomains } from "@/lib/domains";
import { addCustomActivity, domainOf, useProfile } from "@/lib/store";

export default function Add() {
  const params = useLocalSearchParams<{ domain?: string }>();
  const p = useProfile();
  const toast = useToast();
  const base = p.prefs.domains.length ? p.prefs.domains : allDomains.map((d) => d.id);
  const choices = params.domain && !base.includes(params.domain) ? [params.domain, ...base] : base;
  const [title, setTitle] = useState("");
  const [domain, setDomain] = useState(params.domain ?? p.prefs.primary ?? choices[0]);
  const [minutes, setMinutes] = useState(15);
  const [effort, setEffort] = useState<"1" | "2" | "3">("1");

  return (
    <Screen sheet>
      <View style={{ gap: 16 }}>
        <Field label="What will you do?" value={title} onChangeText={setTitle} placeholder="Call grandma, practise scales, tidy the bike" autoFocus />
        <View style={{ gap: 6 }}>
          <T size={15} tone="muted">Area</T>
          <View className="flex-row flex-wrap gap-stack">
            {choices.map((id) => <Chip key={id} label={domainOf(p, id).short} selected={domain === id} onPress={() => setDomain(id)} />)}
          </View>
        </View>
        <Slider label="How long" value={minutes} min={5} max={90} step={5} exact format={(v) => `${v} min`} onChange={setMinutes} />
        <View style={{ gap: 6 }}>
          <T size={15} tone="muted">Effort</T>
          <SegmentedControl options={[{ label: "Gentle", value: "1" }, { label: "Moderate", value: "2" }, { label: "Demanding", value: "3" }]} value={effort} onChange={setEffort} />
        </View>
        <PrimaryButton
          label="Add to today"
          disabled={!title.trim()}
          onPress={() => {
            const a = addCustomActivity({ title, domain: domain || choices[0], minutes, effort: Number(effort) as 1 | 2 | 3 });
            toast.show({ message: `${a.title} added to today` });
            router.back();
          }}
        />
      </View>
    </Screen>
  );
}
