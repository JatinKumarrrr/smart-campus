// localStorage can be missing or throw (private windows, blocked site data), so every
// access is wrapped. These helpers are for small per-browser preferences only.

export function readStored(key, fallback, allowed) {
  try {
    const value = window.localStorage.getItem(key);
    if (value === null) return fallback;
    if (allowed && !allowed.includes(value)) return fallback;
    return value;
  } catch {
    return fallback;
  }
}

export function writeStored(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore: the preference simply will not be remembered.
  }
}
