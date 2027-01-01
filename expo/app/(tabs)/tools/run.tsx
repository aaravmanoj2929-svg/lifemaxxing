import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { RouteSvg } from "@/components/tools/RouteSvg";
import { Wash } from "@/components/Wash";
import { startScreenOffTracking, stopScreenOffTracking } from "@/lib/run-background-task";
import {
  computeActiveMs,
  formatDistanceLabel,
  formatElapsed,
  formatPace,
  paceSecondsPerKm,
  type Run,
} from "@/lib/run-math";
import {
  deleteSavedRun,
  discardActiveRun,
  pauseCurrentRun,
  recordRunPoint,
  resumeCurrentRun,
  saveActiveRunCheckpoint,
  saveCompletedRun,
  setScreenOffOptIn,
  startNewRun,
  useRunsState,
} from "@/lib/runs-store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";

type Mode = "ready" | "active" | "summary" | "history";
type GpsStatus = "idle" | "checking" | "good" | "weak" | "denied" | "services_off";

export default function RunTracker() {
  const c = useThemeColors();
  const burnt = useBurnt();
  const cardSurface = useCardSurface();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const header = useHeaderHeight();
  const top = Platform.OS === "ios" ? 8 : header + 8;

  const { runs, activeRun, screenOffOptIn } = useRunsState();
  const [mode, setMode] = useState<Mode>(activeRun ? "active" : "ready");
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>("idle");
  const [lastAccuracy, setLastAccuracy] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [showRationale, setShowRationale] = useState(false);
  const [showBgNote, setShowBgNote] = useState<string | null>(null);
  const [summaryDraft, setSummaryDraft] = useState<Run | null>(null);
  const [summaryNote, setSummaryNote] = useState("");
  const [selectedHistory, setSelectedHistory] = useState<Run | null>(null);

  const watchSubRef = useRef<{ remove: () => void } | null>(null);
  const fgActive = useRef(true);

  // Sync mode cleanly if an unfinished run was recovered after app restart.
  useEffect(() => {
    if (activeRun && mode === "ready") {
      setMode("active");
    }
  }, [activeRun, mode]);

  const stopForegroundWatch = useCallback(() => {
    watchSubRef.current?.remove();
    watchSubRef.current = null;
  }, []);

  const startForegroundWatch = useCallback(async () => {
    if (Platform.OS === "web") return false;
    stopForegroundWatch();
    try {
      const Location = require("expo-location") as typeof import("expo-location");
      const services = await Location.hasServicesEnabledAsync();
      if (!services) {
        setGpsStatus("services_off");
        return false;
      }
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        setGpsStatus("denied");
        return false;
      }
      setGpsStatus("checking");
      const sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          distanceInterval: 3,
          timeInterval: 2000,
        },
        (loc) => {
          const acc = loc.coords.accuracy ?? 999;
          setLastAccuracy(Math.round(acc));
          setGpsStatus(acc <= 25 ? "good" : "weak");
          recordRunPoint({
            lat: loc.coords.latitude,
            lon: loc.coords.longitude,
            accuracy: acc,
            at: loc.timestamp || Date.now(),
          });
        },
      );
      watchSubRef.current = sub;
      return true;
    } catch {
      setGpsStatus("weak");
      return false;
    }
  }, [stopForegroundWatch]);

  // Keep elapsed timer ticking every second and autosave checkpoint every 10 seconds while running.
  useEffect(() => {
    if (!activeRun || activeRun.status !== "running") return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const autosave = setInterval(() => saveActiveRunCheckpoint(Date.now()), 10000);
    return () => {
      clearInterval(tick);
      clearInterval(autosave);
    };
  }, [activeRun?.status, activeRun?.run.id]);

  // Re-attach or pause foreground watcher when returning to foreground.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      fgActive.current = next === "active";
      if (next !== "active") {
        saveActiveRunCheckpoint(Date.now());
      } else if (activeRun?.status === "running") {
        setNow(Date.now());
        void startForegroundWatch();
      }
    });
    return () => sub.remove();
  }, [activeRun?.status, startForegroundWatch]);

  // Ensure foreground watcher runs when a run is actively running.
  useEffect(() => {
    if (activeRun?.status === "running") {
      void startForegroundWatch();
    } else {
      stopForegroundWatch();
    }
    return () => stopForegroundWatch();
  }, [activeRun?.status, startForegroundWatch, stopForegroundWatch]);

  const beginAfterPermission = async () => {
    setShowRationale(false);
    try {
      const Location = require("expo-location") as typeof import("expo-location");
      const services = await Location.hasServicesEnabledAsync();
      if (!services) {
        setGpsStatus("services_off");
        return;
      }
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        setGpsStatus("denied");
        return;
      }
      let bgStarted = false;
      if (screenOffOptIn) {
        const bgPerm = await Location.requestBackgroundPermissionsAsync();
        if (bgPerm.status === "granted") {
          const started = await startScreenOffTracking();
          bgStarted = started.ok;
          if (!started.ok && started.reason) setShowBgNote(started.reason);
        } else {
          setScreenOffOptIn(false);
          setShowBgNote("Screen-off tracking was not granted. Keep the app open while tracking.");
        }
      }
      startNewRun(bgStarted, Date.now());
      setSummaryDraft(null);
      setSummaryNote("");
      setMode("active");
      void startForegroundWatch();
    } catch {
      Alert.alert(
        "Location unavailable",
        "Install expo-location and expo-task-manager in a development build to record GPS runs.",
      );
    }
  };

  const handlePressStart = async () => {
    setShowBgNote(null);
    try {
      const Location = require("expo-location") as typeof import("expo-location");
      const services = await Location.hasServicesEnabledAsync();
      if (!services) {
        setGpsStatus("services_off");
        return;
      }
      const current = await Location.getForegroundPermissionsAsync();
      if (current.status === "granted") {
        await beginAfterPermission();
      } else {
        setShowRationale(true);
      }
    } catch {
      setShowRationale(true);
    }
  };

  const toggleScreenOffOptIn = async () => {
    if (screenOffOptIn) {
      setScreenOffOptIn(false);
      await stopScreenOffTracking();
      setShowBgNote(null);
      return;
    }
    try {
      const Location = require("expo-location") as typeof import("expo-location");
      const fg = await Location.requestForegroundPermissionsAsync();
      if (fg.status !== "granted") {
        setGpsStatus("denied");
        return;
      }
      const bg = await Location.requestBackgroundPermissionsAsync();
      if (bg.status !== "granted") {
        setShowBgNote("Always location is needed for screen-off tracking. You can still track with the app open.");
        return;
      }
      setScreenOffOptIn(true);
      setShowBgNote("Screen-off tracking enabled for development builds (Android shows a visible notification).");
    } catch {
      setShowBgNote("Screen-off tracking requires a development build with expo-location and expo-task-manager.");
    }
  };

  const handleFinish = async () => {
    if (!activeRun) return;
    stopForegroundWatch();
    await stopScreenOffTracking();
    const frozenMs = computeActiveMs(activeRun, Date.now());
    setSummaryDraft({ ...activeRun.run, activeMs: frozenMs });
    setSummaryNote(activeRun.run.note ?? "");
    setMode("summary");
  };

  const handleDiscardActive = () => {
    Alert.alert("Discard this run?", "Its route, time and distance will be permanently deleted.", [
      { text: "Keep run", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          stopForegroundWatch();
          void stopScreenOffTracking();
          discardActiveRun();
          setSummaryDraft(null);
          setMode("ready");
        },
      },
    ]);
  };

  const handleSaveSummary = () => {
    if (!summaryDraft) return;
    saveCompletedRun(summaryDraft, summaryNote, Date.now());
    setSummaryDraft(null);
    setSummaryNote("");
    setMode("history");
  };

  const handleDeleteHistoryRun = (run: Run) => {
    Alert.alert("Delete saved run?", "This also removes its linked completion from your progress.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deleteSavedRun(run.id);
          if (selectedHistory?.id === run.id) setSelectedHistory(null);
        },
      },
    ]);
  };

  const openSettings = () => {
    Linking.openSettings().catch(() => {});
  };

  const cardStyle = {
    backgroundColor: cardSurface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: c.border,
    padding: 18,
    gap: 12,
  };

  const signalLabel =
    gpsStatus === "good"
      ? `GPS ready (${lastAccuracy ?? "≤25"} m)`
      : gpsStatus === "weak"
        ? `Waiting for clearer signal${lastAccuracy ? ` (${lastAccuracy} m)` : ""}`
        : gpsStatus === "checking"
          ? "Finding GPS signal…"
          : gpsStatus === "denied"
            ? "Location permission denied"
            : gpsStatus === "services_off"
              ? "Location services are turned off"
              : "GPS starts when you tap Start";

  const latestRun = runs[0];
  const activeElapsed = activeRun ? computeActiveMs(activeRun, now) : 0;
  const activePace = activeRun ? paceSecondsPerKm(activeElapsed, activeRun.run.metres) : null;

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen options={{ title: "Run tracker", headerTransparent: true }} />
      <Wash />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          {
            paddingHorizontal: 20,
            paddingTop: top,
            paddingBottom: clearance + insets.bottom + 32,
            gap: 16,
          },
        ]}
      >
        {/* Screen switcher pills for Ready / History when not actively tracking */}
        {!activeRun && mode !== "summary" ? (
          <View className="flex-row" style={{ gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: mode === "ready" }}
              onPress={() => {
                setSelectedHistory(null);
                setMode("ready");
              }}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: mode === "ready" ? c.primary : cardSurface,
                borderWidth: 1,
                borderColor: mode === "ready" ? c.primary : c.border,
              }}
            >
              <T size={15} weight="600" tone={mode === "ready" ? "onPrimary" : "default"}>
                Ready
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: mode === "history" }}
              onPress={() => setMode("history")}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: mode === "history" ? c.primary : cardSurface,
                borderWidth: 1,
                borderColor: mode === "history" ? c.primary : c.border,
              }}
            >
              <T size={15} weight="600" tone={mode === "history" ? "onPrimary" : "default"}>
                History ({runs.length})
              </T>
            </Pressable>
          </View>
        ) : null}

        {/* READY */}
        {mode === "ready" && !activeRun ? (
          <>
            <View style={cardStyle}>
              <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
                OUTDOOR TRACKER
              </T>
              <T size={28} display accessibilityRole="header" style={{ color: burnt }}>
                Ready when you are.
              </T>
              <View className="flex-row items-center" style={{ gap: 8 }}>
                <SymbolView
                  {...symbolProps(gpsStatus === "denied" || gpsStatus === "services_off" ? "exclamationmark.triangle" : "location")}
                  size={18}
                  tintColor={gpsStatus === "denied" || gpsStatus === "services_off" ? c.destructive : c.primary}
                />
                <T size={15} tone="muted" style={{ flex: 1 }}>
                  {signalLabel}
                </T>
              </View>
              {gpsStatus === "denied" || gpsStatus === "services_off" ? (
                <View style={{ gap: 8 }}>
                  <T size={14} tone="destructive">
                    {gpsStatus === "denied"
                      ? "Enable location permission in Settings to record distance and routes on this device."
                      : "Turn on Location Services in Settings before starting a run."}
                  </T>
                  <QuietButton label="Open Settings" icon="gear" onPress={openSettings} />
                </View>
              ) : null}
              {latestRun ? (
                <View style={{ padding: 12, borderRadius: 14, backgroundColor: c.secondary, gap: 2 }}>
                  <T size={12} weight="600" tone="muted">
                    LAST RUN
                  </T>
                  <T size={17} weight="600" tabular>
                    {formatDistanceLabel(latestRun.metres)} · {formatElapsed(latestRun.activeMs)}
                  </T>
                </View>
              ) : (
                <T size={14} tone="muted">
                  No saved runs yet. Routes stay strictly on this phone and are never uploaded.
                </T>
              )}
              <PrimaryButton label="Start" icon="play.fill" onPress={() => void handlePressStart()} />
            </View>

            <View style={cardStyle}>
              <View className="flex-row items-center justify-between" style={{ gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={17} weight="600">
                    Track with screen off
                  </T>
                  <T size={13} tone="muted">
                    {screenOffOptIn
                      ? "On (requests Always location; Android shows a visible notification)."
                      : "Off. Keep the app open while tracking — gaps add no distance."}
                  </T>
                </View>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: screenOffOptIn }}
                  accessibilityLabel="Track with screen off"
                  onPress={() => void toggleScreenOffOptIn()}
                  style={{
                    minWidth: 60,
                    minHeight: 40,
                    borderRadius: 20,
                    paddingHorizontal: 14,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: screenOffOptIn ? c.primary : c.secondary,
                  }}
                >
                  <T size={14} weight="600" tone={screenOffOptIn ? "onPrimary" : "default"}>
                    {screenOffOptIn ? "On" : "Off"}
                  </T>
                </Pressable>
              </View>
              {showBgNote ? (
                <T size={13} tone="muted">
                  {showBgNote}
                </T>
              ) : null}
            </View>
          </>
        ) : null}

        {/* RUNNING / PAUSED */}
        {mode === "active" && activeRun ? (
          <View style={cardStyle}>
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
              {activeRun.status === "running" ? "RUNNING" : "PAUSED"}
            </T>
            <T size={34} display tabular accessibilityRole="header" style={{ color: burnt }}>
              {formatElapsed(activeElapsed)}
            </T>
            <View className="flex-row" style={{ gap: 12 }}>
              <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.secondary }}>
                <T size={12} tone="muted">
                  Distance
                </T>
                <T size={22} weight="700" tabular>
                  {formatDistanceLabel(activeRun.run.metres)}
                </T>
              </View>
              <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.secondary }}>
                <T size={12} tone="muted">
                  Pace
                </T>
                <T size={22} weight="700" tabular>
                  {formatPace(activePace)}
                </T>
              </View>
            </View>
            <RouteSvg segments={activeRun.run.segments} height={190} />
            <T size={13} tone="muted">
              {activeRun.backgroundEnabled
                ? "Screen-off tracking active on this device."
                : "Keep the app open while tracking. Pauses and gaps add no distance."}
            </T>
            {activeRun.status === "running" ? (
              <View className="flex-row" style={{ gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <PrimaryButton
                    label="Pause"
                    icon="pause"
                    onPress={() => {
                      pauseCurrentRun(Date.now());
                      stopForegroundWatch();
                    }}
                  />
                </View>
                <QuietButton label="Finish" icon="stop" onPress={() => void handleFinish()} />
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                <PrimaryButton
                  label="Resume"
                  icon="play.fill"
                  onPress={() => {
                    resumeCurrentRun(Date.now());
                    setNow(Date.now());
                  }}
                />
                <View className="flex-row" style={{ gap: 8 }}>
                  <QuietButton label="Finish" icon="checkmark" onPress={() => void handleFinish()} />
                  <QuietButton label="Discard" icon="trash" destructive onPress={handleDiscardActive} />
                </View>
              </View>
            )}
          </View>
        ) : null}

        {/* SUMMARY */}
        {mode === "summary" && summaryDraft ? (
          <View style={cardStyle}>
            <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
              SUMMARY
            </T>
            <T size={26} display accessibilityRole="header" style={{ color: burnt }}>
              Save this run?
            </T>
            <RouteSvg segments={summaryDraft.segments} height={200} />
            <View className="flex-row" style={{ gap: 12 }}>
              <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.secondary }}>
                <T size={12} tone="muted">
                  Time
                </T>
                <T size={20} weight="700" tabular>
                  {formatElapsed(summaryDraft.activeMs)}
                </T>
              </View>
              <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.secondary }}>
                <T size={12} tone="muted">
                  Distance
                </T>
                <T size={20} weight="700" tabular>
                  {formatDistanceLabel(summaryDraft.metres)}
                </T>
              </View>
              <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.secondary }}>
                <T size={12} tone="muted">
                  Pace
                </T>
                <T size={16} weight="700" tabular>
                  {formatPace(paceSecondsPerKm(summaryDraft.activeMs, summaryDraft.metres))}
                </T>
              </View>
            </View>
            <TextInput
              accessibilityLabel="Optional run note"
              value={summaryNote}
              onChangeText={setSummaryNote}
              placeholder="Optional note (e.g. felt steady in the park)"
              placeholderTextColor={c.mutedForeground}
              multiline
              style={{
                minHeight: 72,
                borderRadius: 14,
                padding: 12,
                backgroundColor: c.secondary,
                color: c.foreground,
                fontSize: 16,
                textAlignVertical: "top",
              }}
            />
            <PrimaryButton label="Save run" icon="checkmark" onPress={handleSaveSummary} />
            <QuietButton label="Discard" icon="trash" destructive onPress={handleDiscardActive} />
          </View>
        ) : null}

        {/* HISTORY */}
        {mode === "history" && !activeRun ? (
          selectedHistory ? (
            <View style={cardStyle}>
              <Pressable accessibilityRole="button" onPress={() => setSelectedHistory(null)} className="min-h-[40px] justify-center">
                <T size={15} weight="600" style={{ color: burnt }}>
                  ← Back to history
                </T>
              </Pressable>
              <T size={24} display style={{ color: burnt }}>
                {new Date(selectedHistory.startedAt).toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </T>
              <RouteSvg segments={selectedHistory.segments} height={200} />
              <View className="flex-row" style={{ gap: 12 }}>
                <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.secondary }}>
                  <T size={12} tone="muted">
                    Distance
                  </T>
                  <T size={20} weight="700" tabular>
                    {formatDistanceLabel(selectedHistory.metres)}
                  </T>
                </View>
                <View style={{ flex: 1, padding: 12, borderRadius: 14, backgroundColor: c.secondary }}>
                  <T size={12} tone="muted">
                    Time
                  </T>
                  <T size={20} weight="700" tabular>
                    {formatElapsed(selectedHistory.activeMs)}
                  </T>
                </View>
              </View>
              {selectedHistory.note ? <T size={15} serif>{selectedHistory.note}</T> : null}
              <QuietButton label="Delete run" icon="trash" destructive onPress={() => handleDeleteHistoryRun(selectedHistory)} />
            </View>
          ) : (
            <View style={cardStyle}>
              <T size={24} display style={{ color: burnt }}>
                Run history
              </T>
              {runs.length === 0 ? (
                <T size={15} tone="muted">
                  No runs saved yet. Start your first walk or run from Ready.
                </T>
              ) : (
                runs.map((run) => (
                  <View
                    key={run.id}
                    style={{
                      borderTopWidth: 1,
                      borderColor: c.border,
                      paddingTop: 12,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setSelectedHistory(run)}
                      style={{ flex: 1, gap: 2 }}
                    >
                      <T size={16} weight="600">
                        {formatDistanceLabel(run.metres)} · {formatElapsed(run.activeMs)}
                      </T>
                      <T size={13} tone="muted">
                        {new Date(run.startedAt).toLocaleDateString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                        })}
                        {run.note ? ` · ${run.note}` : ""}
                      </T>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Delete run"
                      onPress={() => handleDeleteHistoryRun(run)}
                      className="h-[44px] w-[44px] items-center justify-center active:opacity-60"
                    >
                      <SymbolView {...symbolProps("trash")} size={18} tintColor={c.destructive} />
                    </Pressable>
                  </View>
                ))
              )}
            </View>
          )
        ) : null}
      </ScrollView>

      {/* First-start location rationale modal */}
      <Modal visible={showRationale} transparent animationType="fade" onRequestClose={() => setShowRationale(false)}>
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: "rgba(0,0,0,0.5)", padding: 20 }}>
          <View style={[cardStyle, { backgroundColor: c.card }]}>
            <T size={22} display style={{ color: burnt }}>
              Allow location while using?
            </T>
            <T size={15} tone="muted">
              LifeMaxxing uses GPS only while you track a run or walk to measure distance, pace and your route. Routes stay strictly on this device and are never uploaded.
            </T>
            <PrimaryButton label="Continue" onPress={() => void beginAfterPermission()} />
            <QuietButton label="Not now" onPress={() => setShowRationale(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}
