import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Platform } from "react-native";

import { lovable, NativeSignInError } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

// Only Quick view has a window; the phone's type check has no DOM types.
declare const window: { location: { origin: string } };

export type Account = { status: "loading" | "signedOut" | "signedIn"; email: string };

/** Who is signed in on this phone. Signing in is optional: the plan and progress live on the phone either way. */
export function useAccount(): Account {
  const [account, setAccount] = useState<Account>({ status: "loading", email: "" });
  useEffect(() => {
    const read = (session: Session | null) =>
      setAccount(session ? { status: "signedIn", email: session.user.email ?? "" } : { status: "signedOut", email: "" });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => read(session));
    supabase.auth
      .getSession()
      .then(({ data: got }) => read(got.session))
      .catch(() => read(null));
    return () => data.subscription.unsubscribe();
  }, []);
  return account;
}

/** A plain-language line for a failed sign-in; never the service's own wording. */
function explain(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "That email and password do not match.";
  if (m.includes("not confirmed")) return "Confirm your email first. The link is in your inbox.";
  if (m.includes("already registered")) return "That email already has an account. Sign in instead.";
  if (m.includes("password")) return "Choose a stronger password, at least 8 characters.";
  if (m.includes("rate") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  if (m.includes("network") || m.includes("fetch")) return "No connection. Check your internet and try again.";
  return "That did not work. Try again in a moment.";
}

/** Resolves with an error line, or an empty string when signed in or when the person closed the browser. */
export async function signInWithGoogle(): Promise<string> {
  const result = await lovable.auth.signInWithOAuth("google");
  if (!result.error) return "";
  if (result.error instanceof NativeSignInError && result.error.code === "cancelled") return "";
  return "Google sign-in did not finish. Try again.";
}

export async function signInWithEmail(email: string, password: string): Promise<string> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  return error ? explain(error.message) : "";
}

/** Creates the account. `confirm` is true when the person must open the link in their email before signing in. */
export async function signUpWithEmail(email: string, password: string): Promise<{ error: string; confirm: boolean }> {
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: Platform.OS === "web" ? { emailRedirectTo: window.location.origin } : undefined,
  });
  if (error) return { error: explain(error.message), confirm: false };
  return { error: "", confirm: !data.session };
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}
