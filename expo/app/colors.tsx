import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Group, Row } from "@/components/parts";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { useDay } from "@/lib/hooks";
import { setPrefs } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useAppColorScheme, useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";
import { accentOrder, accents, burnt as burntPalette, themes } from "@/lib/themes";
import type { HeadlineTone } from "@/lib/types";
import { personalLine } from "@/lib/words";

const toneOptions: { id: HeadlineTone; label: string; note: string }[] = [
  { id: "burnt", label: "Warm terracotta", note: "Signature house warmth for greetings and display headers." },
  { id: "accent", label: "Match accent", note: "Harmonizes every display headline with your chosen swatch." },
  { id: "ink", label: "Quiet ink", note: "Understated primary ink for serene monochrome calm." },
];

export default function ColorsScreen() {
  const { p } = useDay();
  const { prefs } = p;
  const c = useThemeColors();
  const burnt = useBurnt();
  const scheme = useAppColorScheme();
  const surface = useCardSurface();
  const activeTone: HeadlineTone = prefs.headlineTone ?? "burnt";

  const toneColor = (tone: HeadlineTone) =>
    tone === "accent" ? c.primary : tone === "ink" ? c.foreground : burntPalette[scheme];

  return (
    <Screen>
      <View
        style={{
          backgroundColor: surface,
          borderRadius: 24,
          borderWidth: 0.5,
          borderColor: c.border,
          padding: 24,
          gap: 16,
        }}
      >
        <View style={{ gap: 6 }}>
          <T size={13} tone="muted">Color preview</T>
          <T size={28} display style={{ color: burnt }}>
            {personalLine(prefs.name, "Welcome back")}
          </T>
          <T size={15} tone="muted">
            Accents stay quiet on surfaces and light up only the moments that ask for action.
          </T>
        </View>

        <View style={{ gap: 8 }}>
          <View className="flex-row items-center justify-between">
            <T size={13} tone="muted">Weekly rhythm</T>
            <T size={13} tabular style={{ color: c.primary }}>4 of 5 sessions</T>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.secondary, overflow: "hidden" }}>
            <View style={{ width: "80%", height: "100%", borderRadius: 3, backgroundColor: c.primary }} />
          </View>
        </View>

        <View className="flex-row items-center" style={{ gap: 12 }}>
          <View
            style={{
              backgroundColor: c.primary,
              borderRadius: 14,
              paddingHorizontal: 18,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T size={15} weight="600" tone="onPrimary">Start calmly</T>
          </View>
          <View
            style={{
              backgroundColor: c.secondary,
              borderRadius: 14,
              paddingHorizontal: 16,
              minHeight: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T size={15} tone="default">Not today</T>
          </View>
        </View>
      </View>

      <Block title="Accent swatch">
        <Group>
          {accentOrder.map((id) => {
            const on = prefs.accent === id;
            const swatch = id === "theme" ? themes[prefs.theme][scheme].primary : accents[id][scheme][0];
            const name = id === "theme" ? `Theme default` : accents[id].name;
            const mood = id === "theme" ? `Uses ${themes[prefs.theme].name}’s signature accent.` : accents[id].mood;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${name}. ${mood}`}
                onPress={() => setPrefs({ accent: id })}
                className="flex-row items-center px-inset active:bg-secondary"
                style={{ minHeight: 64, paddingVertical: 12, gap: 14 }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    borderWidth: on ? 2 : 0.5,
                    borderColor: on ? c.foreground : c.border,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: swatch,
                      borderWidth: 0.5,
                      borderColor: c.border,
                    }}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight={on ? "600" : "400"}>{name}</T>
                  <T size={13} tone="muted">{mood}</T>
                </View>
                {on ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
              </Pressable>
            );
          })}
        </Group>
      </Block>

      <Block title="Headline tone">
        <Group>
          {toneOptions.map((item) => {
            const on = activeTone === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${item.label}. ${item.note}`}
                onPress={() => setPrefs({ headlineTone: item.id })}
                className="flex-row items-center px-inset active:bg-secondary"
                style={{ minHeight: 64, paddingVertical: 12, gap: 14 }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: c.secondary,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 0.5,
                    borderColor: on ? c.primary : c.border,
                  }}
                >
                  <T size={20} display style={{ color: toneColor(item.id) }}>Aa</T>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T weight={on ? "600" : "400"}>{item.label}</T>
                  <T size={13} tone="muted">{item.note}</T>
                </View>
                {on ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
              </Pressable>
            );
          })}
        </Group>
      </Block>

      <Block title="Explore palettes">
        <Group>
          <Row
            icon="paintpalette"
            title="Themes & atmosphere"
            detail="Switch paper grounds, light or dark mode, and glass style"
            value={themes[prefs.theme].name}
            onPress={() => router.push("/appearance")}
          />
        </Group>
      </Block>
    </Screen>
  );
}
