import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoogleButton } from "@/components/GoogleButton";
import { PrimaryButton } from "@/components/parts";
import { T } from "@/components/T";
import { Input } from "@/components/ui/Input";
import { Wash } from "@/components/Wash";
import { signInWithEmail, signInWithGoogle, signOut, signUpWithEmail, useAccount } from "@/lib/auth";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { useBurnt, useThemeColors } from "@/lib/theme";

export default function SignIn() {
  const account = useAccount();
  const c = useThemeColors();
  const burnt = useBurnt();
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const rise = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const glow = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    if (reduceMotion) {
      rise.setValue(1);
      glow.setValue(0.35);
      return;
    }
    Animated.timing(rise, { toValue: 1, duration: 520, useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 0.72, duration: 2800, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.35, duration: 2800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      rise.stopAnimation();
      glow.stopAnimation();
    };
  }, [glow, reduceMotion, rise]);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const ready = emailOk && password.length >= 8 && !busy;

  // Called straight from the tap, so Quick view may open Google's window.
  const google = () => {
    setError("");
    setBusy(true);
    signInWithGoogle()
      .then(setError)
      .catch(() => setError("Google sign-in did not finish. Try again."))
      .finally(() => setBusy(false));
  };

  const submit = async () => {
    if (!ready) return;
    setError("");
    setBusy(true);
    try {
      if (mode === "in") setError(await signInWithEmail(email, password));
      else {
        const made = await signUpWithEmail(email, password);
        setError(made.error);
        setSent(made.confirm);
        if (made.confirm) setMode("in");
      }
    } catch {
      setError("That did not work. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const done = () => (router.canGoBack() ? router.back() : router.replace("/"));

  let body;
  if (account.status === "loading") {
    body = (
      <View style={{ gap: 12 }}>
        <View className="rounded-control bg-muted" style={{ height: 34, width: "60%" }} />
        <View className="rounded-control bg-muted" style={{ height: 52 }} />
        <View className="rounded-control bg-muted" style={{ height: 52 }} />
      </View>
    );
  } else if (account.status === "signedIn") {
    body = (
      <View style={{ gap: 16 }}>
        <T size={30} display style={{ color: burnt }} accessibilityRole="header">
          You are signed in
        </T>
        <T tone="muted">{account.email || "Your account"}</T>
        <T size={15} tone="muted">
          Your plan and progress stay on this phone.
        </T>
        <View style={{ gap: 12, marginTop: 8 }}>
          <PrimaryButton label="Done" onPress={done} />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              signOut().catch(() => setError("Could not sign out. Try again."));
            }}
            className="min-h-[48px] items-center justify-center rounded-control bg-secondary active:opacity-70"
          >
            <T size={15} weight="600">
              Sign out
            </T>
          </Pressable>
        </View>
        {error ? <T size={15} tone="destructive">{error}</T> : null}
      </View>
    );
  } else {
    body = (
      <View style={{ gap: 16 }}>
        <View style={{ gap: 6 }}>
          <T size={30} display style={{ color: burnt }} accessibilityRole="header">
            {mode === "in" ? "Welcome back" : "Create your account"}
          </T>
          <T tone="muted">Optional. Your plan and progress stay on this phone either way.</T>
        </View>

        <GoogleButton onPress={google} disabled={busy} />

        <View className="flex-row items-center" style={{ gap: 12 }}>
          <View className="h-hairline flex-1 bg-border" />
          <T size={13} tone="muted">
            or with email
          </T>
          <View className="h-hairline flex-1 bg-border" />
        </View>

        <View style={{ gap: 12 }}>
          <Input
            accessibilityLabel="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={c.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            autoComplete="email"
            className="min-h-[52px] bg-card"
          />
          <Input
            accessibilityLabel="Password"
            value={password}
            onChangeText={setPassword}
            placeholder={mode === "in" ? "Password" : "Password, at least 8 characters"}
            placeholderTextColor={c.mutedForeground}
            secureTextEntry
            textContentType={mode === "in" ? "password" : "newPassword"}
            autoComplete={mode === "in" ? "current-password" : "new-password"}
            returnKeyType="go"
            onSubmitEditing={submit}
            className="min-h-[52px] bg-card"
          />
        </View>

        {sent ? (
          <View className="rounded-card bg-card p-inset">
            <T size={15}>Check your email and open the link to confirm. Then sign in here.</T>
          </View>
        ) : null}
        {error ? (
          <T size={15} tone="destructive" accessibilityLiveRegion="polite">
            {error}
          </T>
        ) : null}

        <PrimaryButton label={busy ? "One moment" : mode === "in" ? "Sign in" : "Create account"} onPress={submit} disabled={!ready} />

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setError("");
            setMode(mode === "in" ? "up" : "in");
          }}
          className="min-h-[44px] items-center justify-center active:opacity-60"
        >
          <T size={15} tone="primary">
            {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
          </T>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Wash />
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: -120,
          right: -90,
          width: 300,
          height: 300,
          borderRadius: 180,
          opacity: glow,
          transform: reduceMotion
            ? []
            : [{ scale: glow.interpolate({ inputRange: [0.35, 0.72], outputRange: [0.92, 1.06] }) }],
        }}
      >
        <LinearGradient
          colors={[`${c.primary}38`, `${c.primary}10`, "transparent"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ flex: 1, borderRadius: 180 }}
        />
      </Animated.View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 28, paddingBottom: insets.bottom + 32 }]}
      >
        <Animated.View
          style={{
            opacity: rise,
            transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
          }}
        >
          <View className="mb-group" style={{ gap: 8, paddingHorizontal: 4 }}>
            <T size={14} weight="600" tone="primary">
              LifeMaxxing
            </T>
            <T size={34} display accessibilityRole="header">
              Make the next move count.
            </T>
            <T tone="muted">Optional sign-in for live AI and camera tools. Your plan and logs stay on this phone.</T>
          </View>
          <View
            className="rounded-card bg-card p-inset"
            style={{
              borderWidth: 0.5,
              borderColor: c.border,
              shadowColor: "#000",
              shadowOpacity: 0.08,
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
              elevation: 4,
            }}
          >
            {body}
          </View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
