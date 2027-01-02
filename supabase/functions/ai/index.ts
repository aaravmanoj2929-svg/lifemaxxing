// Supabase Edge Function: single server entry point for all LifeMaxxing AI requests.
// Server secrets required:
//   - LOVABLE_API_KEY (managed automatically; all requests go through Lovable's AI Gateway)
//   - AI_MODEL (optional model override; optional image-capable override via AI_IMAGE_MODEL)
//   - AI_ENABLED ("false" turns all AI endpoints off cleanly)
//   - AI_QUOTA_REDIS_URL and AI_QUOTA_REDIS_TOKEN (Upstash Redis REST endpoint and token)
//   - ALLOWED_ORIGIN (optional exact web origin for CORS; never wildcard with credentials)
//
// Privacy & cost guarantees:
//   - Verifies signed-in Supabase user from Authorization Bearer JWT.
//   - Never logs prompts or user content.
//   - Limits input to 2,000 chars and output to 600 tokens.
//   - Enforces 10 requests per user per UTC day using a shared atomic counter.
//   - Stops immediately on signs of immediate danger before calling the model.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { payloadSafetyText, readBoundedJson, validatePayload } from "./request.ts";
import { consumeSharedQuota, refundSharedQuota } from "./quota.ts";

const MAX_OUTPUT_TOKENS = 600;
const DAILY_LIMIT = 10;
const PRACTICE_MAX_TURNS = 5;
const TEACH_BACK_MAX_QUESTIONS = 3;

const SAFETY_MESSAGE =
  "I can't help with this right now. If you might be in immediate danger, please contact your local emergency services or reach out to a trusted person right away.";

const DANGER_PATTERNS: RegExp[] = [
  /\b(kill|hurt|harm|end)\s+(myself|my life)\b/i,
  /\bsuicid(e|al)\b/i,
  /\bself[- ]?harm\b/i,
  /\bwant to die\b/i,
  /\bno reason to live\b/i,
  /\boverdose\b/i,
  /\bimmediate danger\b/i,
];

