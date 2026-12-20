import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Chip, Group, QuietButton } from "@/components/parts";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { defaultModules } from "@/lib/samples";
import { setPrefs, useProfile } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { archetypeOrder, archetypes } from "@/lib/themes";
import type { ModuleId } from "@/lib/types";

export default function Arrange() {
  const p = useProfile();
  const c = useThemeColors();
  const { modules, archetype } = p.prefs;
  const names: Record<ModuleId, string> = {
    quests: "Today's list",
    focus: "Main focus",
    week: "This week",
    special: archetypes[archetype].special,
    domains: "Your areas",
    level: "Level",
  };
  const move = (i: number, by: number) => {
    const next = [...modules];
    const [m] = next.splice(i, 1);
    next.splice(i + by, 0, m);
    setPrefs({ modules: next });
  };
  const patch = (i: number, change: Partial<(typeof modules)[number]>) => setPrefs({ modules: modules.map((m, j) => (j === i ? { ...m, ...change } : m)) });
  const arrow = (i: number, by: number, label: string, icon: "chevron.up" | "chevron.down", off: boolean) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off }} disabled={off} onPress={() => move(i, by)} className="h-[44px] w-[44px] items-center justify-center active:opacity-50" style={{ opacity: off ? 0.25 : 1 }}>
      <SymbolView {...symbolProps(icon)} size={18} tintColor={c.foreground} />
    </Pressable>
  );

  return (
    <Screen>
      <T tone="muted">A starting layout only decides what leads. Nothing is locked: reorder, hide and resize as you like.</T>
      <Block title="Starting layout">
        <View className="flex-row flex-wrap gap-stack">
          {archetypeOrder.map((id) => (
            <Chip key={id} label={archetypes[id].name.replace("The ", "")} selected={archetype === id} onPress={() => setPrefs({ archetype: id, modules: defaultModules(id) })} />
          ))}
        </View>
        <T size={15} tone="muted">{archetypes[archetype].line}</T>
      </Block>
      <Block title="On Today">
        <Group>
          {modules.map((m, i) => (
            <View key={m.id} className="min-h-[60px] flex-row items-center px-inset py-stack" style={{ gap: 4 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T tone={m.shown ? "default" : "muted"}>{names[m.id]}</T>
                <T size={13} tone="muted">{m.shown ? (m.large ? "Large" : "Compact") : "Hidden"}</T>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`${names[m.id]}: make ${m.large ? "compact" : "large"}`} onPress={() => patch(i, { large: !m.large })} className="h-[44px] w-[44px] items-center justify-center active:opacity-50">
                <SymbolView {...symbolProps(m.large ? "arrow.down.right.and.arrow.up.left" : "arrow.up.left.and.arrow.down.right", { android: m.large ? "close_fullscreen" : "open_in_full" })} size={18} tintColor={c.foreground} />
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${m.shown ? "Hide" : "Show"} ${names[m.id]}`} onPress={() => patch(i, { shown: !m.shown })} className="h-[44px] w-[44px] items-center justify-center active:opacity-50">
                <SymbolView {...symbolProps(m.shown ? "eye" : "eye.slash")} size={20} tintColor={m.shown ? c.primary : c.mutedForeground} />
              </Pressable>
              {arrow(i, -1, `Move ${names[m.id]} up`, "chevron.up", i === 0)}
              {arrow(i, 1, `Move ${names[m.id]} down`, "chevron.down", i === modules.length - 1)}
            </View>
          ))}
        </Group>
        <View className="flex-row"><QuietButton label="Back to this layout's order" onPress={() => setPrefs({ modules: defaultModules(archetype) })} /></View>
      </Block>
    </Screen>
  );
}
