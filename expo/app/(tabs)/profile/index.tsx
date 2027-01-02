import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Toggle } from "@/components/native";
import { Group, PrimaryButton, QuietButton, Row } from "@/components/parts";
import { T } from "@/components/T";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { revokeAllAIConsent } from "@/lib/ai/client";
import { useAccount } from "@/lib/auth";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import { clearAllRuns } from "@/lib/runs-store";
import { sampleOrder } from "@/lib/samples";
import { domainOf, eraseMine, resetExamples, resetMyProgress, setPrefs, switchProfile, useAppState } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";
import { accents, fontChoices, themes } from "@/lib/themes";
import { firstName, layoutLabel, minutesText, personalGreeting } from "@/lib/words";

function CategoryHeader({ title, note }: { title: string; note?: string }) {
  return (
    <View style={{ gap: 2, paddingHorizontal: 4 }}>
      <T size={15} weight="600" tone="default" accessibilityRole="header">
        {title}
      </T>
      {note ? (
        <T size={13} tone="muted">
          {note}
        </T>
      ) : null}
    </View>
  );
}

export default function ProfileTab() {
  const d = useDay();
  const { p } = d;
  const { prefs } = p;
  const state = useAppState();
  const toast = useToast();
  const c = useThemeColors();
  const burnt = useBurnt();
  const surface = useCardSurface();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();

  const [confirm, setConfirm] = useState<"erase" | "progress" | null>(null);
  const [profilesOpen, setProfilesOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [nameModal, setNameModal] = useState(false);
  const [draftName, setDraftName] = useState("");

  const account = useAccount();
  const me = state.profiles.me;
  const ids = [...(me ? ["me"] : []), ...sampleOrder];
  const hour = new Date().getHours();
  const cleanName = firstName(prefs.name);
  const activeFont = prefs.fontChoice && prefs.fontChoice !== "theme" ? fontChoices[prefs.fontChoice].name : "Theme pairing";
  const activeAccent = prefs.accent === "theme" ? "Theme default" : accents[prefs.accent].name;
  const pad = { paddingHorizontal: 16, paddingVertical: 14 } as const;

  const openNameEditor = () => {
    setDraftName(prefs.name);
    setNameModal(true);
  };

  const saveName = () => {
    const trimmed = draftName.trim();
    setPrefs({ name: trimmed });
    setNameModal(false);
    toast.show({ message: trimmed ? `Nice to meet you, ${firstName(trimmed)}` : "Display name cleared" });
  };

  const handleRevokeAI = async () => {
    await revokeAllAIConsent();
    toast.show({ message: "AI tool permissions reset" });
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      className="bg-background"
      contentContainerStyle={[
        readable,
        {
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: clearance + insets.bottom + 40,
          gap: 28,
        },
      ]}
    >
      {/* Calm personal identity card */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={cleanName ? `Edit your name, currently ${prefs.name}` : "Add your name to personalize greetings"}
        onPress={openNameEditor}
        style={{
          backgroundColor: surface,
          borderRadius: 24,
          borderWidth: 0.5,
          borderColor: c.border,
          padding: 20,
          gap: 14,
        }}
        className="active:opacity-85"
      >
        <View className="flex-row items-center" style={{ gap: 14 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: c.secondary,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 0.5,
              borderColor: c.border,
            }}
          >
            <T size={22} display style={{ color: burnt }}>
              {(cleanName[0] || "Y").toUpperCase()}
            </T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T size={26} display style={{ color: burnt }}>
              {prefs.name.trim() ? prefs.name.trim() : "Add your name"}
            </T>
            <T size={13} tone="muted" tabular>
              {d.gameFeatures ? `Level ${d.level.level} · ` : ""}
              {layoutLabel[prefs.archetype]} rhythm
              {prefs.streaks && d.run > 0 ? ` · ${d.run}-day streak` : ""}
              {p.sample ? " · example" : ""}
            </T>
          </View>
          <SymbolView {...symbolProps("pencil")} size={18} tintColor={c.mutedForeground} />
        </View>
        <View className="h-hairline bg-border" />
        <View className="flex-row items-center justify-between">
          <T size={13} tone="muted">
            {cleanName ? `Greeting preview: “${personalGreeting(hour, prefs.name)}”` : "Tap to weave your name into greetings across the app"}
          </T>
        </View>
      </Pressable>

      {/* Personalization */}
      <View style={{ gap: 10 }}>
        <CategoryHeader title="Personalization" note="Shape the voice, calm atmosphere, and typography of your space." />
        <Group>
          <Row
            icon="person"
            title="Your name"
            detail="Shown in greetings, headers, and quiet prompts"
            value={prefs.name.trim() || "Add"}
            onPress={openNameEditor}
          />
          <Row
            icon="paintpalette"
            title="Themes & atmosphere"
            detail="Paper grounds, light/dark mode, and glass"
            value={themes[prefs.theme].name}
            onPress={() => router.push("/appearance")}
          />
          <Row
            icon="doc.text"
            title="Typography & reading"
            detail="Font pairing, text size, and line spacing"
            value={activeFont}
            onPress={() => router.push("/typography")}
          />
          <Row
            icon="paintbrush"
            title="Accent colors"
            detail="Palette swatches and headline tone"
            value={activeAccent}
            onPress={() => router.push("/colors")}
          />
        </Group>
      </View>

      {/* Plan & rhythm */}
      <View style={{ gap: 10 }}>
        <CategoryHeader title="Plan & rhythm" note="Tune how your days, goals, and weekly pacing feel." />
        <Group>
          <Row
            icon="slider.horizontal.3"
            title="Daily plan & pacing"
            value={`${minutesText(prefs.dailyMinutes)} a day`}
            onPress={() => router.push("/plan")}
          />
          <Row
            icon="flag"
            title="Goals & chapters"
            value={String(p.goals.filter((g) => g.status === "active").length)}
            onPress={() => router.push("/goals")}
          />
          <Row
            icon="list.bullet"
            title="Today layout"
            value={layoutLabel[prefs.archetype]}
            onPress={() => router.push("/arrange")}
          />
          <Row
            icon="square.grid.2x2"
            title="Focus area"
            value={prefs.primary ? domainOf(p, prefs.primary).short : "None yet"}
            onPress={() => router.push("/onboarding")}
          />
          <Row
            icon="book"
            title="Weekly review"
            detail="A quiet reflection on what worked"
            onPress={() => router.push("/review")}
          />
        </Group>
      </View>

      {/* Experience & comfort */}
      <View style={{ gap: 10 }}>
        <CategoryHeader title="Experience & comfort" note="Keep every screen serene, unhurried, and easy on the eyes." />
        <Group>
          <View style={pad}>
            <Toggle
              label="Active-day streak"
              detail="Show gentle consistency counts on your headers"
              value={prefs.streaks}
              onChange={(v) => setPrefs({ streaks: v })}
            />
          </View>
          <View style={pad}>
            <Toggle
              label="Low clutter"
              detail="Keep Today focused on just your list, focus, and week"
              value={prefs.lowClutter}
              onChange={(v) => setPrefs({ lowClutter: v })}
            />
          </View>
          <View style={pad}>
            <Toggle
              label="Game features"
              detail="Daily three, badges, levels, and soft celebrations"
              value={prefs.gameFeatures !== false}
              onChange={(v) => setPrefs({ gameFeatures: v })}
            />
          </View>
          <View style={pad}>
            <Toggle
              label="Reduce motion"
              detail="Replace springs and entrances with calm fades"
              value={prefs.reduceMotion}
              onChange={(v) => setPrefs({ reduceMotion: v })}
            />
          </View>
          <View style={pad}>
            <Toggle
              label="Reduce transparency"
              detail="Use solid paper surfaces instead of frosted glass"
              value={prefs.reduceTransparency}
              onChange={(v) => setPrefs({ reduceTransparency: v })}
            />
          </View>
          <View style={pad}>
            <Toggle
              label="Larger text"
              detail="Quickly boost reading scale across the app"
              value={prefs.largerText}
              onChange={(v) => setPrefs({ largerText: v, textScale: v ? 1.12 : 1 })}
            />
          </View>
        </Group>
      </View>

      {/* Account, AI & privacy */}
      <View style={{ gap: 10 }}>
        <CategoryHeader title="Account, AI & privacy" note="Manage sync, camera tool consent, and learning resources." />
        <Group>
          <Row
            icon="person.circle"
            title={account.status === "signedIn" ? account.email || "Signed in" : "Sign in"}
            detail={account.status === "signedIn" ? "Synced account" : "Optional cloud backup"}
            onPress={() => router.push("/sign-in")}
          />
          <Row
            icon="shield"
            title="Reset AI tool consent"
            detail="Ask before sending photos or notes to AI tools again"
            onPress={handleRevokeAI}
          />
          <Row
            icon="play.circle"
            title="Interactive tour"
            detail="A brief walkthrough of how everything fits"
            onPress={() => router.push("/tour")}
          />
          <Row
            icon="info.circle"
            title="Sources and privacy"
            detail="Evidence notes, camera handling, and data policy"
            onPress={() => router.push("/evidence")}
          />
        </Group>
      </View>

      {/* Workspace & data */}
      <View style={{ gap: 10 }}>
        <CategoryHeader title="Workspace & data" note="Try example layouts or start fresh at any time." />
        <Group>
          <Row
            icon="person.2"
            title="Preview an example profile"
            value={profilesOpen ? "Hide" : state.activeId === "me" ? "Yours" : prefs.name}
            onPress={() => setProfilesOpen((v) => !v)}
          />
          <Row
            icon="arrow.counterclockwise"
            title="Reset options"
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
            <T size={13} tone="muted" style={{ marginLeft: 12 }}>
              Examples show how the app adapts to different preferences. Their history is illustrative.
            </T>
          </View>
        ) : null}

        {resetOpen ? (
          <Group>
            <Row
              title="Reset example profiles"
              detail="Restores the sample profiles to their defaults"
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
          <View
            className="rounded-card bg-card p-inset"
            style={{ gap: 12, borderWidth: 0.5, borderColor: c.border }}
          >
            <T weight="600">{confirm === "erase" ? "Erase your profile, goals, and history?" : "Clear everything you have completed?"}</T>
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

      {/* Edit display name modal */}
      <Modal visible={nameModal} transparent animationType="fade" onRequestClose={() => setNameModal(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.38)",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: c.card,
              borderRadius: 24,
              borderWidth: 0.5,
              borderColor: c.border,
              padding: 24,
              gap: 16,
            }}
          >
            <View style={{ gap: 4 }}>
              <T size={24} display style={{ color: burnt }}>What should we call you?</T>
              <T size={14} tone="muted">
                We’ll weave your first name warmly into greetings and quiet headers.
              </T>
            </View>

            <Input
              autoFocus
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Your name"
              accessibilityLabel="Your display name"
              returnKeyType="done"
              onSubmitEditing={saveName}
              className="bg-background"
            />

            <View
              style={{
                backgroundColor: c.secondary,
                borderRadius: 14,
                paddingHorizontal: 14,
                paddingVertical: 12,
                gap: 2,
              }}
            >
              <T size={12} tone="muted">Greeting preview</T>
              <T size={20} display style={{ color: burnt }}>
                {personalGreeting(hour, draftName)}
              </T>
            </View>

            <View style={{ gap: 10 }}>
              <PrimaryButton label="Save name" onPress={saveName} />
              <View className="flex-row" style={{ gap: 10 }}>
                <QuietButton label="Cancel" onPress={() => setNameModal(false)} />
                {prefs.name.trim() ? (
                  <QuietButton
                    label="Clear"
                    onPress={() => {
                      setPrefs({ name: "" });
                      setNameModal(false);
                      toast.show({ message: "Display name cleared" });
                    }}
                  />
                ) : null}
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}
