import 'server-only';
import type { NextRequest } from 'next/server';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, RateLimitBucket>();

function pruneExpiredBuckets(now: number) {
  if (memoryBuckets.size < 2000) return;
  for (const [k, v] of memoryBuckets.entries()) {
    if (v.resetAt <= now) {
      memoryBuckets.delete(k);
    }
  }
}

export function getClientIp(req: NextRequest | Request): string {
  const headers = req.headers;
  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export interface RateLimitOptions {
  /** Logical namespace, e.g. "portal-pin", "public-booking", "ai-draft" */
  key: string;
  /** Maximum requests allowed within the window */
  limit: number;
  /** Window duration in seconds */
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

/**
 * Rate limiter with optional Upstash Redis REST backend (when UPSTASH_REDIS_REST_URL
 * and UPSTASH_REDIS_REST_TOKEN are set) and a fast sliding-window in-memory fallback.
 */
export async function checkRateLimit(
  req: NextRequest | Request,
  opts: RateLimitOptions
): Promise<RateLimitResult> {
  const ip = getClientIp(req);
  const bucketKey = `rl:${opts.key}:${ip}`;
  const now = Date.now();
  const windowMs = opts.windowSeconds * 1000;

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const pipelineRes = await fetch(`${upstashUrl.replace(/\/+$/, '')}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', bucketKey],
          ['EXPIRE', bucketKey, opts.windowSeconds, 'NX'],
          ['TTL', bucketKey],
        ]),
        cache: 'no-store',
      });

      if (pipelineRes.ok) {
        const results = await pipelineRes.json();
        const count = Number(results?.[0]?.result) || 1;
        const ttl = Math.max(1, Number(results?.[2]?.result) || opts.windowSeconds);
        return {
          allowed: count <= opts.limit,
          remaining: Math.max(0, opts.limit - count),
          resetAt: now + ttl * 1000,
        };
      }
    } catch (err) {
      console.warn('[RateLimit] Upstash unavailable, falling back to memory store:', err);
    }
  }

  pruneExpiredBuckets(now);

  const existing = memoryBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    const fresh: RateLimitBucket = {
      count: 1,
      resetAt: now + windowMs,
    };
    memoryBuckets.set(bucketKey, fresh);
    return {
      allowed: true,
      remaining: Math.max(0, opts.limit - 1),
      resetAt: fresh.resetAt,
    };
  }

  existing.count += 1;
  return {
    allowed: existing.count <= opts.limit,
    remaining: Math.max(0, opts.limit - existing.count),
    resetAt: existing.resetAt,
  };
}
