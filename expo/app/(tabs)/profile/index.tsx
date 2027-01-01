import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Group, QuietButton, Row } from "@/components/parts";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/auth";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { sampleOrder } from "@/lib/samples";
import { clearAllRuns } from "@/lib/runs-store";
import { domainOf, eraseMine, resetExamples, resetMyProgress, switchProfile, useAppState } from "@/lib/store";
import { archetypes, themes } from "@/lib/themes";
import { minutesText } from "@/lib/words";

export default function ProfileTab() {
  const d = useDay();
  const { p } = d;
  const state = useAppState();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [confirm, setConfirm] = useState<"erase" | "progress" | null>(null);
  const account = useAccount();
  const me = state.profiles.me;
  const ids = [...(me ? ["me"] : []), ...sampleOrder];
  const title = (g: string) => <T size={15} tone="muted" style={{ marginBottom: 8, marginLeft: 16 }}>{g}</T>;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" className="bg-background" contentContainerStyle={[readable, { paddingHorizontal: 16, paddingTop: 8, paddingBottom: clearance + insets.bottom + 32 }]}>
      <View style={{ paddingHorizontal: 4, gap: 2 }}>
        <T size={28} display>{p.prefs.name || "You"}</T>
        <T tone="muted">Level {d.level.level} · {archetypes[p.prefs.archetype].name}{p.sample ? " · example" : ""}</T>
      </View>

      <View className="mt-group">
        {title("Mine")}
        <Group>
          <Row icon="slider.horizontal.3" title="My plan" value={`${minutesText(p.prefs.dailyMinutes)} a day`} onPress={() => router.push("/plan")} />
          <Row icon="flag" title="Goals" value={String(p.goals.filter((g) => g.status === "active").length)} onPress={() => router.push("/goals")} />
          <Row icon="square.grid.2x2" title="Areas and focus" value={p.prefs.primary ? domainOf(p, p.prefs.primary).short : "None yet"} onPress={() => router.push("/onboarding")} detail={p.sample ? "Sets up your own profile" : undefined} />
          <Row icon="book" title="Weekly review" onPress={() => router.push("/review")} />
        </Group>
      </View>

      <View className="mt-group">
        {title("Account")}
        <Group>
          <Row
            icon="person.circle"
            title={account.status === "signedIn" ? account.email || "Signed in" : "Sign in"}
            detail={account.status === "signedIn" ? "Signed in" : "Optional. Google or email."}
            onPress={() => router.push("/sign-in")}
          />
        </Group>
      </View>

      <View className="mt-group">
        {title("Look and feel")}
        <Group>
          <Row icon="paintpalette" title="Appearance" value={themes[p.prefs.theme].name} onPress={() => router.push("/appearance")} />
          <Row icon="list.bullet" title="Today layout" value={archetypes[p.prefs.archetype].name.replace("The ", "")} onPress={() => router.push("/arrange")} />
        </Group>
      </View>

      <View className="mt-group">
        {title("Preview another profile")}
        <Group>
          {ids.map((id) => {
            const x = state.profiles[id];
            return (
              <Row
                key={id}
                title={id === "me" ? `${x.prefs.name || "My profile"}` : `${x.prefs.name}, ${archetypes[x.prefs.archetype].name.replace("The ", "")}`}
                detail={id === "me" ? "Yours" : `Example · ${themes[x.prefs.theme].name} theme`}
                selected={state.activeId === id}
                onPress={() => switchProfile(id)}
              />
            );
          })}
        </Group>
        <T size={13} tone="muted" style={{ margin: 8, marginLeft: 16 }}>Examples show how the app changes with different choices. Their history is made up.</T>
      </View>

      <View className="mt-group">
        {title("About")}
        <Group>
          <Row icon="info.circle" title="How LifeMaxxing works" onPress={() => router.push("/evidence")} />
        </Group>
      </View>

      <View className="mt-group">
        {title("Reset")}
        <Group>
          <Row
            title="Reset example profiles"
            detail="Puts the three examples back as they were"
            onPress={() => {
              resetExamples();
              toast.show({ message: "Examples reset" });
            }}
          />
          {!p.sample ? <Row title="Clear my progress" destructive onPress={() => setConfirm("progress")} /> : null}
          {me ? <Row title="Erase my profile" destructive onPress={() => setConfirm("erase")} /> : null}
        </Group>
        {confirm ? (
          <View className="mt-item rounded-card bg-card p-inset" style={{ gap: 12 }}>
            <T weight="600">{confirm === "erase" ? "Erase your profile, goals and history?" : "Clear everything you have completed?"}</T>
            <T size={15} tone="muted">This cannot be undone.</T>
            <View className="flex-row gap-item">
              <QuietButton label="Cancel" onPress={() => setConfirm(null)} />
              <QuietButton
                destructive
                label={confirm === "erase" ? "Erase" : "Clear"}
                onPress={() => {
                  if (confirm === "erase") {
                    clearAllRuns();
                    eraseMine();
                    router.replace("/onboarding");
                  } else {
                    clearAllRuns();
                    resetMyProgress();
                  }
                  setConfirm(null);
                }}
              />
            </View>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
