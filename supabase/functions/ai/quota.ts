// An atomic shared counter. The REST endpoint and token are server-side secrets.
const SCRIPT = `
local n = tonumber(redis.call("GET", KEYS[1]) or "0")
if n >= tonumber(ARGV[1]) then return -1 end
n = redis.call("INCR", KEYS[1])
if n == 1 then redis.call("EXPIRE", KEYS[1], ARGV[2]) end
return n
`;

const RESERVE_SCRIPT = `
if redis.call("EXISTS", KEYS[2]) == 1 then return -2 end
local n = tonumber(redis.call("GET", KEYS[1]) or "0")
if n >= tonumber(ARGV[1]) then return -1 end
n = redis.call("INCR", KEYS[1])
if n == 1 then redis.call("EXPIRE", KEYS[1], ARGV[2]) end
redis.call("SET", KEYS[2], "1", "EX", ARGV[2])
return n
`;

const REFUND_SCRIPT = `
if redis.call("DEL", KEYS[2]) == 0 then return 0 end
local n = tonumber(redis.call("GET", KEYS[1]) or "0")
if n > 0 then redis.call("DECR", KEYS[1]) end
return 1
`;

async function quotaKey(userId: string, day: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`lifemaxxing:${userId}`),
  );
  const id = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
  return `lifemaxxing:ai:${day}:${id}`;
}

// Hash the original counter key in Redis Cluster without changing existing counters.
const reservationKey = (key: string, id: string) => `{${key}}:reservation:${id}`;

export async function consumeSharedQuota(
  userId: string,
  day: string,
  limit: number,
  url: string | undefined,
  token: string | undefined,
  fetcher: typeof fetch = fetch,
  reservationId?: string,
): Promise<{ allowed: boolean; remaining: number } | null> {
  if (!url || !token) return null;
  try {
    const endpoint = new URL(url);
    if (endpoint.protocol !== "https:") return null;
    const key = await quotaKey(userId, day);
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(
        reservationId
          ? [
              "EVAL",
              RESERVE_SCRIPT,
              "2",
              key,
              reservationKey(key, reservationId),
              String(limit),
              "172800",
            ]
          : ["EVAL", SCRIPT, "1", key, String(limit), "172800"],
      ),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const result = (await response.json()) as { result?: unknown; error?: unknown };
    if (result.error || typeof result.result !== "number" || !Number.isInteger(result.result))
      return null;
    if (result.result === -1) return { allowed: false, remaining: 0 };
    if (result.result < 1 || result.result > limit) return null;
    return { allowed: true, remaining: limit - result.result };
  } catch {
    return null;
  }
}

/** Release a reservation once if the gateway did not return a usable result. */
export async function refundSharedQuota(
  userId: string,
  day: string,
  reservationId: string,
  url: string | undefined,
  token: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (!url || !token) return false;
  try {
    const endpoint = new URL(url);
    if (endpoint.protocol !== "https:") return false;
    const key = await quotaKey(userId, day);
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", REFUND_SCRIPT, "2", key, reservationKey(key, reservationId)]),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = (await response.json()) as { result?: unknown };
    return result.result === 1 || result.result === 0;
  } catch {
    return false;
  }
}
