import { Pressable, View } from "react-native";

import { Glass } from "@/components/Glass";
import { SegmentedControl, Toggle } from "@/components/native";
import { DomainArt, Group } from "@/components/parts";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { Week } from "@/components/Week";
import { useDay } from "@/lib/hooks";
import { domainOf, setPrefs } from "@/lib/store";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { accentOrder, accents, themeOrder, themes } from "@/lib/themes";

export default function Appearance() {
  const d = useDay();
  const { p } = d;
  const { prefs } = p;
  const c = useThemeColors();
  const scheme = useAppColorScheme();
  const pad = { padding: 16 } as const;
  const sample = domainOf(p, prefs.primary || "growth");

  return (
    <Screen>
      <View>
        <DomainArt domain={sample} style={{ height: 150 }} />
        <Glass style={{ position: "absolute", left: 12, right: 12, bottom: 12, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12 }}>
          <T size={15} weight="600">Controls float on glass</T>
          <T size={13} tone="muted">{prefs.reduceTransparency ? "Solid, because Reduce transparency is on" : prefs.glass === "clear" ? "Clear: more of the picture shows through" : "Regular: more opaque, easier to read"}</T>
        </Glass>
      </View>
      <View className="mt-inset">
        <Week stats={d.stats} today={d.today} target={prefs.sessionsPerWeek} density={prefs.density} height={64} />
      </View>

      <Block title="Theme">
        <Group>
          {themeOrder.map((id) => {
            const t = themes[id][scheme];
            const on = prefs.theme === id;
            return (
              <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${themes[id].name}. ${themes[id].line}`} onPress={() => setPrefs({ theme: id, accent: "theme" })} className="min-h-[64px] flex-row items-center gap-item px-inset py-item active:bg-secondary">
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: t.background, borderWidth: on ? 2 : 0.5, borderColor: on ? c.primary : c.border, alignItems: "center", justifyContent: "center" }}>
                  <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: t.primary }} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight={on ? "600" : "400"}>{themes[id].name}</T>
                  <T size={13} tone="muted">{themes[id].line}</T>
                </View>
              </Pressable>
            );
          })}
        </Group>
      </Block>

      <Block title="Appearance">
        <SegmentedControl
          options={[{ label: "System", value: "system" }, { label: "Light", value: "light" }, { label: "Dark", value: "dark" }, { label: "Contrast", value: "contrast" }]}
          value={prefs.appearance}
          onChange={(v) => setPrefs({ appearance: v })}
        />
        <T size={13} tone="muted">System follows your phone. Contrast follows it too, with stronger text and lines.</T>
      </Block>

      <Block title="Accent">
        <View className="flex-row flex-wrap" style={{ gap: 8 }}>
          {accentOrder.map((id) => {
            const on = prefs.accent === id;
            const color = id === "theme" ? themes[prefs.theme][scheme].primary : accents[id][scheme][0];
            const name = id === "theme" ? "Theme" : accents[id].name;
            return (
              <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${name} accent`} onPress={() => setPrefs({ accent: id })} className="min-h-[64px] min-w-[52px] items-center justify-center active:opacity-60" style={{ gap: 4 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: on ? c.foreground : "transparent", alignItems: "center", justifyContent: "center" }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: color, borderWidth: 0.5, borderColor: c.border }} />
                </View>
                <T size={13} tone={on ? "default" : "muted"} weight={on ? "600" : "400"}>{name}</T>
              </Pressable>
            );
          })}
        </View>
      </Block>

      <Block title="Glass">
        <SegmentedControl options={[{ label: "Regular", value: "regular" }, { label: "Clear", value: "clear" }]} value={prefs.glass} onChange={(v) => setPrefs({ glass: v })} />
      </Block>

      <Block title="Detail">
        <SegmentedControl options={[{ label: "Minimal", value: "minimal" }, { label: "Expressive", value: "expressive" }, { label: "Data-rich", value: "data" }]} value={prefs.density} onChange={(v) => setPrefs({ density: v })} />
      </Block>

      <Block title="Comfort">
        <Group>
          <View style={pad}><Toggle label="Reduce motion" value={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} /></View>
          <View style={pad}><Toggle label="Larger text" value={prefs.largerText} onChange={(v) => setPrefs({ largerText: v })} /></View>
          <View style={pad}><Toggle label="Reduce transparency" detail="Glass becomes a solid surface" value={prefs.reduceTransparency} onChange={(v) => setPrefs({ reduceTransparency: v })} /></View>
          <View style={pad}><Toggle label="Low clutter" detail="Today shows only your list, focus and week" value={prefs.lowClutter} onChange={(v) => setPrefs({ lowClutter: v })} /></View>
          <View style={pad}><Toggle label="Game features" detail="Progress map, daily three, bonus step, badges and brief celebrations. All progress is kept if turned off." value={prefs.gameFeatures !== false} onChange={(v) => setPrefs({ gameFeatures: v })} /></View>
        </Group>
      </Block>
    </Screen>
  );
}
