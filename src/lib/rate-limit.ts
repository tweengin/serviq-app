import { NextResponse } from "next/server";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Modular store interface so the pilot in-memory sliding window
 * can be swapped with Redis (e.g. Upstash/ioredis) with zero route changes.
 */
export interface RateLimitStore {
  consume(key: string, limit: number, windowMs: number): RateLimitResult;
}

interface BucketState {
  timestamps: number[];
}

const MAX_STORE_KEYS = 10_000;

class InMemorySlidingWindowStore implements RateLimitStore {
  private readonly buckets: Map<string, BucketState>;
  private lastCleanup = 0;

  constructor(buckets: Map<string, BucketState>) {
    this.buckets = buckets;
  }

  private cleanup(now: number, maxWindowMs: number) {
    if (now - this.lastCleanup < 60_000 && this.buckets.size < MAX_STORE_KEYS) {
      return;
    }
    this.lastCleanup = now;
    const cutoff = now - maxWindowMs;
    for (const [key, state] of this.buckets.entries()) {
      const active = state.timestamps.filter((t) => t > cutoff);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        state.timestamps = active;
      }
    }
  }

  consume(key: string, limit: number, windowMs: number): RateLimitResult {
    const now = Date.now();
    this.cleanup(now, Math.max(windowMs, 10 * 60_000));

    const cutoff = now - windowMs;
    const existing = this.buckets.get(key);
    const active = existing
      ? existing.timestamps.filter((t) => t > cutoff)
      : [];

    if (active.length >= limit) {
      const oldest = active[0] ?? now;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + windowMs - now) / 1000)
      );
      this.buckets.set(key, { timestamps: active });
      return {
        allowed: false,
        limit,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    active.push(now);
    this.buckets.set(key, { timestamps: active });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - active.length),
      retryAfterSeconds: 0,
    };
  }
}

const globalForRateLimit = globalThis as unknown as {
  __serviqRateLimitBuckets?: Map<string, BucketState>;
};

const sharedBuckets =
  globalForRateLimit.__serviqRateLimitBuckets ??
  new Map<string, BucketState>();
globalForRateLimit.__serviqRateLimitBuckets = sharedBuckets;

const defaultStore: RateLimitStore = new InMemorySlidingWindowStore(sharedBuckets);

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 128);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 128);
  return "unknown";
}

export function checkRateLimit(
  request: Request,
  options: {
    bucket: string;
    limit: number;
    windowMs: number;
    userId?: string | null;
    store?: RateLimitStore;
  }
): RateLimitResult {
  const ip = getClientIp(request);
  const identity = options.userId ? `u:${options.userId}` : `ip:${ip}`;
  const key = `${options.bucket}:${identity}`;
  const activeStore = options.store ?? defaultStore;
  return activeStore.consume(key, options.limit, options.windowMs);
}

export function createRateLimitResponse(
  result: RateLimitResult,
  message = "Çok fazla istek gönderildi. Lütfen kısa bir süre sonra tekrar deneyin."
) {
  return NextResponse.json(
    {
      error: message,
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}
