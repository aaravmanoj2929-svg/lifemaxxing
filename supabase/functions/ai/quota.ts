// An atomic shared counter. The REST endpoint and token are server-side secrets.
const SCRIPT = `
local n = tonumber(redis.call("GET", KEYS[1]) or "0")
if n >= tonumber(ARGV[1]) then return -1 end
n = redis.call("INCR", KEYS[1])
if n == 1 then redis.call("EXPIRE", KEYS[1], ARGV[2]) end
return n
`;

export async function consumeSharedQuota(
  userId: string,
  day: string,
  limit: number,
  url: string | undefined,
  token: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<{ allowed: boolean; remaining: number } | null> {
  if (!url || !token) return null;
  try {
    const endpoint = new URL(url);
    if (endpoint.protocol !== "https:") return null;
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`lifemaxxing:${userId}`),
    );
    const id = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const key = `lifemaxxing:ai:${day}:${id}`;
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(["EVAL", SCRIPT, "1", key, String(limit), "172800"]),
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
