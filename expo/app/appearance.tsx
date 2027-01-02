import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Glass } from "@/components/Glass";
import { SegmentedControl } from "@/components/native";
import { DomainArt, Group, Row } from "@/components/parts";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { Week } from "@/components/Week";
import { useDay } from "@/lib/hooks";
import { domainOf, setPrefs } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useAppColorScheme, useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";
import { accents, fontChoices, themeOrder, themes } from "@/lib/themes";
import { dailyMessage, personalGreeting } from "@/lib/words";

export default function Appearance() {
  const d = useDay();
  const { p } = d;
  const { prefs } = p;
  const c = useThemeColors();
  const burnt = useBurnt();
  const surface = useCardSurface();
  const scheme = useAppColorScheme();
  const sample = domainOf(p, prefs.primary || "growth");
  const hour = new Date().getHours();
  const activeFont = prefs.fontChoice && prefs.fontChoice !== "theme" ? fontChoices[prefs.fontChoice].name : "Theme pairing";
  const activeAccent = prefs.accent === "theme" ? "Theme default" : accents[prefs.accent].name;

  return (
    <Screen>
      <View
        style={{
          backgroundColor: surface,
          borderRadius: 24,
          borderWidth: 0.5,
          borderColor: c.border,
          padding: 24,
          gap: 10,
        }}
      >
        <T size={13} tone="muted">{themes[prefs.theme].name} atmosphere</T>
        <T size={28} display style={{ color: burnt }}>
          {personalGreeting(hour, prefs.name)}
        </T>
        <T size={15} serif tone="muted">
          {dailyMessage(d.today)}
        </T>
        <View className="mt-2">
          <Week stats={d.stats} today={d.today} target={prefs.sessionsPerWeek} density={prefs.density} height={58} />
        </View>
      </View>

      <Block title="Customize further">
        <Group>
          <Row
            icon="doc.text"
            title="Typography & reading"
            detail="Typeface pairing, text size, line spacing, and density"
            value={activeFont}
            onPress={() => router.push("/typography")}
          />
          <Row
            icon="paintbrush"
            title="Accent colors"
            detail="Choose a calm swatch and headline tone"
            value={activeAccent}
            onPress={() => router.push("/colors")}
          />
        </Group>
      </Block>

      <Block title="Themes">
        <Group>
          {themeOrder.map((id) => {
            const t = themes[id][scheme];
            const on = prefs.theme === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${themes[id].name}. ${themes[id].line}`}
                onPress={() => setPrefs({ theme: id, accent: "theme" })}
                className="flex-row items-center px-inset active:bg-secondary"
                style={{ minHeight: 72, paddingVertical: 14, gap: 14 }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    backgroundColor: t.background,
                    borderWidth: on ? 2 : 0.5,
                    borderColor: on ? c.primary : c.border,
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: 18,
                      backgroundColor: t.card,
                    }}
                  />
                  <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: t.primary, marginBottom: 4 }} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <T weight={on ? "600" : "400"}>{themes[id].name}</T>
                  <T size={13} tone="muted">{themes[id].line}</T>
                </View>
                {on ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
              </Pressable>
            );
          })}
        </Group>
      </Block>

      <Block title="Appearance mode">
        <SegmentedControl
          options={[
            { label: "System", value: "system" },
            { label: "Light", value: "light" },
            { label: "Dark", value: "dark" },
            { label: "Contrast", value: "contrast" },
          ]}
          value={prefs.appearance}
          onChange={(v) => setPrefs({ appearance: v })}
        />
        <T size={13} tone="muted">
          System follows your device setting. Contrast strengthens text and hairlines for effortless legibility.
        </T>
      </Block>

      <Block title="Glass & surface">
        <View style={{ gap: 12 }}>
          <View>
            <DomainArt domain={sample} style={{ height: 132 }} />
            <Glass style={{ position: "absolute", left: 12, right: 12, bottom: 12, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 11 }}>
              <T size={14} weight="600">Controls float gently</T>
              <T size={12} tone="muted">
                {prefs.reduceTransparency
                  ? "Solid surface while Reduce transparency is on"
                  : prefs.glass === "clear"
                    ? "Clear glass lets more atmosphere through"
                    : "Regular frosted glass keeps labels calm and crisp"}
              </T>
            </Glass>
          </View>
          <SegmentedControl
            options={[
              { label: "Regular", value: "regular" },
              { label: "Clear", value: "clear" },
            ]}
            value={prefs.glass}
            onChange={(v) => setPrefs({ glass: v })}
          />
        </View>
      </Block>
    </Screen>
  );
}
