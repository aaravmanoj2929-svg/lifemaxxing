import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Group, QuietButton, Row, SectionTitle } from "@/components/parts";
import { PressScale } from "@/components/PressScale";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/auth";
import { impact } from "@/lib/haptics";
import { useDay } from "@/lib/hooks";
import { radius } from "@/lib/radius";
import { useReduceMotion } from "@/lib/motion";
import { sampleOrder } from "@/lib/samples";
import { domainOf, eraseMine, resetExamples, resetMyProgress, switchProfile, useAppState } from "@/lib/store";
import { archetypes, themes } from "@/lib/themes";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { symbolProps } from "@/lib/symbols";
import { minutesText } from "@/lib/words";

type QuickLinkItem = {
  title: string;
  detail: string;
  icon: Parameters<typeof symbolProps>[0];
  route: "/progress" | "/plan" | "/goals" | "/review";
};

function LevelBar({ progress }: { progress: number }) {
  const c = useThemeColors();
  const reduceMotion = useReduceMotion();
  const amount = Math.min(1, Math.max(0, progress));
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = reduceMotion ? amount : withSpring(amount, { dampingRatio: 1, duration: 480 });
  }, [amount, reduceMotion, width]);

  const fill = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Progress to the next level"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(amount * 100) }}
      style={{ height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: c.secondary }}
    >
      <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: c.primary }, fill]} />
    </View>
  );
}

function QuickLink({ item, index, reduceMotion }: { item: QuickLinkItem; index: number; reduceMotion: boolean }) {
  const c = useThemeColors();
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(70 + index * 45).duration(420)} style={{ width: "48%", flexGrow: 1 }}>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${item.title}. ${item.detail}`}
        onPress={() => router.push(item.route)}
        className="active:opacity-80"
        style={[c.shadow, { minHeight: 112, padding: 14, gap: 12, borderRadius: radius.card, borderWidth: 0.5, borderColor: c.border, backgroundColor: c.card }]}
      >
        <View style={{ width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.secondary }}>
          <SymbolView {...symbolProps(item.icon)} size={20} tintColor={c.primary} />
        </View>
        <View style={{ gap: 2 }}>
          <T size={16} weight="600">{item.title}</T>
          <T size={13} tone="muted">{item.detail}</T>
        </View>
      </PressScale>
    </Animated.View>
  );
}

function ProfilePreview({ id, profile, selected, onSelect }: { id: string; profile: ReturnType<typeof useAppState>["profiles"][string]; selected: boolean; onSelect: () => void }) {
  const c = useThemeColors();
  const scheme = useAppColorScheme();
  const theme = themes[profile.prefs.theme];
  const colors: [string, string, string] = profile.prefs.appearance === "contrast"
    ? [theme[scheme].background, theme[scheme].background, theme[scheme].background]
    : theme.wash[scheme];
  const name = id === "me" ? profile.prefs.name || "Your profile" : profile.prefs.name;
  const archetype = archetypes[profile.prefs.archetype].name.replace("The ", "");

  return (
    <PressScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${name}, ${archetype} profile. ${selected ? "Selected" : "Preview profile"}`}
      onPress={onSelect}
      className="active:opacity-80"
      style={{ width: 188, minHeight: 154, padding: 14, gap: 10, borderRadius: radius.card, borderWidth: selected ? 1.5 : 0.5, borderColor: selected ? c.primary : c.border, backgroundColor: c.card }}
    >
      <LinearGradient
        colors={colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ height: 54, borderRadius: 14, padding: 10, overflow: "hidden", justifyContent: "flex-end" }}
      >
        <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: theme[scheme].primary, backgroundColor: `${theme[scheme].primary}22` }} />
      </LinearGradient>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ flex: 1, gap: 1 }}>
          <T size={15} weight="600" numberOfLines={1}>{name}</T>
          <T size={13} tone="muted" numberOfLines={1}>{archetype} · {theme.name}</T>
        </View>
        {selected ? <SymbolView {...symbolProps("checkmark.circle")} size={20} tintColor={c.primary} /> : null}
      </View>
    </PressScale>
  );
}

