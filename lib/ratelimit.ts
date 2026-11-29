import "server-only";
// In-memory sliding window. For multi-instance production use Upstash/Redis.
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now(); const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return false; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) hits.forEach((v, k) => { if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k); });
  return true;
}
