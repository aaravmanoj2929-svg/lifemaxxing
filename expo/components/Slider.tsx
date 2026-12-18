import { SymbolView } from "expo-symbols";
import { useRef, useState } from "react";
import { type LayoutChangeEvent, Platform, Pressable, TextInput, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";

import { T } from "./T";

export type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** The value with its unit, as shown and as read aloud: "25 min". */
  format: (value: number) => string;
  /** Shows Reset when the value differs from it. */
  defaultValue?: number;
  /** Lets the person type the number by tapping the value. */
  exact?: boolean;
  minLabel?: string;
  maxLabel?: string;
  /** SF Symbols at the two ends, for ranges an icon explains better than a word. */
  minIcon?: Parameters<typeof symbolProps>[0];
  maxIcon?: Parameters<typeof symbolProps>[0];
  /** Detents drawn under the track, for short discrete ranges. */
  ticks?: boolean;
  detail?: string;
};

const THUMB = 28;
const TRACK = 6;

const snap = (raw: number, min: number, max: number, step: number) => {
  const stepped = Math.round((raw - min) / step) * step + min;
  return Math.min(max, Math.max(min, Number(stepped.toFixed(4))));
};

/**
 * An iOS-style slider that works the same on iPhone, Android and the web view: tap the track to set, drag the
 * thumb, arrow keys in a browser, and VoiceOver's swipe up and down. The minimum is always at the leading end.
 */
export function Slider({
  label, value, min, max, step = 1, onChange, format, defaultValue, exact, minLabel, maxLabel, minIcon, maxIcon, ticks, detail,
}: SliderProps) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const [width, setWidth] = useState(0);
  const [pressed, setPressed] = useState(false);
  const [typing, setTyping] = useState<string | null>(null);
  const start = useRef(0);
  const last = useRef(value);
  last.current = value;

  const usable = Math.max(1, width - THUMB);
  const ratio = (value - min) / (max - min);
  const x = ratio * usable;

  const set = (next: number) => {
    const v = snap(next, min, max, step);
    if (v !== last.current) {
      last.current = v;
      tick();
      onChange(v);
    }
  };
  const fromX = (px: number) => min + (Math.min(usable, Math.max(0, px - THUMB / 2)) / usable) * (max - min);

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .onStart((e) => {
      start.current = e.x - e.translationX;
      setPressed(true);
    })
    .onUpdate((e) => set(fromX(start.current + e.translationX)))
    .onFinalize(() => setPressed(false));
  const tap = Gesture.Tap()
    .runOnJS(true)
    .maxDistance(10)
    .onEnd((e, ok) => {
      if (ok) set(fromX(e.x));
    });
  const gesture = Gesture.Race(pan, tap);

  const big = Math.max(step, Math.round((max - min) / 10 / step) * step);
  const web =
    Platform.OS === "web"
      ? ({
          tabIndex: 0,
          onKeyDown: (e: { key: string; preventDefault: () => void }) => {
            const moves: Record<string, number> = {
              ArrowRight: value + step, ArrowUp: value + step, ArrowLeft: value - step, ArrowDown: value - step,
              PageUp: value + big, PageDown: value - big, Home: min, End: max,
            };
            if (e.key in moves) {
              e.preventDefault();
              set(moves[e.key]);
            }
          },
        } as object)
      : null;

  const commitTyped = () => {
    const n = Number((typing ?? "").replace(",", ".").replace(/[^0-9.]/g, ""));
    if (typing !== null && typing.trim() !== "" && !Number.isNaN(n)) set(n);
    setTyping(null);
  };

  const count = ticks ? Math.round((max - min) / step) + 1 : 0;

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 32 }}>
        <T style={{ flex: 1 }}>{label}</T>
        {defaultValue !== undefined && value !== defaultValue ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Reset ${label}`} hitSlop={12} onPress={() => set(defaultValue)} className="active:opacity-60">
            <T size={15} tone="primary">Reset</T>
          </Pressable>
        ) : null}
        {typing !== null ? (
          <TextInput
            autoFocus
            value={typing}
            onChangeText={setTyping}
            onBlur={commitTyped}
            onSubmitEditing={commitTyped}
            keyboardType="decimal-pad"
            returnKeyType="done"
            accessibilityLabel={`${label}, exact value`}
            selectTextOnFocus
            style={{ minWidth: 64, minHeight: 32, textAlign: "right", fontSize: 17, fontWeight: "600", color: c.foreground, backgroundColor: c.secondary, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}
          />
        ) : exact ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${format(value)}. Type an exact value`} hitSlop={10} onPress={() => setTyping(String(value))} className="active:opacity-60">
            <T weight="600" tabular style={{ textDecorationLine: "underline", textDecorationColor: c.border }}>{format(value)}</T>
          </Pressable>
        ) : (
          <T weight="600" tabular>{format(value)}</T>
        )}
      </View>
      {detail ? <T size={13} tone="muted">{detail}</T> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {minIcon ? <SymbolView {...symbolProps(minIcon)} size={18} tintColor={c.mutedForeground} /> : null}
        <GestureDetector gesture={gesture}>
          <View
            {...web}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            accessibilityValue={{ min, max, now: value, text: format(value) }}
            accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
            onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === "increment" ? step : -step))}
            onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
            style={{ flex: 1, height: 44, justifyContent: "center" }}
          >
            <View style={{ height: TRACK, borderRadius: TRACK / 2, backgroundColor: c.secondary, marginHorizontal: THUMB / 2 - TRACK / 2 }} />
            <View style={{ position: "absolute", left: THUMB / 2 - TRACK / 2, width: x + TRACK / 2, height: TRACK, borderRadius: TRACK / 2, backgroundColor: c.primary }} />
            {count > 1 && count <= 15 ? (
              <View pointerEvents="none" style={{ position: "absolute", left: THUMB / 2, right: THUMB / 2, top: 22 + TRACK / 2 + 5, flexDirection: "row", justifyContent: "space-between" }}>
                {Array.from({ length: count }, (_, i) => (
                  <View key={i} style={{ width: 2, height: 4, marginHorizontal: -1, borderRadius: 1, backgroundColor: c.border }} />
                ))}
              </View>
            ) : null}
            <View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  left: x,
                  width: THUMB,
                  height: THUMB,
                  borderRadius: THUMB / 2,
                  backgroundColor: dark ? "#f2f2f4" : "#ffffff",
                  borderWidth: 0.5,
                  borderColor: dark ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.10)",
                  transform: [{ scale: pressed ? 1.14 : 1 }],
                  shadowColor: "#000000",
                  shadowOpacity: dark ? 0 : 0.18,
                  shadowRadius: 5,
                  shadowOffset: { width: 0, height: 2 },
                  elevation: 3,
                },
              ]}
            />
          </View>
        </GestureDetector>
        {maxIcon ? <SymbolView {...symbolProps(maxIcon)} size={18} tintColor={c.mutedForeground} /> : null}
      </View>
      {minLabel || maxLabel ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <T size={13} tone="muted">{minLabel}</T>
          <T size={13} tone="muted">{maxLabel}</T>
        </View>
      ) : null}
    </View>
  );
}