export default function ProfileTab() {
  const d = useDay();
  const { p } = d;
  const state = useAppState();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const c = useThemeColors();
  const reduceMotion = useReduceMotion();
  const account = useAccount();
  const [confirm, setConfirm] = useState<"erase" | "progress" | null>(null);
  const me = state.profiles.me;
  const ids = [...(me ? ["me"] : []), ...sampleOrder];
  const totalMinutes = p.completions.reduce((sum, completion) => sum + completion.minutes, 0);
  const weeklySessions = d.stats.reduce((sum, day) => sum + day.count, 0);
  const archetype = archetypes[p.prefs.archetype];
  const initials = p.prefs.name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "Y";
  const links: QuickLinkItem[] = [
    { title: "Progress", detail: `${weeklySessions} sessions this week`, icon: "chart.line.uptrend.xyaxis", route: "/progress" },
    { title: "My plan", detail: `${minutesText(p.prefs.dailyMinutes)} each day`, icon: "slider.horizontal.3", route: "/plan" },
    { title: "Goals", detail: `${p.goals.filter((goal) => goal.status === "active").length} active`, icon: "flag", route: "/goals" },
    { title: "Weekly review", detail: p.reviews.length ? "A moment to reset" : "Make space to reflect", icon: "calendar", route: "/review" },
  ];

  return (
    <View className="flex-1 bg-background">
      <Wash />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: "transparent" }}
        contentContainerStyle={{ maxWidth: 760, width: "100%", alignSelf: "center", paddingHorizontal: 20, paddingTop: 22, paddingBottom: clearance + insets.bottom + 44 }}
      >
        <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(480)} style={{ gap: 5, marginBottom: 20 }}>
          <T size={13} weight="700" tone="primary" caps>Your space</T>
          <T size={34} display>A life, in progress.</T>
          <T size={15} tone="muted">Your choices, progress and quiet settings, all in one place.</T>
        </Animated.View>

        <Animated.View
          entering={reduceMotion ? undefined : FadeInDown.delay(55).duration(500)}
          style={[c.shadow, { borderRadius: radius.hero, borderWidth: 0.5, borderColor: c.border, overflow: "hidden", backgroundColor: c.card }]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={p.prefs.appearance === "contrast" ? [c.card, c.card, c.card] : [`${c.primary}17`, c.card, `${c.primary}08`]}
            locations={[0, 0.56, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={{ position: "absolute", top: -40, right: -28, width: 144, height: 144, borderRadius: 72, borderWidth: 1, borderColor: `${c.primary}22`, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 92, height: 92, borderRadius: 46, borderWidth: 1, borderColor: `${c.primary}20` }} />
          </View>
          <View style={{ padding: 20, gap: 18 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ width: 60, height: 60, borderRadius: 30, padding: 3, borderWidth: 1, borderColor: `${c.primary}70` }}>
                <View style={{ flex: 1, borderRadius: 27, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" }}>
                  <T size={22} display tone="onPrimary">{initials}</T>
                </View>
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                  <T size={25} display numberOfLines={1} style={{ flexShrink: 1 }}>{p.prefs.name || "You"}</T>
                  <View style={{ borderRadius: 99, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: c.secondary }}>
                    <T size={11} weight="700" tone="primary" caps>{p.sample ? "Example" : "Your profile"}</T>
                  </View>
                </View>
                <T size={15} serif tone="muted">{archetype.name} · {themes[p.prefs.theme].name}</T>
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <View style={{ width: 64, height: 64, alignItems: "center", justifyContent: "center" }}>
                <View style={{ position: "absolute", width: 60, height: 60, borderRadius: 30, borderWidth: 4, borderColor: `${c.primary}25` }} />
                <T size={19} display>{d.level.level}</T>
              </View>
              <View style={{ flex: 1, gap: 7 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <T size={16} weight="600">Level {d.level.level}</T>
                  <T size={13} tone="muted" tabular>{d.level.into} / {d.level.span} XP</T>
                </View>
                <LevelBar progress={d.level.into / Math.max(1, d.level.span)} />
                <T size={13} tone="muted">{Math.max(0, d.level.span - d.level.into)} XP until level {d.level.level + 1}</T>
              </View>
            </View>

            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />
            <View style={{ flexDirection: "row" }}>
              {[
                { label: "Activities", value: String(p.completions.length) },
                { label: "Time invested", value: minutesText(totalMinutes) },
                { label: "Current run", value: `${d.run} days` },
              ].map((stat, index) => (
                <View key={stat.label} style={{ flex: 1, gap: 2, paddingLeft: index ? 12 : 0, borderLeftWidth: index ? StyleSheet.hairlineWidth : 0, borderColor: c.border }}>
                  <T size={16} weight="600" tabular numberOfLines={1}>{stat.value}</T>
                  <T size={12} tone="muted" numberOfLines={1}>{stat.label}</T>
                </View>
              ))}
            </View>
          </View>
        </Animated.View>

        <View className="mt-group">
          <SectionTitle>At a glance</SectionTitle>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
            {links.map((item, index) => <QuickLink key={item.title} item={item} index={index} reduceMotion={reduceMotion} />)}
          </View>
        </View>

        <View className="mt-group">
          <SectionTitle>Your setup</SectionTitle>
          <Group>
            <Row icon="square.grid.2x2" title="Areas and focus" value={p.prefs.primary ? domainOf(p, p.prefs.primary).short : "Choose yours"} onPress={() => router.push("/onboarding")} detail={p.sample ? "Shape a profile around your life" : undefined} />
            <Row icon="paintpalette" title="Appearance" value={themes[p.prefs.theme].name} onPress={() => router.push("/appearance")} detail={themes[p.prefs.theme].line} />
            <Row icon="list.bullet" title="Today layout" value={archetype.name.replace("The ", "")} onPress={() => router.push("/arrange")} />
          </Group>
        </View>

        <View className="mt-group">
          <SectionTitle>Profile previews</SectionTitle>
          <T size={15} tone="muted" style={{ marginTop: -5, marginBottom: 12 }}>Try another perspective. Each one has its own rhythm and history.</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
            {ids.map((id) => {
              const profile = state.profiles[id];
              if (!profile) return null;
              return (
                <ProfilePreview
                  key={id}
                  id={id}
                  profile={profile}
                  selected={state.activeId === id}
                  onSelect={() => {
                    if (state.activeId === id) return;
                    impact();
                    switchProfile(id);
                  }}
                />
              );
            })}
          </ScrollView>
          <T size={13} tone="muted" style={{ marginTop: 8 }}>Example profiles use made-up history. Your profile stays yours.</T>
          <View style={{ marginTop: 12, alignSelf: "flex-start" }}>
            <QuietButton label="Reset example profiles" icon="arrow.clockwise" onPress={() => { resetExamples(); toast.show({ message: "Example profiles reset" }); }} />
          </View>
        </View>

        <View className="mt-group">
          <SectionTitle>Account and help</SectionTitle>
          <Group>
            <Row
              icon="person.circle"
              title={account.status === "signedIn" ? account.email || "Account" : "Sign in"}
              detail={account.status === "signedIn" ? "Your account is connected" : "Optional. Keep your own profile in sync."}
              onPress={() => router.push("/sign-in")}
            />
            <Row icon="info.circle" title="How LifeMaxxing works" detail="The ideas behind your plan" onPress={() => router.push("/evidence")} />
          </Group>
        </View>

        <View className="mt-group">
          <SectionTitle>Data and reset</SectionTitle>
          <Group>
            {!p.sample ? <Row icon="arrow.counterclockwise" title="Clear my progress" detail="Keep your setup and start your history fresh" destructive onPress={() => setConfirm("progress")} /> : null}
            {me ? <Row icon="trash" title="Erase my profile" detail="Remove your profile, goals and history" destructive onPress={() => setConfirm("erase")} /> : null}
          </Group>
          {!me && p.sample ? <T size={13} tone="muted" style={{ marginTop: 8, marginLeft: 16 }}>Reset or erase controls appear here when you have a personal profile.</T> : null}
          {confirm ? (
            <View className="mt-item rounded-card bg-card p-inset" style={{ gap: 12, borderWidth: 0.5, borderColor: c.border }}>
              <T size={20} display>{confirm === "erase" ? "Erase your profile?" : "Clear your progress?"}</T>
              <T size={15} tone="muted">{confirm === "erase" ? "Your goals, preferences and history will be removed from this device." : "Your setup stays. Completed activities, plans and reviews will be cleared."}</T>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <QuietButton label="Cancel" onPress={() => setConfirm(null)} />
                <QuietButton
                  destructive
                  label={confirm === "erase" ? "Erase profile" : "Clear progress"}
                  onPress={() => {
                    if (confirm === "erase") {
                      eraseMine();
                      router.replace("/onboarding");
                    } else {
                      resetMyProgress();
                      toast.show({ message: "Progress cleared" });
                    }
                    setConfirm(null);
                  }}
                />
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
