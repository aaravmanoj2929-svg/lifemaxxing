import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "@/integrations/supabase/client";

import type { AIEnvelope, AIFeatureId, AIRequest, AIResponseMap } from "./types";
import { detectImmediateDanger, parseAIResponse, SAFETY_MESSAGE } from "./validation";

const CONSENT_KEY = "lifemaxxing.ai.consent.v1";

export type AICallResult<F extends AIFeatureId> =
  | { ok: true; envelope: AIEnvelope<AIResponseMap[F]> }
  | { ok: false; kind: "offline" | "limit" | "error" | "signedOut" | "safety" | "disabled"; message: string };

let consentCache: Set<AIFeatureId> | null = null;

async function readConsents(): Promise<Set<AIFeatureId>> {
  if (consentCache) return consentCache;
  try {
    const raw = await AsyncStorage.getItem(CONSENT_KEY);
    if (!raw) {
      consentCache = new Set();
      return consentCache;
    }
    const parsed = JSON.parse(raw);
    consentCache = new Set(Array.isArray(parsed) ? (parsed as AIFeatureId[]) : []);
    return consentCache;
  } catch {
    consentCache = new Set();
    return consentCache;
  }
}

export async function hasAIConsent(feature: AIFeatureId): Promise<boolean> {
  const set = await readConsents();
  return set.has(feature);
}

export async function grantAIConsent(feature: AIFeatureId): Promise<void> {
  const set = await readConsents();
  set.add(feature);
  await AsyncStorage.setItem(CONSENT_KEY, JSON.stringify([...set])).catch(() => {});
}

export async function revokeAllAIConsent(): Promise<void> {
  consentCache = new Set();
  await AsyncStorage.removeItem(CONSENT_KEY).catch(() => {});
}

function extractTextForSafety(req: AIRequest): string {
  switch (req.feature) {
    case "goal-to-chapter":
      return [req.goal, ...(req.answers ?? [])].join(" ");
    case "unstick":
      return req.blocker;
    case "brain-dump":
      return req.text;
    case "teach-back":
      return `${req.topic} ${req.explanation}`;
    case "practice-room":
      return [req.prompt, ...req.history.filter((m) => m.role === "user").map((m) => m.text)].join(" ");
    case "photo-to-plan":
      return req.note ?? "";
  }
}

/**
 * Calls only the server-side `supabase/functions/ai` edge function.
 * Never retries automatically, never runs in the background, and never
 * embeds any AI API key in client code.
 */
export async function callAIFeature<F extends AIFeatureId>(
  req: Extract<AIRequest, { feature: F }>,
): Promise<AICallResult<F>> {
  if (detectImmediateDanger(extractTextForSafety(req))) {
    return { ok: false, kind: "safety", message: SAFETY_MESSAGE };
  }

  let sessionToken: string | undefined;
  try {
    const { data } = await supabase.auth.getSession();
    sessionToken = data.session?.access_token;
  } catch {
    return {
      ok: false,
      kind: "signedOut",
      message: "Sign in to use live AI suggestions. The rest of the app works offline.",
    };
  }

  if (!sessionToken) {
    return {
      ok: false,
      kind: "signedOut",
      message: "Sign in to use live AI suggestions. Signing in is optional and the app works without AI.",
    };
  }

  try {
    const { data, error } = await supabase.functions.invoke("ai", {
      body: req,
    });

    if (error) {
      const msg = (error.message ?? "").toLowerCase();
      if (msg.includes("429") || msg.includes("limit") || msg.includes("too many")) {
        return { ok: false, kind: "limit", message: "You have used today's 10 suggestions. Try again tomorrow." };
      }
      if (msg.includes("401") || msg.includes("unauthor")) {
        return { ok: false, kind: "signedOut", message: "Please sign in again to continue." };
      }
      if (msg.includes("503") || msg.includes("disabled")) {
        return { ok: false, kind: "disabled", message: "AI suggestions are turned off right now." };
      }
      if (msg.includes("network") || msg.includes("fetch") || msg.includes("offline")) {
        return { ok: false, kind: "offline", message: "You're offline. Everything else still works." };
      }
      return { ok: false, kind: "error", message: "That didn't go through. You can try again." };
    }

    if (data && typeof data === "object" && "safety" in data && (data as { safety?: boolean }).safety) {
      return { ok: false, kind: "safety", message: SAFETY_MESSAGE };
    }
    if (data && typeof data === "object" && "error" in data) {
      const code = String((data as { error?: unknown }).error ?? "");
      if (code === "limit_reached") {
        return { ok: false, kind: "limit", message: "You have used today's 10 suggestions. Try again tomorrow." };
      }
      if (code === "ai_disabled") {
        return { ok: false, kind: "disabled", message: "AI suggestions are turned off right now." };
      }
      return { ok: false, kind: "error", message: "The suggestion could not be read. You can try again." };
    }

    const payload =
      data && typeof data === "object" && "data" in data
        ? (data as { data: unknown; remainingToday?: number })
        : { data, remainingToday: undefined };

    const validated = parseAIResponse(req.feature, payload.data);
    if (!validated) {
      return { ok: false, kind: "error", message: "The reply didn't match the expected format. Tap Retry to try again." };
    }

    return {
      ok: true,
      envelope: {
        data: validated,
        remainingToday: typeof payload.remainingToday === "number" ? payload.remainingToday : undefined,
        sample: false,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : "";
    if (msg.includes("network") || msg.includes("fetch") || msg.includes("offline")) {
      return { ok: false, kind: "offline", message: "You're offline. Everything else still works." };
    }
    return { ok: false, kind: "error", message: "Something went wrong. Tap Retry to try again." };
  }
}