function corsHeaders(req: Request): Record<string, string> {
  const allowed = Deno.env.get("ALLOWED_ORIGIN");
  const origin = req.headers.get("Origin");
  // No cookies are used (Bearer token only), so "*" is safe when no exact origin is configured.
  const matchedOrigin = allowed && origin === allowed ? origin : (allowed ?? "*");
  return {
    ...(matchedOrigin ? { "Access-Control-Allow-Origin": matchedOrigin, Vary: "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanText(value: unknown, maxLen = 280): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  if (!t || t.length > maxLen) return null;
  return t;
}

function cleanMinutes(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const n = Math.round(value);
  return n >= 1 && n <= 180 ? n : null;
}

function isDateKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function detectDanger(text: string): boolean {
  return DANGER_PATTERNS.some((re) => re.test(text));
}

function buildSystemPrompt(feature: string): string {
  const safety =
    "Return ONLY valid JSON with no markdown fences or extra text. Never give medical diagnoses, therapy, or diet plans. Stay practical, calm, and concise.";
  switch (feature) {
    case "goal-to-chapter":
      return `${safety} Turn the user's goal into an editable chapter plan matching: {"title": string, "steps": [{"text": string, "minutes": number}]}. Use 3 to 10 concrete small steps (1-60 min each).`;
    case "unstick":
      return `${safety} Help an overwhelmed user pick one tiny next step while keeping already-started tasks untouched. Return: {"summary": string, "suggestion": "smaller-step"|"lighter-day", "smallerStep": {"text": string, "minutes": number}, "keepStarted": string[]}.`;
    case "brain-dump":
      return `${safety} Sort the brain dump into: {"now": [{"text": string, "minutes": number}], "later": string[], "letGo": string[]}. Keep items short and concrete.`;
    case "teach-back":
      return `${safety} Ask up to ${TEACH_BACK_MAX_QUESTIONS} short recall questions and point out likely gaps. Return: {"questions": string[], "gaps": string[], "summary": string, "suggestedConfidence": "not_yet"|"shaky"|"confident", "disclaimer": "Feedback may be wrong. You decide whether to mark this topic Shaky."}.`;
    case "practice-room":
      return `${safety} Role-play one short turn of a speech or interview practice. Stop at turn ${PRACTICE_MAX_TURNS} and return exactly one strength and one improvement. Return: {"turn": number, "done": boolean, "reply": string, "strength"?: string, "improvement"?: string}.`;
    case "photo-to-plan":
      return `${safety} Extract editable exam/timetable dates and topics from the image. Return: {"subject": string, "dates": [{"title": string, "date": "YYYY-MM-DD", "topics": string[]}]}.`;
    case "snap-to-tasks":
      return `${safety} Read tasks from a whiteboard, sticky notes, desk pad, or handwritten list in the image. Return: {"title": string, "tasks": [{"text": string, "minutes": number, "area"?: string}]}. Include 1 to 12 concise actionable tasks (1-180 min each).`;
    case "room-reset":
      return `${safety} Look calmly and without judgment at the cluttered room or desk in the image. Return: {"summary": string, "starterStep": {"text": string, "minutes": number}, "steps": [{"text": string, "minutes": number, "impact": "quick-win"|"visual-impact"}]}. Keep starterStep 2-5 min and provide 1 to 8 concrete tidy steps (1-15 min each).`;
    default:
      return safety;
  }
}

function validateOutput(feature: string, raw: unknown): unknown | null {
  if (!isRecord(raw)) return null;
  switch (feature) {
    case "goal-to-chapter": {
      const title = cleanText(raw.title, 120);
      if (!title || !Array.isArray(raw.steps) || !raw.steps.length || raw.steps.length > 20)
        return null;
      const steps = [];
      for (const s of raw.steps) {
        if (!isRecord(s)) return null;
        const text = cleanText(s.text, 200);
        const minutes = cleanMinutes(s.minutes);
        if (!text || !minutes) return null;
        steps.push({ text, minutes });
      }
      return { title, steps };
    }
    case "unstick": {
      const summary = cleanText(raw.summary, 280);
      if (!summary || (raw.suggestion !== "smaller-step" && raw.suggestion !== "lighter-day"))
        return null;
      if (!isRecord(raw.smallerStep)) return null;
      const text = cleanText(raw.smallerStep.text, 200);
      const minutes = cleanMinutes(raw.smallerStep.minutes);
      if (!text || !minutes || !Array.isArray(raw.keepStarted)) return null;
      const keepStarted = raw.keepStarted
        .slice(0, 12)
        .map((k) => cleanText(k, 120))
        .filter((k): k is string => Boolean(k));
      return { summary, suggestion: raw.suggestion, smallerStep: { text, minutes }, keepStarted };
    }
    case "brain-dump": {
      if (!Array.isArray(raw.now) || !Array.isArray(raw.later) || !Array.isArray(raw.letGo))
        return null;
      const now = [];
      for (const item of raw.now.slice(0, 10)) {
        if (!isRecord(item)) return null;
        const text = cleanText(item.text, 160);
        const minutes = cleanMinutes(item.minutes);
        if (!text || !minutes) return null;
        now.push({ text, minutes });
      }
      const later = raw.later
        .slice(0, 12)
        .map((x) => cleanText(x, 160))
        .filter((x): x is string => Boolean(x));
      const letGo = raw.letGo
        .slice(0, 12)
        .map((x) => cleanText(x, 160))
        .filter((x): x is string => Boolean(x));
      return now.length || later.length || letGo.length ? { now, later, letGo } : null;
    }
    case "teach-back": {
      const summary = cleanText(raw.summary, 320);
      const conf = raw.suggestedConfidence;
      if (!summary || (conf !== "not_yet" && conf !== "shaky" && conf !== "confident")) return null;
      if (!Array.isArray(raw.questions) || !Array.isArray(raw.gaps)) return null;
      const questions = raw.questions
        .slice(0, TEACH_BACK_MAX_QUESTIONS)
        .map((q) => cleanText(q, 220))
        .filter((q): q is string => Boolean(q));
      const gaps = raw.gaps
        .slice(0, 6)
        .map((g) => cleanText(g, 200))
        .filter((g): g is string => Boolean(g));
      return {
        questions,
        gaps,
        summary,
        suggestedConfidence: conf,
        disclaimer: "Feedback may be wrong. You decide whether to mark this topic Shaky.",
      };
    }
    case "practice-room": {
      if (
        typeof raw.turn !== "number" ||
        !Number.isInteger(raw.turn) ||
        raw.turn < 1 ||
        raw.turn > PRACTICE_MAX_TURNS
      ) {
        return null;
      }
      const reply = cleanText(raw.reply, 400);
      if (!reply || typeof raw.done !== "boolean") return null;
      const done = raw.done || raw.turn >= PRACTICE_MAX_TURNS;
      const strength = done ? cleanText(raw.strength, 240) : null;
      const improvement = done ? cleanText(raw.improvement, 240) : null;
      if (done && (!strength || !improvement)) return null;
      return { turn: raw.turn, done, reply, ...(done ? { strength, improvement } : {}) };
    }
    case "photo-to-plan": {
      const subject = cleanText(raw.subject, 120);
      if (!subject || !Array.isArray(raw.dates) || !raw.dates.length || raw.dates.length > 20)
        return null;
      const dates = [];
      for (const item of raw.dates) {
        if (!isRecord(item)) return null;
        const title = cleanText(item.title, 120);
        if (!title || !isDateKey(item.date) || !Array.isArray(item.topics)) return null;
        const topics = item.topics
          .slice(0, 15)
          .map((t) => cleanText(t, 120))
          .filter((t): t is string => Boolean(t));
        dates.push({ title, date: item.date, topics });
      }
      return { subject, dates };
    }
    case "snap-to-tasks": {
      const title = cleanText(raw.title, 120);
      if (!title || !Array.isArray(raw.tasks) || !raw.tasks.length || raw.tasks.length > 12)
        return null;
      const tasks = [];
      for (const item of raw.tasks) {
        if (!isRecord(item)) return null;
        const text = cleanText(item.text, 180);
        const minutes = cleanMinutes(item.minutes);
        if (!text || !minutes) return null;
        const area = typeof item.area === "string" ? cleanText(item.area, 40) : null;
        tasks.push(area ? { text, minutes, area } : { text, minutes });
      }
      return { title, tasks };
    }
    case "room-reset": {
      const summary = cleanText(raw.summary, 280);
      if (!summary || !isRecord(raw.starterStep)) return null;
      const starterText = cleanText(raw.starterStep.text, 180);
      const starterMinutes = cleanMinutes(raw.starterStep.minutes);
      if (!starterText || !starterMinutes || !Array.isArray(raw.steps) || !raw.steps.length || raw.steps.length > 8)
        return null;
      const steps = [];
      for (const item of raw.steps) {
        if (!isRecord(item)) return null;
        const text = cleanText(item.text, 180);
        const minutes = cleanMinutes(item.minutes);
        const impact = item.impact;
        if (!text || !minutes || (impact !== "quick-win" && impact !== "visual-impact"))
          return null;
        steps.push({ text, minutes, impact });
      }
      return { summary, starterStep: { text: starterText, minutes: Math.min(15, starterMinutes) }, steps };
    }
    default:
      return null;
  }
}

Deno.serve(async (req: Request) => {
  const headers = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405, headers);

  if (Deno.env.get("AI_ENABLED") === "false") {
    return json({ error: "ai_disabled" }, 503, headers);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ error: "unauthorized" }, 401, headers);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnon) {
    return json({ error: "server_misconfigured" }, 503, headers);
  }

  const userClient = createClient(supabaseUrl, supabaseAnon, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) {
    return json({ error: "unauthorized" }, 401, headers);
  }

  let rawBody: unknown;
  try {
    rawBody = await readBoundedJson(req);
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "body_too_large";
    return json(
      { error: tooLarge ? "body_too_large" : "invalid_json" },
      tooLarge ? 413 : 400,
      headers,
    );
  }
  const body = validatePayload(rawBody);
  if (!body) return json({ error: "invalid_body" }, 400, headers);

  // Check every accepted text field, including task lists and practice history.
  if (detectDanger(payloadSafetyText(body))) {
    return json({ safety: true, message: SAFETY_MESSAGE }, 200, headers);
  }

  // The gateway key stays on the server. Check configuration before charging quota.
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  const textModel = Deno.env.get("AI_MODEL") ?? "openai/gpt-6.1-sol";
  const isVisionFeature =
    body.feature === "photo-to-plan" ||
    body.feature === "snap-to-tasks" ||
    body.feature === "room-reset";
  const model = isVisionFeature ? (Deno.env.get("AI_IMAGE_MODEL") ?? textModel) : textModel;
  const endpoint = "https://ai.gateway.lovable.dev/v1/chat/completions";
  if (!apiKey || !model) return json({ error: "ai_disabled" }, 503, headers);

  const quotaDay = todayUtc();
  const quotaUrl = Deno.env.get("AI_QUOTA_REDIS_URL");
  const quotaToken = Deno.env.get("AI_QUOTA_REDIS_TOKEN");
  const quota = await consumeSharedQuota(
    authData.user.id,
    quotaDay,
    DAILY_LIMIT,
    quotaUrl,
    quotaToken,
  );
  // Fail closed if the shared limiter is unavailable.
  if (!quota) return json({ error: "quota_unavailable" }, 503, headers);
  if (!quota.allowed) return json({ error: "limit_reached", remainingToday: 0 }, 429, headers);

  const refundOnFailure = () =>
    refundSharedQuota(authData.user.id, quotaDay, quotaUrl, quotaToken).catch(() => false);

  const feature = String(body.feature);
  const visionDefaultPrompt =
    feature === "room-reset"
      ? "Suggest a calm 2-minute starter step and short tidy checklist for this space."
      : feature === "snap-to-tasks"
        ? "Extract concrete, editable tasks from this board, desk, or list."
        : "Extract dates and topics.";
  const userContent = isVisionFeature
    ? [
        {
          type: "text",
          text:
            typeof body.note === "string" && body.note.trim()
              ? body.note.trim()
              : visionDefaultPrompt,
        },
        {
          type: "image_url",
          image_url: { url: `data:${String(body.mimeType)};base64,${String(body.imageBase64)}` },
        },
      ]
    : JSON.stringify(body);

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(endpoint, {
      method: "POST",
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: MAX_OUTPUT_TOKENS,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: buildSystemPrompt(feature) },
          { role: "user", content: userContent },
        ],
      }),
    });
  } catch {
    await refundOnFailure();
    return json({ error: "upstream_failed", refunded: true }, 502, headers);
  }

  if (!upstreamRes.ok) {
    await refundOnFailure();
    return json({ error: "upstream_failed", refunded: true }, 502, headers);
  }

  let parsedRaw: unknown;
  try {
    const completion = (await upstreamRes.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = completion.choices?.[0]?.message?.content;
    if (!content) {
      await refundOnFailure();
      return json({ error: "invalid_output", refunded: true }, 502, headers);
    }
    parsedRaw = JSON.parse(content);
  } catch {
    await refundOnFailure();
    return json({ error: "invalid_output", refunded: true }, 502, headers);
  }

  const validated = validateOutput(feature, parsedRaw);
  if (!validated) {
    await refundOnFailure();
    return json({ error: "invalid_output", refunded: true }, 502, headers);
  }

  return json({ data: validated, remainingToday: quota.remaining }, 200, headers);
});
