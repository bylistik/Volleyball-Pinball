export function readStored(key, fallback, store) {
  try {
    const storage = store ?? globalThis.localStorage;
    return storage?.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
export function writeStored(key, value, store) {
  try {
    const storage = store ?? globalThis.localStorage;
    storage?.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}
