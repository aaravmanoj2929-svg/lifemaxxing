import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { supabase } from "@/integrations/supabase/client";

import { AI_DAILY_LIMIT, type AIEnvelope, type AIFeatureId, type AIRequest, type AIResponseMap } from "./types";
import { detectImmediateDanger, parseAIResponse, SAFETY_MESSAGE } from "./validation";

const CONSENT_KEY = "lifemaxxing.ai.consent.v1";
const QUOTA_KEY = "lifemaxxing.ai.quota.v1";

type QuotaRecord = { day: string; remaining: number };
const todayUtc = () => new Date().toISOString().slice(0, 10);

let quotaState: QuotaRecord = { day: todayUtc(), remaining: AI_DAILY_LIMIT };
let quotaLoaded = false;
const quotaListeners = new Set<() => void>();

function emitQuota() {
  for (const listener of quotaListeners) listener();
}

function setRemainingToday(remaining: number) {
  const clamped = Math.max(0, Math.min(AI_DAILY_LIMIT, Math.round(remaining)));
  quotaState = { day: todayUtc(), remaining: clamped };
  quotaLoaded = true;
  emitQuota();
  AsyncStorage.setItem(QUOTA_KEY, JSON.stringify(quotaState)).catch(() => {});
}

function ensureQuotaLoaded() {
  if (quotaLoaded) return;
  quotaLoaded = true;
  AsyncStorage.getItem(QUOTA_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<QuotaRecord>;
      if (parsed && parsed.day === todayUtc() && typeof parsed.remaining === "number" && Number.isFinite(parsed.remaining)) {
        quotaState = {
          day: parsed.day,
          remaining: Math.max(0, Math.min(AI_DAILY_LIMIT, Math.round(parsed.remaining))),
        };
        emitQuota();
      }
    })
    .catch(() => {});
}

function subscribeQuota(listener: () => void) {
  ensureQuotaLoaded();
  quotaListeners.add(listener);
  return () => {
    quotaListeners.delete(listener);
  };
}

function getQuotaSnapshot(): number {
  const today = todayUtc();
  if (quotaState.day !== today) {
    quotaState = { day: today, remaining: AI_DAILY_LIMIT };
  }
  return quotaState.remaining;
}

/** Remaining live AI suggestions for the current UTC day, synced with server responses. */
export function useRemainingToday(): number {
  return useSyncExternalStore(subscribeQuota, getQuotaSnapshot, getQuotaSnapshot);
}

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
    case "snap-to-tasks":
    case "room-reset":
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
      // Supabase puts HTTP status and the response body on the error context.
      const context = (error as { context?: { status?: number; json?: () => Promise<unknown> } }).context;
      const status = context?.status;
      if (status === 429) {
        setRemainingToday(0);
        return { ok: false, kind: "limit", message: "You have used today's 10 suggestions. Try again tomorrow." };
      }
      if (status === 401) {
        return { ok: false, kind: "signedOut", message: "Please sign in again to continue." };
      }
      if (status === 503) {
        let code: unknown;
        try {
          const body = (await context?.json?.()) as { error?: unknown } | undefined;
          code = body?.error;
        } catch { /* The response may not contain JSON. */ }
        return {
          ok: false,
          kind: "disabled",
          message: code === "quota_unavailable"
            ? "AI is temporarily unavailable because the usage limit service is offline. Try again later."
            : "AI suggestions are unavailable right now. Try again later.",
        };
      }
      if (error.name === "FunctionsFetchError") {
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
        setRemainingToday(0);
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

    const serverRemaining = typeof payload.remainingToday === "number" ? payload.remainingToday : undefined;
    if (typeof serverRemaining === "number") {
      setRemainingToday(serverRemaining);
    }

    return {
      ok: true,
      envelope: {
        data: validated,
        remainingToday: serverRemaining,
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
