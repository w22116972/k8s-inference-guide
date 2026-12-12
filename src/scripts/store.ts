// Tiny namespaced localStorage wrapper (fails soft when storage is unavailable).
const NS = 'aig:';
export const store = {
  get<T>(key: string, fallback: T): T {
    try { const v = localStorage.getItem(NS + key); return v === null ? fallback : (JSON.parse(v) as T); } catch { return fallback; }
  },
  set(key: string, value: unknown, raw = false) {
    try { localStorage.setItem(NS + key, raw && typeof value === 'string' ? value : JSON.stringify(value)); } catch { /* ignore */ }
  },
  remove(key: string) { try { localStorage.removeItem(NS + key); } catch { /* ignore */ } },
};
