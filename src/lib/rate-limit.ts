import "server-only";
import { env } from "@/lib/env";

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
};

type Bucket = { count: number; resetAt: number };

const globalForLimiter = globalThis as unknown as {
  __rateLimitBuckets?: Map<string, Bucket>;
};

const buckets = (globalForLimiter.__rateLimitBuckets ??= new Map<string, Bucket>());

function memoryLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, bucket);
    return { ok: true, remaining: limit - 1, resetAt: bucket.resetAt, limit };
  }

  existing.count += 1;

  // Limpieza oportunista para no crecer sin límite.
  if (buckets.size > 5_000) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  return {
    ok: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
    limit,
  };
}

async function upstashLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult | null> {
  if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) return null;

  const url = `${env.UPSTASH_REDIS_REST_URL}/pipeline`;
  const body = [
    ["INCR", key],
    ["PEXPIRE", key, String(windowMs), "NX"],
    ["PTTL", key],
  ];

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    if (!response.ok) return null;
    const json = (await response.json()) as Array<{ result: number }>;
    const count = Number(json[0]?.result ?? 1);
    const ttl = Number(json[2]?.result ?? windowMs);
    return {
      ok: count <= limit,
      remaining: Math.max(0, limit - count),
      resetAt: Date.now() + Math.max(0, ttl),
      limit,
    };
  } catch {
    return null;
  }
}

/**
 * Rate limiting de ventana fija. Usa Upstash si está configurado (producción
 * multi-instancia) y cae a memoria en desarrollo.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const namespaced = `ratelimit:${key}`;
  const remote = await upstashLimit(namespaced, limit, windowMs);
  return remote ?? memoryLimit(namespaced, limit, windowMs);
}

export async function enforceRateLimit(key: string, limit: number, windowMs: number) {
  const result = await checkRateLimit(key, limit, windowMs);
  if (!result.ok) {
    const seconds = Math.ceil((result.resetAt - Date.now()) / 1000);
    const { AppError, ErrorCodes } = await import("@/lib/errors");
    throw new AppError(
      ErrorCodes.RATE_LIMITED,
      `Demasiados intentos. Probá de nuevo en ${seconds} segundos.`,
      429,
      { retryAfter: seconds },
    );
  }
  return result;
}
