import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { SegmentedControl } from "@/components/native";
import { Group, QuietButton } from "@/components/parts";
import { Block, Screen } from "@/components/Screen";
import { T } from "@/components/T";
import { useToast } from "@/components/ui/Toast";
import { useDay } from "@/lib/hooks";
import { setPrefs } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useCardSurface, useThemeColors } from "@/lib/theme";
import { fontChoiceOrder, fontChoices, resolveFonts, themes } from "@/lib/themes";
import type { Density, FontChoice, LineSpacing } from "@/lib/types";
import { personalGreeting } from "@/lib/words";

const sizeSteps: { label: string; value: number; note: string }[] = [
  { label: "Compact", value: 0.94, note: "Slightly tighter scale to fit more on screen calmly." },
  { label: "Standard", value: 1, note: "Balanced editorial proportions tuned for everyday reading." },
  { label: "Large", value: 1.12, note: "Generous type size that eases eye strain." },
  { label: "Extra large", value: 1.24, note: "Unmistakable scale for relaxed, effortless scanning." },
];

export default function TypographyScreen() {
  const { p } = useDay();
  const { prefs } = p;
  const c = useThemeColors();
  const burnt = useBurnt();
  const surface = useCardSurface();
  const toast = useToast();

  const currentFont: FontChoice = prefs.fontChoice ?? "theme";
  const currentScale = typeof prefs.textScale === "number" && prefs.textScale > 0 ? prefs.textScale : prefs.largerText ? 1.12 : 1;
  const currentSpacing: LineSpacing = prefs.lineSpacing ?? "cozy";
  const hour = new Date().getHours();

  const activeSize = sizeSteps.reduce((best, step) => (Math.abs(step.value - currentScale) < Math.abs(best.value - currentScale) ? step : best), sizeSteps[1]);
  const isCustomized = currentFont !== "theme" || Math.abs(currentScale - 1) > 0.01 || currentSpacing !== "cozy" || prefs.largerText;

  return (
    <Screen>
      <View
        style={{
          backgroundColor: surface,
          borderRadius: 24,
          borderWidth: 0.5,
          borderColor: c.border,
          padding: 24,
          gap: 12,
        }}
      >
        <T size={13} tone="muted">Live preview</T>
        <T size={30} display style={{ color: burnt }}>
          {personalGreeting(hour, prefs.name)}
        </T>
        <T size={16} serif style={{ color: c.foreground }}>
          One calm step today keeps momentum gentle and steady. Leave space for what matters most.
        </T>
        <View className="mt-1 h-hairline bg-border" />
        <View className="flex-row items-center justify-between pt-1">
          <T size={14} tone="muted" tabular>
            7:30 · 25 min · 4 of 5
          </T>
          <T size={13} tone="muted">
            {currentFont === "theme" ? themes[prefs.theme].name : fontChoices[currentFont].name}
          </T>
        </View>
      </View>

      <Block title="Typeface pairing">
        <Group>
          {fontChoiceOrder.map((id) => {
            const def = fontChoices[id];
            const previewFaces = resolveFonts(prefs.theme, id);
            const titleFamily = previewFaces.title || undefined;
            const bodyFamily = previewFaces.text || undefined;
            const on = currentFont === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${def.name}. ${def.note}`}
                onPress={() => setPrefs({ fontChoice: id })}
                className="flex-row items-center px-inset active:bg-secondary"
                style={{ minHeight: 74, paddingVertical: 14, gap: 14 }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    backgroundColor: on ? c.primary : c.secondary,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 0.5,
                    borderColor: on ? c.primary : c.border,
                  }}
                >
                  <T
                    size={22}
                    style={{
                      fontFamily: titleFamily,
                      fontWeight: titleFamily ? "normal" : "600",
                      color: on ? c.primaryForeground : c.foreground,
                    }}
                  >
                    Aa
                  </T>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <T
                    size={18}
                    style={{
                      fontFamily: titleFamily,
                      fontWeight: titleFamily ? "normal" : "600",
                    }}
                  >
                    {def.name}
                  </T>
                  <T
                    size={13}
                    tone="muted"
                    style={{
                      fontFamily: bodyFamily,
                    }}
                  >
                    {id === "theme" ? `${def.sample} (${themes[prefs.theme].name})` : def.note}
                  </T>
                </View>
                {on ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
              </Pressable>
            );
          })}
        </Group>
      </Block>

      <Block title="Text size">
        <SegmentedControl
          options={sizeSteps.map((s) => ({ label: s.label === "Extra large" ? "XL" : s.label, value: String(s.value) }))}
          value={String(activeSize.value)}
          onChange={(v) => {
            const scale = Number(v);
            setPrefs({ textScale: scale, largerText: scale >= 1.1 });
          }}
        />
        <T size={13} tone="muted">{activeSize.note}</T>
      </Block>

      <Block title="Reading rhythm">
        <SegmentedControl
          options={[
            { label: "Standard", value: "cozy" },
            { label: "Airy", value: "airy" },
          ]}
          value={currentSpacing}
          onChange={(v) => setPrefs({ lineSpacing: v as LineSpacing })}
        />
        <T size={13} tone="muted">
          {currentSpacing === "airy"
            ? "Extra line breathing room across reflections, notes, and lessons."
            : "Classic editorial spacing tuned for comfortable scrolling."}
        </T>
      </Block>

      <Block title="Detail density">
        <SegmentedControl
          options={[
            { label: "Minimal", value: "minimal" },
            { label: "Expressive", value: "expressive" },
            { label: "Data-rich", value: "data" },
          ]}
          value={prefs.density}
          onChange={(v) => setPrefs({ density: v as Density })}
        />
        <T size={13} tone="muted">
          {prefs.density === "minimal"
            ? "Quiet surfaces with only essential labels and gentle metrics."
            : prefs.density === "data"
              ? "Extra trend details, session counts, and weekly markers."
              : "Warm balance of narrative cues and helpful progress context."}
        </T>
      </Block>

      {isCustomized ? (
        <View className="mt-group">
          <QuietButton
            icon="arrow.counterclockwise"
            label="Reset typography to theme default"
            onPress={() => {
              setPrefs({ fontChoice: "theme", textScale: 1, largerText: false, lineSpacing: "cozy" });
              toast.show({ message: "Typography reset to theme default" });
            }}
          />
        </View>
      ) : null}
    </Screen>
  );
}
