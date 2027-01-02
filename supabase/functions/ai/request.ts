// Validate the complete payload before passing any user data to the gateway.
export const MAX_BODY_BYTES = 2_100_000;
const MAX_TEXT = 2000;
const MAX_IMAGE = 2_000_000;

type RecordValue = Record<string, unknown> & {
  feature?: unknown;
  goal?: unknown;
  answers?: unknown;
  blocker?: unknown;
  minutesAvailable?: unknown;
  currentTasks?: unknown;
  startedTasks?: unknown;
  text?: unknown;
  topic?: unknown;
  explanation?: unknown;
  scenario?: unknown;
  prompt?: unknown;
  turn?: unknown;
  history?: unknown;
  role?: unknown;
  imageBase64?: unknown;
  mimeType?: unknown;
  note?: unknown;
};
const record = (x: unknown): x is RecordValue =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/** Read a bounded stream even when Content-Length is missing or inaccurate. */
export async function readBoundedJson(req: Request): Promise<unknown> {
  const length = Number(req.headers.get("content-length"));
  if (length > MAX_BODY_BYTES) throw new Error("body_too_large");
  if (!req.body) throw new Error("invalid_json");
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new Error("body_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new Error("invalid_json");
  }
}

const allowedFields: Record<string, string[]> = {
  "goal-to-chapter": ["goal", "answers"],
  unstick: ["blocker", "minutesAvailable", "currentTasks", "startedTasks"],
  "brain-dump": ["text"],
  "teach-back": ["topic", "explanation"],
  "practice-room": ["scenario", "prompt", "turn", "history"],
  "photo-to-plan": ["imageBase64", "mimeType", "note"],
  "snap-to-tasks": ["imageBase64", "mimeType", "note"],
  "room-reset": ["imageBase64", "mimeType", "note"],
};

export function validatePayload(input: unknown): RecordValue | null {
  if (!record(input) || typeof input.feature !== "string") return null;
  const fields = Object.hasOwn(allowedFields, input.feature)
    ? allowedFields[input.feature]
    : undefined;
  if (!fields || Object.keys(input).some((key) => key !== "feature" && !fields.includes(key)))
    return null;
  let textLength = 0;
  const text = (v: unknown, optional = false): boolean => {
    if (optional && v === undefined) return true;
    if (typeof v !== "string" || (!optional && !v.trim())) return false;
    textLength += v.length;
    return textLength <= MAX_TEXT;
  };
  const list = (v: unknown, optional = false): boolean =>
    (optional && v === undefined) ||
    (Array.isArray(v) && v.length <= 30 && v.every((item) => text(item)));
  let valid = false;
  switch (input.feature) {
    case "goal-to-chapter":
      valid = text(input.goal) && list(input.answers, true);
      break;
    case "unstick":
      valid =
        text(input.blocker) &&
        Number.isInteger(input.minutesAvailable) &&
        Number(input.minutesAvailable) > 0 &&
        Number(input.minutesAvailable) <= 1440 &&
        list(input.currentTasks) &&
        list(input.startedTasks);
      break;
    case "brain-dump":
      valid = text(input.text);
      break;
    case "teach-back":
      valid = text(input.topic) && text(input.explanation);
      break;
    case "practice-room":
      valid =
        (input.scenario === "speech" || input.scenario === "interview") &&
        text(input.prompt) &&
        Number.isInteger(input.turn) &&
        Number(input.turn) >= 1 &&
        Number(input.turn) <= 5 &&
        Array.isArray(input.history) &&
        input.history.length <= 10 &&
        input.history.every(
          (item) =>
            record(item) &&
            Object.keys(item).every((k) => k === "role" || k === "text") &&
            (item.role === "user" || item.role === "assistant") &&
            text(item.text),
        );
      break;
    case "photo-to-plan":
    case "snap-to-tasks":
    case "room-reset":
      valid =
        typeof input.imageBase64 === "string" &&
        input.imageBase64.length > 0 &&
        input.imageBase64.length <= MAX_IMAGE &&
        input.imageBase64.length % 4 === 0 &&
        /^[A-Za-z0-9+/]+={0,2}$/.test(input.imageBase64) &&
        (input.mimeType === "image/jpeg" || input.mimeType === "image/png") &&
        text(input.note, true);
      break;
  }
  return valid ? input : null;
}

/** Read actual text (including newlines) from the validated, bounded payload. */
export function payloadSafetyText(payload: RecordValue): string {
  const { imageBase64: _image, ...fields } = payload;
  const parts: string[] = [];
  const collect = (value: unknown): void => {
    if (typeof value === "string") parts.push(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (record(value)) Object.values(value).forEach(collect);
  };
  Object.values(fields).forEach(collect);
  return parts.join(" ");
}
