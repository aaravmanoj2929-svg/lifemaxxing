import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrimaryButton, QuietButton } from "@/components/parts";
import { T } from "@/components/T";
import { useAccount } from "@/lib/auth";
import { AI_CONSENT_INFO, type AIFeatureId, type AISheetStatus, isAIFeaturesVisible } from "@/lib/ai/types";
import { readable } from "@/lib/layout";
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
};

const PREVIEW_STATES: { id: AISheetStatus; label: string }[] = [
  { id: "idle", label: "Input" },
  { id: "loading", label: "Loading" },
  { id: "result", label: "Sample" },
  { id: "offline", label: "Offline" },
  { id: "limit", label: "Limit" },
  { id: "error", label: "Error" },
];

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
}: AISheetProps) {
  const c = useThemeColors();
  const burnt = useBurnt();
  const insets = useSafeAreaInsets();
  const account = useAccount();
  const consent = AI_CONSENT_INFO[feature];
  const [showDevStrip, setShowDevStrip] = useState(false);
  const devVisible = typeof __DEV__ !== "undefined" && __DEV__ && isAIFeaturesVisible();
  const signedOutBlocked = account.status === "signedOut";
  const authLoading = account.status === "loading";
  const effectiveStatus: AISheetStatus = signedOutBlocked ? "signedOut" : status;

  const cardStyle = {
    backgroundColor: c.card,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[
        readable,
        {
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: insets.bottom + 32,
          gap: 16,
        },
      ]}
    >
      <View style={{ gap: 4 }}>
        <View className="flex-row items-center justify-between" style={{ gap: 8 }}>
          <T size={12} weight="700" style={{ letterSpacing: 1.4, color: burnt }}>
            ASSISTANT · {signedOutBlocked ? "SIGN IN REQUIRED" : isSample && effectiveStatus === "result" ? "SAMPLE" : "OPTIONAL"}
          </T>
          {typeof remainingToday === "number" && !isSample && !signedOutBlocked ? (
            <T size={12} tone="muted" tabular>
              {remainingToday} left today
            </T>
          ) : null}
        </View>
        <T size={28} display accessibilityRole="header" style={{ color: burnt }}>
          {title}
        </T>
        <T size={15} tone="muted">
          {subtitle}
        </T>
      </View>

      {effectiveStatus === "idle" ? (
        <>
          <View style={cardStyle}>
            {inputContent}
            <T size={13} tone="muted">
              AI suggests. You edit and approve before anything changes.
            </T>
            {onSubmit ? (
              <PrimaryButton label={submitLabel} disabled={submitDisabled || authLoading} onPress={onSubmit} />
            ) : null}
            {onTrySample && devVisible ? (
              <QuietButton label="Preview sample" onPress={onTrySample} />
            ) : null}
          </View>
          <View className="flex-row">
            <QuietButton label="Discard" onPress={onDiscard} />
          </View>
        </>
      ) : null}

      {effectiveStatus === "consent" ? (
        <View style={cardStyle}>
          <T size={20} display style={{ color: burnt }}>
            Before your first request
          </T>
          <View style={{ gap: 6 }}>
            <T size={14} weight="600">
              What gets sent
            </T>
            <T size={14} tone="muted">
              {consent.sent}
            </T>
          </View>
          <View style={{ gap: 6 }}>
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
          <PrimaryButton label="Allow and send" disabled={authLoading} onPress={() => onApproveConsent?.()} />
          <QuietButton label="Cancel" onPress={() => (onCancelConsent ? onCancelConsent() : onDiscard())} />
        </View>
      ) : null}

      {effectiveStatus === "signedOut" ? (
        <View style={cardStyle}>
          <SymbolView {...symbolProps("lock")} size={22} tintColor={c.primary} />
          <T size={20} display style={{ color: burnt }}>
            Sign in to use this feature
          </T>
          <T size={15} tone="muted">
            {errorMessage || "Go to Profile → Account or sign in below to use AI features. Everything else works without an account."}
          </T>
          <PrimaryButton label="Sign in" onPress={() => router.push("/sign-in")} />
          <QuietButton label="Back" onPress={onDiscard} />
        </View>
      ) : null}

      {effectiveStatus === "loading" ? (
        <View style={[cardStyle, { alignItems: "center", paddingVertical: 32 }]}>
          <ActivityIndicator size="small" color={c.primary} />
          <T size={16} weight="600">
            Drafting a suggestion...
          </T>
          <T size={14} tone="muted">
            Nothing changes until you review and tap {acceptLabel}.
          </T>
        </View>
      ) : null}

      {effectiveStatus === "result" ? (
        <>
          <View style={cardStyle}>
            {isSample ? (
              <View
                className="self-start rounded-control bg-secondary px-3 py-1"
                accessibilityLabel="Sample result. Not saved automatically."
              >
                <T size={12} weight="700" style={{ letterSpacing: 1.1, color: burnt }}>
                  SAMPLE · NOT SAVED
                </T>
              </View>
            ) : null}
            {resultContent}
          </View>
          <View style={{ gap: 8 }}>
            {onAccept ? (
              <PrimaryButton label={acceptLabel} disabled={acceptDisabled} onPress={onAccept} />
            ) : null}
            <QuietButton label="Discard" onPress={onDiscard} />
          </View>
        </>
      ) : null}

      {effectiveStatus === "offline" ? (
        <View style={cardStyle}>
          <SymbolView {...symbolProps("wifi.slash")} size={24} tintColor={c.mutedForeground} />
          <T size={20} display style={{ color: burnt }}>
            You are offline
          </T>
          <T size={15} tone="muted">
            {errorMessage || "No connection right now. Your goals, steps and tools still work offline."}
          </T>
          {onRetry ? <PrimaryButton label="Retry" onPress={onRetry} /> : null}
          {onTrySample && devVisible ? <QuietButton label="Preview sample" onPress={onTrySample} /> : null}
          <QuietButton label="Back" onPress={onDiscard} />
        </View>
      ) : null}

      {effectiveStatus === "limit" ? (
        <View style={cardStyle}>
          <T size={20} display style={{ color: burnt }}>
            Daily limit reached
          </T>
          <T size={15} tone="muted">
            {errorMessage || "You have used today's 10 suggestions. You can try again tomorrow or continue manually."}
          </T>
          {onTrySample && devVisible ? <QuietButton label="Preview sample" onPress={onTrySample} /> : null}
          <QuietButton label="Back" onPress={onDiscard} />
        </View>
      ) : null}

      {effectiveStatus === "error" ? (
        <View style={cardStyle}>
          <T size={20} display style={{ color: burnt }}>
            Could not get a suggestion
          </T>
          <T size={15} tone="muted">
            {errorMessage || "Something went wrong. Tap Retry to try again."}
          </T>
          {onRetry ? <PrimaryButton label="Retry" onPress={onRetry} /> : null}
          {onTrySample && devVisible ? <QuietButton label="Preview sample" onPress={onTrySample} /> : null}
          <QuietButton label="Discard" onPress={onDiscard} />
        </View>
      ) : null}

      {effectiveStatus === "safety" ? (
        <View style={cardStyle}>
          <T size={20} display style={{ color: c.destructive }}>
            Please get real support
          </T>
          <T size={15}>
            {errorMessage ||
              "I can't help with this right now. If you might be in immediate danger, please contact your local emergency services or reach out to a trusted person right away."}
          </T>
          <QuietButton label="Close" onPress={onDiscard} />
        </View>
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
  );
}
