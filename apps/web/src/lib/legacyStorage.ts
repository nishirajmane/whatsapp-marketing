/**
 * One-time localStorage migrations from the pre-rename storage keys, so existing
 * sessions and preferences survive the rebrand. Safe to delete once all users have
 * opened the app since the rename.
 */
export function migrateLegacyKeys(oldPrefix: string, newPrefix: string) {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && k.startsWith(oldPrefix)) keys.push(k)
    }
    for (const k of keys) {
      const next = newPrefix + k.slice(oldPrefix.length)
      const value = localStorage.getItem(k)
      if (value !== null && localStorage.getItem(next) === null) localStorage.setItem(next, value)
      localStorage.removeItem(k)
    }
  } catch {
    /* storage blocked */
  }
}
