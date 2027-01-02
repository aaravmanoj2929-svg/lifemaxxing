import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Slider, type SliderProps } from "@/components/Slider";
import { T } from "@/components/T";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Preset = { label: string; value: number };

export type ControlSliderRowProps = SliderProps & {
  presets?: Preset[];
};

/**
 * Wraps the shared app Slider with explicit - / + buttons and optional presets
 * so every drag control is equally usable by tapping, keyboard, or screen reader.
 */
export function ControlSliderRow({ presets, value, min, max, step = 1, onChange, label, format, ...rest }: ControlSliderRowProps) {
  const c = useThemeColors();
  const canDec = value > min;
  const canInc = value < max;

  const adjust = (delta: number) => {
    const next = Math.min(max, Math.max(min, Math.round((value + delta - min) / step) * step + min));
    if (next !== value) {
      tick();
      onChange(next);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <Slider
        label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={onChange}
        format={format}
        {...rest}
      />
      <View className="flex-row items-center" style={{ gap: 8, flexWrap: "wrap" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          accessibilityState={{ disabled: !canDec }}
          disabled={!canDec}
          onPress={() => adjust(-step)}
          className="min-h-[44px] min-w-[48px] items-center justify-center rounded-control bg-secondary active:opacity-70"
          style={{ opacity: canDec ? 1 : 0.45 }}
        >
          <SymbolView {...symbolProps("minus")} size={16} tintColor={c.foreground} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          accessibilityState={{ disabled: !canInc }}
          disabled={!canInc}
          onPress={() => adjust(step)}
          className="min-h-[44px] min-w-[48px] items-center justify-center rounded-control bg-secondary active:opacity-70"
          style={{ opacity: canInc ? 1 : 0.45 }}
        >
          <SymbolView {...symbolProps("plus")} size={16} tintColor={c.foreground} />
        </Pressable>
        {presets?.map((preset) => {
          const selected = preset.value === value;
          return (
            <Pressable
              key={preset.label}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                tick();
                onChange(preset.value);
              }}
              className="min-h-[44px] justify-center rounded-control px-3 active:opacity-75"
              style={{
                backgroundColor: selected ? c.primary : c.secondary,
              }}
            >
              <T size={13} weight="600" tone={selected ? "onPrimary" : "default"}>
                {preset.label}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
