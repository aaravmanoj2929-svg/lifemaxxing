import { router } from "expo-router";
import { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Group, QuietButton, Row } from "@/components/parts";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/auth";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { clearAllRuns } from "@/lib/runs-store";
import { clearSavedScans } from "@/lib/ai/scans-store";
import { sampleOrder } from "@/lib/samples";
import { domainOf, eraseMine, resetExamples, resetMyProgress, switchProfile, useAppState } from "@/lib/store";
import { useThemeColors } from "@/lib/theme";
import { themes } from "@/lib/themes";
import { layoutLabel, minutesText } from "@/lib/words";

export default function ProfileTab() {
  const d = useDay();
  const { p } = d;
  const state = useAppState();
  const toast = useToast();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [confirm, setConfirm] = useState<"erase" | "progress" | null>(null);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const account = useAccount();
  const me = state.profiles.me;
  const ids = [...(me ? ["me"] : []), ...sampleOrder];

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="bg-background"
      contentContainerStyle={[
        readable,
        {
          paddingHorizontal: 16,
          paddingTop: 8,
          paddingBottom: clearance + insets.bottom + 32,
          gap: 24,
        },
      ]}
    >
      <View
        className="flex-row items-center rounded-card bg-card p-inset"
        style={{ gap: 14, borderWidth: 0.5, borderColor: c.border }}
      >
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: c.secondary,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: c.border,
          }}
        >
          <T size={20} display style={{ color: c.primary }}>
            {(p.prefs.name.trim()[0] || "Y").toUpperCase()}
          </T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T size={24} display>{p.prefs.name || "You"}</T>
          <T size={13} tone="muted">
            {d.gameFeatures ? `Level ${d.level.level} · ` : ""}
            {layoutLabel[p.prefs.archetype]} layout
            {p.prefs.streaks && d.run > 0 ? ` · ${d.run}-day streak` : ""}
            {p.sample ? " · example" : ""}
          </T>
        </View>
      </View>

      <Group>
        <Row icon="slider.horizontal.3" title="My plan" value={`${minutesText(p.prefs.dailyMinutes)} a day`} onPress={() => router.push("/plan")} />
        <Row icon="flag" title="Goals" value={String(p.goals.filter((g) => g.status === "active").length)} onPress={() => router.push("/goals")} />
        <Row icon="square.grid.2x2" title="Focus area" value={p.prefs.primary ? domainOf(p, p.prefs.primary).short : "None yet"} onPress={() => router.push("/onboarding")} />
        <Row icon="book" title="Weekly review" onPress={() => router.push("/review")} />
      </Group>

      <Group>
        <Row
          icon="person.circle"
          title={account.status === "signedIn" ? account.email || "Signed in" : "Sign in"}
          detail={account.status === "signedIn" ? "Signed in" : "Optional"}
          onPress={() => router.push("/sign-in")}
        />
        <Row icon="paintpalette" title="Appearance" value={themes[p.prefs.theme].name} onPress={() => router.push("/appearance")} />
        <Row icon="list.bullet" title="Today layout" value={layoutLabel[p.prefs.archetype]} onPress={() => router.push("/arrange")} />
        <Row icon="play.circle" title="How it works" detail="Interactive tour" onPress={() => router.push("/tour")} />
        <Row icon="info.circle" title="Sources and privacy" onPress={() => router.push("/evidence")} />
      </Group>

      <View style={{ gap: 12 }}>
        <Group>
          <Row
            icon="person.2"
            title="Preview an example profile"
            value={profilesOpen ? "Hide" : state.activeId === "me" ? "Yours" : p.prefs.name}
            onPress={() => setProfilesOpen((v) => !v)}
          />
          <Row
            icon="arrow.counterclockwise"
            title="Reset"
            value={resetOpen ? "Hide" : undefined}
            onPress={() => setResetOpen((v) => !v)}
          />
        </Group>

        {profilesOpen ? (
          <View style={{ gap: 6 }}>
            <Group>
              {ids.map((id) => {
                const x = state.profiles[id];
                return (
                  <Row
                    key={id}
                    title={id === "me" ? `${x.prefs.name || "My profile"}` : `${x.prefs.name}, ${layoutLabel[x.prefs.archetype]}`}
                    detail={id === "me" ? "Yours" : `Example · ${themes[x.prefs.theme].name} theme`}
                    selected={state.activeId === id}
                    onPress={() => switchProfile(id)}
                  />
                );
              })}
            </Group>
            <T size={13} tone="muted" style={{ marginLeft: 16 }}>
              Examples show how the app changes with different choices. Their history is made up.
            </T>
          </View>
        ) : null}

        {resetOpen ? (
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
        ) : null}

        {confirm ? (
          <View className="rounded-card bg-card p-inset" style={{ gap: 12 }}>
            <T weight="600">{confirm === "erase" ? "Erase your profile, goals and history?" : "Clear everything you have completed?"}</T>
            <T size={15} tone="muted">This cannot be undone.</T>
            <View className="flex-row gap-item">
              <QuietButton label="Cancel" onPress={() => setConfirm(null)} />
              <QuietButton
                destructive
                label={confirm === "erase" ? "Erase" : "Clear"}
                onPress={async () => {
                  if (confirm === "erase") {
                    try {
                      await clearSavedScans();
                    } catch {
                      Alert.alert("Could not erase saved checklists", "Please try erasing your profile again.");
                      return;
                    }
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
