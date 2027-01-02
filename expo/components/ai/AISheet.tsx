import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect, useState } from "react";
import { Image, type ImageSourcePropType, Pressable, ScrollView, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { Wash } from "@/components/Wash";
import { useRemainingToday } from "@/lib/ai/client";
import { AI_FEATURE_IMAGE } from "@/lib/ai/media";
import { AI_CONSENT_INFO, type AIFeatureId, type AISheetStatus, isAIFeaturesVisible } from "@/lib/ai/types";
import { useAccount } from "@/lib/auth";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { symbolProps } from "@/lib/symbols";
import { useBurnt, useThemeColors } from "@/lib/theme";

export type AISheetProps = {
  feature: AIFeatureId;
  title: string;
  subtitle: string;
  status: AISheetStatus;
  errorMessage?: string;
  isSample?: boolean;
  remainingToday?: number;
  /** Primary action label shown on the idle input view. */
  submitLabel?: string;
  submitDisabled?: boolean;
  onSubmit?: () => void;
  /** Shown on the first live call before anything leaves the device. */
  onApproveConsent?: () => void;
  onCancelConsent?: () => void;
  /** Retry only runs when the user taps Retry. */
  onRetry?: () => void;
  /** Load local sample data without calling the network. */
  onTrySample?: () => void;
  /** Preview any state cleanly in dev mode. */
  onPreviewStatus?: (status: AISheetStatus) => void;
  /** Result approval actions. Discard must never change user data. */
  acceptLabel?: string;
  acceptDisabled?: boolean;
  onAccept?: () => void;
  onDiscard: () => void;
  inputContent: ReactNode;
  resultContent?: ReactNode;
  footerNote?: string;
  bannerSource?: ImageSourcePropType;
};

const PREVIEW_STATES: { id: AISheetStatus; label: string }[] = [
  { id: "idle", label: "Input" },
  { id: "loading", label: "Loading" },
  { id: "result", label: "Sample" },
  { id: "offline", label: "Offline" },
  { id: "limit", label: "Limit" },
  { id: "error", label: "Error" },
];

/** Soft pulsing placeholder shaped like a suggestion card; static under Reduce Motion. */
function SuggestionSkeleton({ acceptLabel }: { acceptLabel: string }) {
  const c = useThemeColors();
  const reduceMotion = useReduceMotion();
  const pulse = useSharedValue(reduceMotion ? 0.65 : 0.45);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(pulse);
      pulse.value = 0.65;
      return;
    }
    pulse.value = withRepeat(
      withTiming(0.9, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
    return () => cancelAnimation(pulse);
  }, [pulse, reduceMotion]);

  const fadeStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const bar = (width: `${number}%` | number, height = 14) => (
    <View style={{ width, height, borderRadius: height / 2, backgroundColor: c.secondary }} />
  );

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Drafting a suggestion"
      style={{
        backgroundColor: c.card,
        borderRadius: 20,
        padding: 20,
        gap: 16,
      }}
    >
      <Animated.View style={[fadeStyle, { gap: 16 }]}>
        <View style={{ gap: 8 }}>
          {bar("42%", 12)}
          {bar("78%", 20)}
        </View>
        <View style={{ height: 1, backgroundColor: c.border }} />
        {[0, 1, 2].map((i) => (
          <View key={i} className="flex-row items-center justify-between" style={{ gap: 12 }}>
            <View style={{ flex: 1, gap: 6 }}>
              {bar(i === 0 ? "88%" : i === 1 ? "72%" : "64%", 14)}
              {bar("48%", 10)}
            </View>
            {bar(48, 24)}
          </View>
        ))}
      </Animated.View>
      <View style={{ gap: 2, paddingTop: 2 }}>
        <T size={14} weight="600">
          Drafting a suggestion...
        </T>
        <T size={13} tone="muted">
          Nothing changes until you review and tap {acceptLabel}.
        </T>
      </View>
    </View>
  );
}

/** Quiet secondary link below primary buttons so the main action stays unmistakable. */
function SubtleTextAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[40px] self-center justify-center px-3 active:opacity-60"
    >
      <T size={13} tone="muted" style={{ textDecorationLine: "underline" }}>
        {label}
      </T>
    </Pressable>
  );
}

