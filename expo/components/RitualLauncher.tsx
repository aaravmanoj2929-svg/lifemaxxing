import { router } from "expo-router";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, TextInput, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { domainOf, startRitual, useProfile } from "@/lib/store";
import { radius } from "@/lib/radius";
import { useThemeColors } from "@/lib/theme";
import type { Activity } from "@/lib/types";
import { minutesText } from "@/lib/words";

type ReturnTo = "today" | "progress";

function launchFreeBlock(minutes: number, returnTo: ReturnTo) {
  startRitual({ title: "A quiet focus block", domain: "focus", areaName: "Focus", minutes });
  router.push({ pathname: "/ritual", params: { from: returnTo } });
}

export function RitualLauncher({ activity, returnTo = "today" }: { activity?: Activity; returnTo?: ReturnTo }) {
  const p = useProfile();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const [customOpen, setCustomOpen] = useState(false);
  const [customMinutes, setCustomMinutes] = useState("30");
  const depth = c.shadow as ViewStyle;
  const active = p.ritualSession;
  const taskMinutes = Math.max(1, Math.min(180, activity?.interaction?.workMinutes ?? activity?.minutes ?? p.prefs.sessionMinutes));

  const beginTask = () => {
    if (!activity) return;
    const area = domainOf(p, activity.domain);
    startRitual({ activityId: activity.id, title: activity.title, domain: activity.domain, areaName: area.short, prompt: activity.interaction?.prompt, minutes: taskMinutes });
    router.push({ pathname: "/ritual", params: { from: returnTo } });
  };
  const beginCustom = () => {
    const value = Number.parseInt(customMinutes, 10);
    if (!Number.isFinite(value) || value < 1 || value > 180) return;
    setCustomOpen(false);
    launchFreeBlock(value, returnTo);
  };

  return (
    <>
      <View className="mt-inset" style={[depth, { gap: 12, padding: 16, borderRadius: radius.card, backgroundColor: c.card }]}>
        <View style={{ gap: 4 }}>
          <T size={13} weight="700" tone="primary" caps>THE QUIET DESK</T>
          <T size={22} display>{active ? "Your space is saved." : "Make room for one thing."}</T>
          <T size={15} tone="muted">
            {active
              ? active.phase === "done"
                ? "Your Session Slip is ready when you are."
                : `${active.title} · ${active.phase === "settle" ? "Settling in" : active.phase === "break" ? "Short break" : active.paused ? "Paused" : "In focus"}`
              : activity
                ? `A calm start for ${activity.title}.`
                : "A gentle focus block, at your pace."}
          </T>
        </View>

        {active ? (
          <PrimaryButton label={active.phase === "done" ? "Open Session Slip" : "Resume ritual"} onPress={() => router.push({ pathname: "/ritual", params: { from: returnTo } })} />
        ) : activity ? (
          <PrimaryButton label={`Begin ritual · ${minutesText(taskMinutes)}`} onPress={beginTask} />
        ) : null}

        {!active ? (
          <View style={{ gap: 8 }}>
            {activity ? <T size={13} tone="muted">Or start a free block</T> : null}
            <View className="flex-row flex-wrap" style={{ gap: 8 }}>
              {[15, 25, 50].map((minutes) => (
                <QuietButton key={minutes} label={`${minutes} min`} onPress={() => launchFreeBlock(minutes, returnTo)} style={{ minWidth: 76 }} />
              ))}
              <QuietButton label="Custom" onPress={() => setCustomOpen(true)} style={{ minWidth: 82 }} />
            </View>
          </View>
        ) : null}
      </View>

      <Modal visible={customOpen} transparent animationType="fade" onRequestClose={() => setCustomOpen(false)}>
        <View style={[StyleSheet.absoluteFill, { justifyContent: "center", padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, backgroundColor: "rgba(0,0,0,0.42)" }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close custom focus block" onPress={() => setCustomOpen(false)} style={StyleSheet.absoluteFill} />
          <View style={[depth, { gap: 14, padding: 20, borderRadius: radius.hero, backgroundColor: c.card }]}>
            <T size={24} display>Choose your time.</T>
            <T size={15} tone="muted">Pick any length from 1 to 180 minutes.</T>
            <TextInput
              accessibilityLabel="Custom focus minutes"
              value={customMinutes}
              onChangeText={(value) => setCustomMinutes(value.replace(/\D/g, "").slice(0, 3))}
              keyboardType="number-pad"
              maxLength={3}
              selectTextOnFocus
              placeholder="30"
              placeholderTextColor={c.mutedForeground}
              style={{ minHeight: 52, borderRadius: radius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.background, color: c.foreground, paddingHorizontal: 16, fontSize: 18 }}
            />
            <View className="flex-row" style={{ gap: 8 }}>
              <QuietButton label="Cancel" onPress={() => setCustomOpen(false)} />
              <PrimaryButton label="Begin block" onPress={beginCustom} disabled={!Number(customMinutes) || Number(customMinutes) > 180} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
