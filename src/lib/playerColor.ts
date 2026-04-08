const STORAGE_KEY = "range:player_color";

export type PlayerColorKey = "c1" | "c2" | "c3" | "c4" | "c5";

export const PLAYER_COLOR_KEYS: PlayerColorKey[] = ["c1", "c2", "c3", "c4", "c5"];

export function getPlayerColor(): PlayerColorKey | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  if (PLAYER_COLOR_KEYS.includes(raw as PlayerColorKey)) return raw as PlayerColorKey;
  return null;
}

export function getOrInitPlayerColor(): PlayerColorKey {
  const existing = getPlayerColor();
  if (existing) return existing;
  const initial: PlayerColorKey = "c1";
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, initial);
  }
  return initial;
}

export function setPlayerColor(next: PlayerColorKey) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, next);
}

export function cssVarForPlayerColor(key: PlayerColorKey): string {
  return `var(--player-${key})`;
}