export function AISheet({
  feature,
  title,
  subtitle,
  status,
  errorMessage,
  isSample,
  remainingToday,
  submitLabel = "Suggest plan",
  submitDisabled,
  onSubmit,
  onApproveConsent,
  onCancelConsent,
  onRetry,
  onTrySample,
  onPreviewStatus,
  acceptLabel = "Accept",
  acceptDisabled,
  onAccept,
  onDiscard,
  inputContent,
  resultContent,
  footerNote,
  bannerSource,
}: AISheetProps) {
  const c = useThemeColors();
  const burnt = useBurnt();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const storedRemaining = useRemainingToday();
  const consent = AI_CONSENT_INFO[feature];
  const [showDevStrip, setShowDevStrip] = useState(false);

  const devVisible = typeof __DEV__ !== "undefined" && __DEV__ && isAIFeaturesVisible();
  const signedOutBlocked = account.status === "signedOut";
  const authLoading = account.status === "loading";
  const effectiveStatus: AISheetStatus =
    signedOutBlocked && !(status === "result" && isSample) ? "signedOut" : status;
  const shownRemaining = typeof remainingToday === "number" ? remainingToday : storedRemaining;

  const cardStyle = {
    backgroundColor: c.card,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          readable,
          {
            paddingHorizontal: 20,
            paddingTop: 18,
            paddingBottom: insets.bottom + 36,
            gap: 20,
          },
        ]}
      >
        <View style={{ borderRadius: 20, overflow: "hidden", backgroundColor: c.secondary }}>
          <Image
            source={bannerSource ?? AI_FEATURE_IMAGE[feature]}
            accessibilityIgnoresInvertColors
            accessibilityLabel={`${title} scene photo`}
            style={{ width: "100%", height: 138 }}
            resizeMode="cover"
          />
        </View>

        <View style={{ gap: 6, paddingHorizontal: 2 }}>
          <T size={30} display accessibilityRole="header" style={{ color: burnt }}>
            {title}
          </T>
          <T size={15} tone="muted" style={{ lineHeight: 22 }}>
            {subtitle}
          </T>
          {!signedOutBlocked && !isSample ? (
            <T size={13} tone="muted" tabular style={{ marginTop: 2 }}>
              {shownRemaining} left today
            </T>
          ) : null}
        </View>

        {effectiveStatus === "idle" ? (
          <>
            <View style={cardStyle}>{inputContent}</View>
            <View style={{ gap: 10 }}>
              <T size={13} tone="muted" style={{ paddingHorizontal: 2 }}>
                AI suggests. You edit and approve before anything changes.
              </T>
              {onSubmit ? (
                <PrimaryButton label={submitLabel} disabled={submitDisabled || authLoading} onPress={onSubmit} />
              ) : null}
              <QuietButton label="Discard" onPress={onDiscard} />
              {onTrySample && devVisible ? (
                <SubtleTextAction label="Preview sample" onPress={onTrySample} />
              ) : null}
            </View>
          </>
        ) : null}

        {effectiveStatus === "consent" ? (
          <>
            <View style={cardStyle}>
              <T size={20} display style={{ color: burnt }}>
                Before your first request
              </T>
              <View style={{ gap: 4 }}>
                <T size={14} weight="600">
                  What gets sent
                </T>
                <T size={14} tone="muted">
                  {consent.sent}
                </T>
              </View>
              <View style={{ gap: 4 }}>
                <T size={14} weight="600">
                  Never sent
                </T>
                <T size={14} tone="muted">
                  {consent.neverSent}
                </T>
              </View>
              <T size={13} tone="muted">
                Prompts are not stored or logged. You can keep using the app without AI anytime.
              </T>
            </View>
            <View style={{ gap: 10 }}>
              <PrimaryButton label="Allow and send" disabled={authLoading} onPress={() => onApproveConsent?.()} />
              <QuietButton label="Cancel" onPress={() => (onCancelConsent ? onCancelConsent() : onDiscard())} />
            </View>
          </>
        ) : null}

        {effectiveStatus === "signedOut" ? (
          <>
            <View style={cardStyle}>
              <SymbolView {...symbolProps("lock")} size={22} tintColor={c.primary} />
              <T size={20} display style={{ color: burnt }}>
                Sign in to use this feature
              </T>
              <T size={15} tone="muted">
                {errorMessage ||
                  "Go to Profile → Account or sign in below to use AI features. Everything else works without an account."}
              </T>
            </View>
            <View style={{ gap: 10 }}>
              <PrimaryButton label="Sign in" onPress={() => router.push("/sign-in")} />
              <QuietButton label="Back" onPress={onDiscard} />
              {onTrySample ? <SubtleTextAction label="Preview sample" onPress={onTrySample} /> : null}
            </View>
          </>
        ) : null}

        {effectiveStatus === "loading" ? <SuggestionSkeleton acceptLabel={acceptLabel} /> : null}

        {effectiveStatus === "result" ? (
          <>
            <View style={cardStyle}>
              {isSample ? (
                <T size={12} weight="600" style={{ letterSpacing: 0.8, color: burnt }}>
                  Sample · not saved
                </T>
              ) : null}
              {resultContent}
            </View>
            <View style={{ gap: 10 }}>
              {onAccept ? (
                <PrimaryButton label={acceptLabel} disabled={acceptDisabled} onPress={onAccept} />
              ) : null}
              <QuietButton label="Discard" onPress={onDiscard} />
            </View>
          </>
        ) : null}

        {effectiveStatus === "offline" ? (
          <>
            <View style={cardStyle}>
              <SymbolView {...symbolProps("wifi.slash")} size={24} tintColor={c.mutedForeground} />
              <T size={20} display style={{ color: burnt }}>
                You are offline
              </T>
              <T size={15} tone="muted">
                {errorMessage || "No connection right now. Your goals, steps and tools still work offline."}
              </T>
            </View>
            <View style={{ gap: 10 }}>
              {onRetry ? <PrimaryButton label="Retry" onPress={onRetry} /> : null}
              <QuietButton label="Back" onPress={onDiscard} />
              {onTrySample && devVisible ? <SubtleTextAction label="Preview sample" onPress={onTrySample} /> : null}
            </View>
          </>
        ) : null}

        {effectiveStatus === "limit" ? (
          <>
            <View style={cardStyle}>
              <T size={20} display style={{ color: burnt }}>
                Daily limit reached
              </T>
              <T size={15} tone="muted">
                {errorMessage || "You have used today's 10 suggestions. You can try again tomorrow or continue manually."}
              </T>
            </View>
            <View style={{ gap: 10 }}>
              <QuietButton label="Back" onPress={onDiscard} />
              {onTrySample && devVisible ? <SubtleTextAction label="Preview sample" onPress={onTrySample} /> : null}
            </View>
          </>
        ) : null}

        {effectiveStatus === "error" ? (
          <>
            <View style={cardStyle}>
              <T size={20} display style={{ color: burnt }}>
                Could not get a suggestion
              </T>
              <T size={15} tone="muted">
                {errorMessage || "Something went wrong. Tap Retry to try again."}
              </T>
            </View>
            <View style={{ gap: 10 }}>
              {onRetry ? <PrimaryButton label="Retry" onPress={onRetry} /> : null}
              <QuietButton label="Discard" onPress={onDiscard} />
              {onTrySample && devVisible ? <SubtleTextAction label="Preview sample" onPress={onTrySample} /> : null}
            </View>
          </>
        ) : null}

        {effectiveStatus === "safety" ? (
          <>
            <View style={cardStyle}>
              <T size={20} display style={{ color: c.destructive }}>
                Please get real support
              </T>
              <T size={15}>
                {errorMessage ||
                  "I can't help with this right now. If you might be in immediate danger, please contact your local emergency services or reach out to a trusted person right away."}
              </T>
            </View>
            <View style={{ gap: 10 }}>
              <QuietButton label="Close" onPress={onDiscard} />
            </View>
          </>
        ) : null}

        {footerNote ? (
          <T size={13} tone="muted" style={{ paddingHorizontal: 4 }}>
            {footerNote}
          </T>
        ) : null}

        {devVisible && !signedOutBlocked && onPreviewStatus ? (
          <View style={{ gap: 8, marginTop: 4 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showDevStrip }}
              onPress={() => setShowDevStrip((v) => !v)}
              className="min-h-[40px] flex-row items-center justify-between px-1 active:opacity-70"
            >
              <T size={12} tone="muted">
                Dev state preview
              </T>
              <SymbolView
                {...symbolProps(showDevStrip ? "chevron.up" : "chevron.down")}
                size={12}
                tintColor={c.mutedForeground}
              />
            </Pressable>
            {showDevStrip ? (
              <View className="flex-row flex-wrap" style={{ gap: 6 }}>
                {PREVIEW_STATES.map((s) => {
                  const active = effectiveStatus === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => onPreviewStatus(s.id)}
                      style={{
                        minHeight: 36,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        justifyContent: "center",
                        backgroundColor: active ? c.primary : c.secondary,
                      }}
                    >
                      <T size={12} weight={active ? "600" : "400"} tone={active ? "onPrimary" : "default"}>
                        {s.label}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
      <Wash behind />
    </View>
  );
}
