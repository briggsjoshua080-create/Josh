import type { Store } from "../../server/account";

/** In-memory stand-in for the Upstash client, with the same JSON round-trip. */
export function memoryStore(): Store & { dump: Map<string, unknown> } {
  const kv = new Map<string, unknown>();
  const clone = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  return {
    dump: kv,
    async get<T>(key: string) {
      return (kv.has(key) ? clone(kv.get(key)) : null) as T | null;
    },
    async set(key, value) {
      kv.set(key, clone(value));
      return "OK";
    },
    async del(...keys) {
      for (const k of keys) kv.delete(k);
      return keys.length;
    },
    async incr(key) {
      const n = ((kv.get(key) as number) ?? 0) + 1;
      kv.set(key, n);
      return n;
    },
    async expire() {
      return 1;
    },
    async hgetall<T extends Record<string, unknown>>(key: string) {
      const h = kv.get(key) as Record<string, unknown> | undefined;
      return (h ? clone(h) : null) as T | null;
    },
    async hmget<T extends Record<string, unknown>>(key: string, ...fields: string[]) {
      const h = (kv.get(key) as Record<string, unknown>) ?? {};
      const out: Record<string, unknown> = {};
      for (const f of fields) out[f] = f in h ? clone(h[f]) : null;
      return out as T;
    },
    async hset(key, values) {
      const h = (kv.get(key) as Record<string, unknown>) ?? {};
      kv.set(key, { ...h, ...clone(values) });
      return Object.keys(values).length;
    },
  };
}
