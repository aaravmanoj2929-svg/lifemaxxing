import { Children, createContext, isValidElement, type ReactNode, useContext, useMemo } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import Animated, { Extrapolation, interpolate, type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

type Scope = {
  offset: SharedValue<number>;
  /** Where the revealed content starts inside the scroll content, in points. */
  base: number;
  /** The scroll view's visible height. */
  height: number;
  off: boolean;
};

const Ctx = createContext<Scope | null>(null);

// How far above the screen's bottom edge a row starts to appear (the footer covers the edge), and over how many
// points of scrolling it settles.
const EDGE = 48;
const RANGE = 72;
const SETTLE = 15;

/** Gives the rows inside it the screen's scroll offset. `off` (Reduce Motion) leaves every row in place. */
export function RevealScope({ offset, base, height, off, children }: Scope & { children: ReactNode }) {
  const scope = useMemo(() => ({ offset, base, height, off }), [offset, base, height, off]);
  return <Ctx.Provider value={scope}>{children}</Ctx.Provider>;
}

/**
 * A row that rises and sharpens as it scrolls into view, tracking the scroll position both ways rather than
 * playing once. `at` adds the offset of a parent this row is laid out inside.
 */
export function Reveal({ children, at = 0, style }: { children: ReactNode; at?: number; style?: StyleProp<ViewStyle> }) {
  const scope = useContext(Ctx);
  const y = useSharedValue(-1);
  const offset = scope?.offset;
  const base = scope?.base ?? 0;
  const height = scope?.height ?? 0;
  const off = !scope || scope.off;
  const moving = useAnimatedStyle(() => {
    if (off || !offset || y.value < 0 || height <= 0) return { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
    const start = y.value + at + base - height + EDGE;
    const p = interpolate(offset.value, [start, start + RANGE], [0, 1], Extrapolation.CLAMP);
    return { opacity: p, transform: [{ translateY: (1 - p) * SETTLE }, { scale: 0.98 + 0.02 * p }] };
  });
  return (
    <Animated.View
      onLayout={(e) => {
        y.value = e.nativeEvent.layout.y;
      }}
      style={[style, moving]}
    >
      {children}
    </Animated.View>
  );
}

/** Marks a child of RevealEach that reveals its own rows. */
export function Plain({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** A column whose direct children each reveal on their own. */
export function RevealEach({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      {Children.map(children, (child) => {
        if (child === null || child === undefined || typeof child === "boolean") return null;
        if (isValidElement(child) && child.type === Plain) return child;
        return <Reveal>{child}</Reveal>;
      })}
    </View>
  );
}
