// Fixed-window rate limiter kept in isolate memory: costs no KV writes.
// Best effort only (each Worker isolate has its own counters). For hard limits use
// Cloudflare's Rate Limiting binding or Turnstile; see cost.md.
export function createRateLimiter({ limit, windowMs, maxKeys = 10_000 }) {
  const hits = new Map();
  return function check(key, now = Date.now()) {
    const win = Math.floor(now / windowMs);
    let e = hits.get(key);
    if (!e || e.win !== win) {
      if (hits.size >= maxKeys) hits.clear();
      e = { win, n: 0 };
      hits.set(key, e);
    }
    e.n += 1;
    if (e.n > limit) return { ok: false, retryAfter: Math.ceil(((win + 1) * windowMs - now) / 1000) };
    return { ok: true, remaining: limit - e.n };
  };
}
