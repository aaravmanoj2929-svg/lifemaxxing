import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Children, type ReactNode } from "react";
import { Pressable, type StyleProp, View, type ViewStyle } from "react-native";

import { art } from "@/lib/art";
import { symbolProps } from "@/lib/symbols";
import { radius, useAppColorScheme, useThemeColors } from "@/lib/theme";
import type { Domain } from "@/lib/types";

import { T } from "./T";

/** Inset grouped rows on one surface, hairlines between them starting at the text edge. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const dark = useAppColorScheme() === "dark";
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View
      className="overflow-hidden rounded-card bg-card"
      style={[
        {
          borderWidth: 0.5,
          borderColor: dark ? "rgba(255,255,255,0.09)" : "rgba(42,37,34,0.08)",
        },
        style,
      ]}
    >
      {items.map((child, i) => (
        <View key={i}>
          {i > 0 ? <View className="ml-inset h-hairline bg-border" /> : null}
          {child}
        </View>
      ))}
    </View>
  );
}

type RowProps = {
  title: string;
  detail?: string;
  value?: string;
  icon?: Parameters<typeof symbolProps>[0];
  onPress?: () => void;
  destructive?: boolean;
  selected?: boolean;
  trailing?: ReactNode;
};

export function Row({ title, detail, value, icon, onPress, destructive, selected, trailing }: RowProps) {
  const c = useThemeColors();
  const body = (
    <>
      {icon ? <SymbolView {...symbolProps(icon)} size={22} tintColor={destructive ? c.destructive : c.primary} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T tone={destructive ? "destructive" : "default"}>{title}</T>
        {detail ? <T size={13} tone="muted">{detail}</T> : null}
      </View>
      {value ? <T tone="muted" style={{ maxWidth: "45%", textAlign: "right" }}>{value}</T> : null}
      {trailing}
      {selected ? <SymbolView {...symbolProps("checkmark")} size={18} tintColor={c.primary} /> : null}
      {onPress && !selected && !trailing && !destructive ? <SymbolView {...symbolProps("chevron.right")} size={14} tintColor={c.mutedForeground} /> : null}
    </>
  );
  const cls = "min-h-[52px] flex-row items-center gap-item px-inset py-item";
  if (!onPress) return <View className={cls}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} className={`${cls} active:bg-secondary`}>
      {body}
    </Pressable>
  );
}

export function SectionTitle({ children, action }: { children: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View className="mb-item flex-row items-end justify-between">
      <T size={22} display accessibilityRole="header" caps style={{ flex: 1 }}>{children}</T>
      {action ? (
        <Pressable accessibilityRole="button" hitSlop={12} onPress={action.onPress} className="active:opacity-60">
          <T size={15} tone="primary">{action.label}</T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** A selectable pill: filled with the accent when chosen, so the choice is the strongest thing in its group. */
export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: Parameters<typeof symbolProps>[0] }) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      className={`min-h-[44px] flex-row items-center gap-stack rounded-full px-4 active:opacity-70 ${selected ? "bg-primary" : "bg-secondary"}`}
    >
      {icon ? <SymbolView {...symbolProps(icon)} size={18} tintColor={selected ? c.primaryForeground : c.foreground} /> : null}
      <T size={15} weight={selected ? "600" : "400"} tone={selected ? "onPrimary" : "default"}>{label}</T>
    </Pressable>
  );
}

/** A life area's picture, or its symbol on a quiet tile for areas the person defined themselves. */
export function DomainArt({ domain, style, rounded = radius.card }: { domain: Domain; style?: StyleProp<ViewStyle>; rounded?: number }) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const source = art[domain.id];
  const edge = { borderRadius: rounded, borderWidth: 0.5, borderColor: dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.10)", overflow: "hidden" as const };
  if (!source) {
    return (
      <View style={[edge, { backgroundColor: c.secondary, alignItems: "center", justifyContent: "center" }, style]}>
        <SymbolView {...symbolProps(domain.symbol, { android: domain.android as never })} size={34} tintColor={c.primary} />
      </View>
    );
  }
  return (
    <View style={[edge, style]}>
      <Image source={source} contentFit="cover" contentPosition="bottom" transition={200} style={{ flex: 1 }} accessibilityLabel={`${domain.name} still life`} />
    </View>
  );
}

export function PrimaryButton({ label, onPress, disabled, icon }: { label: string; onPress: () => void; disabled?: boolean; icon?: Parameters<typeof symbolProps>[0] }) {
  const c = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={
        !disabled && !dark
          ? {
              shadowColor: c.primary,
              shadowOpacity: 0.22,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 4 },
              elevation: 3,
            }
          : undefined
      }
      className={`min-h-[52px] flex-row items-center justify-center gap-stack rounded-control bg-primary px-inset active:opacity-85 ${disabled ? "opacity-40" : ""}`}
    >
      {icon ? <SymbolView {...symbolProps(icon)} size={20} tintColor={c.primaryForeground} /> : null}
      <T weight="600" tone="onPrimary">{label}</T>
    </Pressable>
  );
}

export function QuietButton({ label, onPress, icon, destructive }: { label: string; onPress: () => void; icon?: Parameters<typeof symbolProps>[0]; destructive?: boolean }) {
  const c = useThemeColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-[48px] flex-1 flex-row items-center justify-center gap-stack rounded-control bg-secondary px-inset active:opacity-70">
      {icon ? <SymbolView {...symbolProps(icon)} size={18} tintColor={destructive ? c.destructive : c.foreground} /> : null}
      <T size={15} weight="600" tone={destructive ? "destructive" : "default"}>{label}</T>
    </Pressable>
  );
}
