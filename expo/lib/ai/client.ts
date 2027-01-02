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

const REQUEST_TIMEOUT_MS = 32_000;
const inFlightFeatures = new Set<AIFeatureId>();

async function readErrorCode(error: unknown): Promise<{ status?: number; code?: string }> {
  if (!error || typeof error !== "object") return {};
  const ctx = (error as { context?: unknown }).context;
  if (!ctx || typeof ctx !== "object") return {};
  const res = ctx as { status?: number; clone?: () => { json?: () => Promise<unknown> }; json?: () => Promise<unknown> };
  const status = typeof res.status === "number" ? res.status : undefined;
  try {
    const target = typeof res.clone === "function" ? res.clone() : res;
    if (typeof target.json === "function") {
      const body = await target.json();
      if (body && typeof body === "object" && "error" in body) {
        return { status, code: String((body as { error?: unknown }).error ?? "") };
      }
    }
  } catch {
    // Ignore non-JSON error bodies.
  }
  return { status };
}

function mapServerErrorCode<F extends AIFeatureId>(code: string, status?: number): AICallResult<F> {
  if (code === "limit_reached" || status === 429) {
    setRemainingToday(0);
    return { ok: false, kind: "limit", message: "You have used today's 10 suggestions. Try again tomorrow." };
  }
  if (code === "unauthorized" || status === 401) {
    return { ok: false, kind: "signedOut", message: "Please sign in again to continue." };
  }
  if (code === "ai_disabled") {
    return { ok: false, kind: "disabled", message: "AI suggestions are turned off right now." };
  }
  if (code === "quota_unavailable" || status === 503) {
    return { ok: false, kind: "error", message: "AI is temporarily busy. Please try again in a moment." };
  }
  if (code === "body_too_large" || status === 413) {
    return {
      ok: false,
      kind: "error",
      message: "That photo is still too large to send. Try moving back slightly or picking another photo.",
    };
  }
  if (code === "invalid_output" || code === "upstream_failed" || status === 502) {
    return {
      ok: false,
      kind: "error",
      message: "The AI couldn't complete that cleanly. Tap Retry — it won't count against today's limit.",
    };
  }
  return { ok: false, kind: "error", message: "That didn't go through. Tap Retry to try again." };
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

  if (inFlightFeatures.has(req.feature)) {
    return { ok: false, kind: "error", message: "Already working on that request. Please wait a moment." };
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

  inFlightFeatures.add(req.feature);
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("request_timeout")), REQUEST_TIMEOUT_MS);
    });
    const { data, error } = await Promise.race([
      supabase.functions.invoke("ai", { body: req }),
      timeoutPromise,
    ]);

    if (error) {
      const { status, code } = await readErrorCode(error);
      if (code || status) return mapServerErrorCode(code ?? "", status);
      const msg = (error.message ?? "").toLowerCase();
      if (msg.includes("429") || msg.includes("limit") || msg.includes("too many")) {
        return mapServerErrorCode("limit_reached", 429);
      }
      if (msg.includes("401") || msg.includes("unauthor")) {
        return mapServerErrorCode("unauthorized", 401);
      }
      if (msg.includes("413")) {
        return mapServerErrorCode("body_too_large", 413);
      }
      if (msg.includes("503") || msg.includes("disabled")) {
        return mapServerErrorCode("ai_disabled", 503);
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
      return mapServerErrorCode(code);
    }

    const payload =
      data && typeof data === "object" && "data" in data
        ? (data as { data: unknown; remainingToday?: number })
        : { data, remainingToday: undefined };

    const validated = parseAIResponse(req.feature, payload.data);
    if (!validated) {
      return mapServerErrorCode("invalid_output", 502);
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
    if (msg.includes("request_timeout")) {
      return {
        ok: false,
        kind: "error",
        message: "That took too long to answer. Check your connection and tap Retry.",
      };
    }
    if (msg.includes("network") || msg.includes("fetch") || msg.includes("offline")) {
      return { ok: false, kind: "offline", message: "You're offline. Everything else still works." };
    }
    return { ok: false, kind: "error", message: "Something went wrong. Tap Retry to try again." };
  } finally {
    if (timer) clearTimeout(timer);
    inFlightFeatures.delete(req.feature);
  }
}
