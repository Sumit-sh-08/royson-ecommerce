// Persistent serverless rate limiting for the contact endpoint via Upstash
// Redis REST. In production, missing or failing storage fails closed (503).
// In local development only, an in-memory store is used when Upstash is not
// configured so the form can be exercised without external credentials.
import "server-only";

export type RateLimitOutcome =
  | { allowed: true }
  | { allowed: false; reason: "limited"; retryAfterSec: number }
  | { allowed: false; reason: "unavailable" };

type UpstashConfig = { url: string; token: string };

function getUpstashConfig(): UpstashConfig | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const token = (process.env.UPSTASH_REDIS_REST_TOKEN || "").trim();
  if (!url || !token) return null;
  try {
    const parsed = new URL(url);
    const isLocal =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && isLocal)) {
      return null;
    }
    return { url: parsed.origin, token };
  } catch {
    return null;
  }
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Whether the limiter can operate right now (persistent or dev memory). */
export function isContactRateLimitReady(): boolean {
  return Boolean(getUpstashConfig()) || !isProduction();
}

type MemoryEntry = { count: number; resetAt: number };
const MEMORY_KEY = Symbol.for("royson.contact.rateLimit.memory");

function memoryStore(): Map<string, MemoryEntry> {
  const holder = globalThis as unknown as Record<
    symbol,
    Map<string, MemoryEntry> | undefined
  >;
  let store = holder[MEMORY_KEY];
  if (!store) {
    store = new Map();
    holder[MEMORY_KEY] = store;
  }
  return store;
}

function memoryConsume(
  key: string,
  limit: number,
  windowSec: number,
): RateLimitOutcome {
  const now = Date.now();
  const store = memoryStore();
  if (store.size > 2000) {
    for (const [k, entry] of store) {
      if (entry.resetAt <= now) store.delete(k);
    }
  }
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { allowed: true };
  }
  existing.count += 1;
  if (existing.count > limit) {
    return {
      allowed: false,
      reason: "limited",
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

const INCR_SCRIPT =
  "local c = redis.call('INCR', KEYS[1]); if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return c";

async function upstashConsume(
  cfg: UpstashConfig,
  key: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitOutcome> {
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["EVAL", INCR_SCRIPT, "1", key, String(windowSec)],
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return { allowed: false, reason: "unavailable" };
    const json: unknown = await res.json();
    const result = Array.isArray(json)
      ? (json[0] as { result?: unknown; error?: unknown } | undefined)?.result
      : undefined;
    const count = Number(result);
    if (!Number.isFinite(count)) return { allowed: false, reason: "unavailable" };
    if (count > limit) {
      return { allowed: false, reason: "limited", retryAfterSec: windowSec };
    }
    return { allowed: true };
  } catch {
    return { allowed: false, reason: "unavailable" };
  }
}

export async function consumeContactRateLimit(input: {
  scope: "ip" | "email";
  identifierHash: string;
  limit: number;
  windowSec: number;
}): Promise<RateLimitOutcome> {
  const key = `royson:contact:${input.scope}:${input.identifierHash}`;
  const upstash = getUpstashConfig();
  if (upstash) {
    return upstashConsume(upstash, key, input.limit, input.windowSec);
  }
  if (isProduction()) {
    return { allowed: false, reason: "unavailable" };
  }
  return memoryConsume(key, input.limit, input.windowSec);
}
