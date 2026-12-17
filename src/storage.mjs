export function readStored(key, fallback, store=globalThis.localStorage) {
  try { return store?.getItem(key) ?? fallback; } catch { return fallback; }
}
export function writeStored(key, value, store=globalThis.localStorage) {
  try { store?.setItem(key, String(value)); return true; } catch { return false; }
}
