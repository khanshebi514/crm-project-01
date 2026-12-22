// In-memory sliding-window rate limiter (bug #2 fix, 16 Dec 2026).
//
// LIMITATION (honest): state lives in this server process. On
// serverless hosting (Vercel) each instance has its own counters, so
// this slows brute force / abuse but is not a hard global limit.
// For a hard limit, move the counters to Redis/Upstash or the DB.
// It needs no schema change and no extra service, so it ships now.

const buckets = new Map();

const MAX_BUCKETS = 10000;

export function getClientIp(request) {
  const forwarded = request?.headers?.get?.("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return (
    request?.headers?.get?.("x-real-ip") ||
    request?.headers?.get?.("cf-connecting-ip") ||
    "unknown"
  );
}

/**
 * Returns { allowed, retryAfterSeconds, remaining }.
 * `key` should already include route + ip (+ identifier where apt).
 */
export function checkRateLimit(key, { limit, windowMs }, now = Date.now()) {
  const cutoff = now - windowMs;
  let hits = (buckets.get(key) || []).filter((t) => t > cutoff);

  if (hits.length >= limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((hits[0] + windowMs - now) / 1000),
    );
    buckets.set(key, hits);
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  hits.push(now);

  if (buckets.size >= MAX_BUCKETS && !buckets.has(key)) {
    // Bound memory: drop the oldest bucket.
    buckets.delete(buckets.keys().next().value);
  }
  buckets.set(key, hits);

  return { allowed: true, retryAfterSeconds: 0, remaining: limit - hits.length };
}

export function rateLimitResponse(result, message) {
  return Response.json(
    {
      success: false,
      message:
        message ||
        `Too many attempts. Please try again in ${result.retryAfterSeconds} seconds.`,
    },
    {
      status: 429,
      headers: { "Retry-After": String(result.retryAfterSeconds) },
    },
  );
}

// Test/verify helper only.
export function _resetRateLimits() {
  buckets.clear();
}
