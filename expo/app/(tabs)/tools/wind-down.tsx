import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useDay } from "@/lib/hooks";
import { readable } from "@/lib/layout";
import {
  computeSleepMinutes,
  DEFAULT_WIND_DOWN_CHECKLIST,
  formatSleepDuration,
  getLastSevenSleepEntries,
  parseTimeHHmm,
} from "@/lib/sleep";
import {
  addSleepEntry,
  deleteSleepEntry,
  newId,
  resetWindDownChecklist,
  setToolTimer,
  setWindDownChecklist,
  setWindDownReminder,
  toggleWindDownItem,
} from "@/lib/store";
import { computeRemainingMs, formatMmSs } from "@/lib/study";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";

export default function WindDown() {
  const { p, today } = useDay();
  const c = useThemeColors();
  const burnt = useBurnt();
  const cardSurface = useCardSurface();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const header = useHeaderHeight();
  const top = Platform.OS === "ios" ? 8 : header + 8;

  const checklist = p.windDownChecklist ?? DEFAULT_WIND_DOWN_CHECKLIST;
  const recentSleep = getLastSevenSleepEntries(p.sleepEntries ?? []);

  const [newItemText, setNewItemText] = useState("");
  const [bedtime, setBedtime] = useState("23:00");
  const [wakeTime, setWakeTime] = useState("07:00");
  const [sleepError, setSleepError] = useState("");
  const [reminderInput, setReminderInput] = useState(p.windDownReminderTime ?? "22:30");
  const [reminderMessage, setReminderMessage] = useState("");

  const timer = p.toolTimer?.kind === "wind-down" ? p.toolTimer : null;
  const [timerMinutes, setTimerMinutes] = useState(15);
  const [now, setNow] = useState(Date.now());
  const remainingMs = timer ? computeRemainingMs(timer, now) : timerMinutes * 60000;

  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (computeRemainingMs(timer, t) <= 0) {
        setToolTimer(null);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [timer]);

  const toggleTimer = () => {
    const t = Date.now();
    if (!timer) {
      const durationMs = timerMinutes * 60000;
      setToolTimer({
        id: `wd-${newId()}`,
        kind: "wind-down",
        label: "Wind-down timer",
        phase: "single",
        durationMs,
        remainingMs: durationMs,
        startedAt: t,
        running: true,
      });
      setNow(t);
      return;
    }
    if (timer.running) {
      setToolTimer({ ...timer, remainingMs: computeRemainingMs(timer, t), startedAt: null, running: false });
    } else {
      setToolTimer({ ...timer, startedAt: t, running: true });
      setNow(t);
    }
  };

  const addChecklistItem = () => {
    const label = newItemText.trim();
    if (!label) return;
    setWindDownChecklist([...checklist, { id: `wd-${newId()}`, label, done: false }]);
    setNewItemText("");
  };

  const removeChecklistItem = (id: string) => {
    setWindDownChecklist(checklist.filter((x) => x.id !== id));
  };

  const saveSleep = () => {
    const mins = computeSleepMinutes(bedtime, wakeTime);
    if (mins == null) {
      setSleepError("Use 24-hour HH:mm format, for example 23:15 and 07:05.");
      return;
    }
    setSleepError("");
    addSleepEntry({
      bedtime: bedtime.trim(),
      wakeTime: wakeTime.trim(),
      date: today,
      minutes: mins,
    });
  };

  const confirmDeleteSleep = (id: string) => {
    Alert.alert("Delete sleep entry?", "This removes the entry and its linked sleep log.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => deleteSleepEntry(id) },
    ]);
  };

  const saveReminder = async () => {
    const parsed = parseTimeHHmm(reminderInput);
    if (parsed == null) {
      setReminderMessage("Use 24-hour HH:mm format, such as 22:30.");
      return;
    }
    if (Platform.OS === "web") {
      setWindDownReminder(reminderInput.trim(), undefined);
      setReminderMessage("Reminder time saved locally. Notifications fire in the phone app.");
      return;
    }
    try {
      const perm = await Notifications.requestPermissionsAsync();
      if (perm.status !== "granted") {
        setReminderMessage("Notification permission was not granted.");
        return;
      }
      if (p.windDownReminderId) {
        await Notifications.cancelScheduledNotificationAsync(p.windDownReminderId).catch(() => {});
      }
      const hour = Math.floor(parsed / 60);
      const minute = parsed % 60;
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: "Wind-down time",
          body: "Open LifeMaxxing for your calm evening checklist.",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour,
          minute,
        },
      });
      setWindDownReminder(reminderInput.trim(), id);
      setReminderMessage(`Daily reminder set for ${reminderInput.trim()}.`);
    } catch {
      setReminderMessage("Could not schedule a local reminder on this device.");
    }
  };

  const clearReminder = async () => {
    if (Platform.OS !== "web" && p.windDownReminderId) {
      await Notifications.cancelScheduledNotificationAsync(p.windDownReminderId).catch(() => {});
    }
    setWindDownReminder(undefined, undefined);
    setReminderMessage("Reminder cleared.");
  };

  const cardStyle = {
    backgroundColor: cardSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    padding: 18,
    gap: 12,
  };

  const inputStyle = {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: c.secondary,
    color: c.foreground,
    fontSize: 16,
  };

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Wind-down", headerTransparent: true }} />
      <Wash />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 20,
            paddingTop: top,
            paddingBottom: clearance + insets.bottom + 32,
            gap: 16,
          },
        ]}
      >
        {/* Wind-down timer */}
        <View style={cardStyle}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
            WIND-DOWN TIMER
          </T>
          <T size={34} display tabular accessibilityRole="header" style={{ color: burnt }}>
            {formatMmSs(remainingMs)}
          </T>
          {!timer ? (
            <View className="flex-row" style={{ gap: 8 }}>
              {[10, 15, 30].map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setTimerMinutes(m)}
                  style={{
                    flex: 1,
                    minHeight: 40,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: timerMinutes === m ? c.primary : c.secondary,
                  }}
                >
                  <T size={14} weight="600" tone={timerMinutes === m ? "onPrimary" : "default"}>
                    {m} min
                  </T>
                </Pressable>
              ))}
            </View>
          ) : null}
          <PrimaryButton
            label={timer?.running ? "Pause" : timer ? "Resume" : "Start wind-down"}
            icon={timer?.running ? "pause" : "play.fill"}
            onPress={toggleTimer}
          />
          {timer ? <QuietButton label="Stop timer" icon="stop" onPress={() => setToolTimer(null)} /> : null}
        </View>

        {/* Editable checklist */}
        <View style={cardStyle}>
          <View className="flex-row items-center justify-between">
            <T size={22} display style={{ color: burnt }}>
              Evening checklist
            </T>
            <Pressable onPress={resetWindDownChecklist} className="min-h-[36px] justify-center">
              <T size={14} weight="600" style={{ color: burnt }}>
                Reset checks
              </T>
            </Pressable>
          </View>
          {checklist.map((item) => (
            <View key={item.id} className="flex-row items-center" style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.done }}
                onPress={() => toggleWindDownItem(item.id)}
                className="flex-1 flex-row items-center"
                style={{ gap: 10, minHeight: 44 }}
              >
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    borderWidth: item.done ? 0 : 1.5,
                    borderColor: c.mutedForeground,
                    backgroundColor: item.done ? c.primary : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {item.done ? <SymbolView {...symbolProps("checkmark")} size={14} tintColor={c.primaryForeground} /> : null}
                </View>
                <T size={15} tone={item.done ? "muted" : "default"} style={item.done ? { textDecorationLine: "line-through", flex: 1 } : { flex: 1 }}>
                  {item.label}
                </T>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.label}`}
                onPress={() => removeChecklistItem(item.id)}
                className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
              >
                <SymbolView {...symbolProps("xmark")} size={16} tintColor={c.mutedForeground} />
              </Pressable>
            </View>
          ))}
          <View className="flex-row" style={{ gap: 8 }}>
            <TextInput
              accessibilityLabel="New checklist step"
              value={newItemText}
              onChangeText={setNewItemText}
              placeholder="Add your own step"
              placeholderTextColor={c.mutedForeground}
              style={[inputStyle, { flex: 1 }]}
            />
            <Pressable
              accessibilityRole="button"
              onPress={addChecklistItem}
              className="min-h-[48px] justify-center rounded-control bg-secondary px-4 active:opacity-75"
            >
              <T weight="600">Add</T>
            </Pressable>
          </View>
        </View>

        {/* Manual sleep log */}
        <View style={cardStyle}>
          <T size={22} display style={{ color: burnt }}>
            Log sleep manually
          </T>
          <T size={14} tone="muted">
            Overnight sleep is calculated automatically. No sleep scores or automatic detection.
          </T>
          <View className="flex-row" style={{ gap: 10 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <T size={13} tone="muted">
                Bedtime (24h)
              </T>
              <TextInput value={bedtime} onChangeText={setBedtime} placeholder="23:00" placeholderTextColor={c.mutedForeground} style={inputStyle} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T size={13} tone="muted">
                Wake time (24h)
              </T>
              <TextInput value={wakeTime} onChangeText={setWakeTime} placeholder="07:00" placeholderTextColor={c.mutedForeground} style={inputStyle} />
            </View>
          </View>
          {sleepError ? (
            <T size={14} tone="destructive">
              {sleepError}
            </T>
          ) : null}
          <QuietButton label="Save sleep entry" icon="moon.zzz" onPress={saveSleep} />

          {recentSleep.length > 0 ? (
            <View style={{ gap: 8, marginTop: 4 }}>
              <T size={12} weight="700" style={{ letterSpacing: 1.3, color: burnt }}>
                LAST {recentSleep.length} {recentSleep.length === 1 ? "ENTRY" : "ENTRIES"}
              </T>
              {recentSleep.map((entry) => (
                <View
                  key={entry.id}
                  style={{
                    borderTopWidth: 1,
                    borderColor: c.border,
                    paddingTop: 8,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="600" tabular>
                      {formatSleepDuration(entry.minutes)}
                    </T>
                    <T size={13} tone="muted">
                      {entry.date} · {entry.bedtime} → {entry.wakeTime}
                    </T>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Delete sleep entry"
                    onPress={() => confirmDeleteSleep(entry.id)}
                    className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
                  >
                    <SymbolView {...symbolProps("trash")} size={16} tintColor={c.destructive} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Optional local reminder */}
        <View style={cardStyle}>
          <T size={20} display style={{ color: burnt }}>
            Optional reminder
          </T>
          <View className="flex-row" style={{ gap: 8 }}>
            <TextInput
              accessibilityLabel="Wind-down reminder time HH:mm"
              value={reminderInput}
              onChangeText={setReminderInput}
              placeholder="22:30"
              placeholderTextColor={c.mutedForeground}
              style={[inputStyle, { flex: 1 }]}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => void saveReminder()}
              className="min-h-[48px] justify-center rounded-control bg-secondary px-4 active:opacity-75"
            >
              <T weight="600">Save</T>
            </Pressable>
          </View>
          {p.windDownReminderTime ? (
            <Pressable onPress={() => void clearReminder()} className="min-h-[36px] justify-center">
              <T size={14} tone="muted">
                Current reminder: {p.windDownReminderTime} · Tap to clear
              </T>
            </Pressable>
          ) : null}
          {reminderMessage ? (
            <T size={13} tone="muted">
              {reminderMessage}
            </T>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
