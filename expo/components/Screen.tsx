import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";

import { Input } from "./ui/Input";
import { T } from "./T";
import { Wash } from "./Wash";

type Props = { children: ReactNode; sheet?: boolean; bottom?: number; footer?: ReactNode; wash?: boolean };

/** A scrolling screen under the native bar: one readable column, keyboard-safe, room beneath its last item. */
export function Screen({ children, sheet, bottom = 0, footer, wash = true }: Props) {
  const insets = useSafeAreaInsets();
  const c = useThemeColors();
  const scroll = (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets={sheet}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      style={{ flex: 1, backgroundColor: "transparent" }}
      contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32 + bottom }]}
    >
      {children}
    </ScrollView>
  );
  const body = (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      {wash ? <Wash /> : null}
      {scroll}
    </View>
  );
  if (sheet) return body;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      {body}
      {footer}
    </KeyboardAvoidingView>
  );
}

export function Field({ label, value, onChangeText, placeholder, multiline, autoFocus }: { label: string; value: string; onChangeText: (t: string) => void; placeholder?: string; multiline?: boolean; autoFocus?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <T size={15} tone="muted">{label}</T>
      <Input
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        multiline={multiline}
        autoFocus={autoFocus}
        className={multiline ? "min-h-[88px] bg-card" : "bg-card"}
        style={multiline ? { textAlignVertical: "top" } : undefined}
      />
    </View>
  );
}

export function Block({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <View className="mt-group" style={{ gap: 12 }}>
      {title ? <T size={22} display caps accessibilityRole="header">{title}</T> : null}
      {children}
    </View>
  );
}
