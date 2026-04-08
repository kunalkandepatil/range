export const BOT_PLAYER_ID = "00000000-0000-0000-0000-000000000000";

export function isBotPlayerId(playerId: string | null | undefined): boolean {
  return !!playerId && playerId === BOT_PLAYER_ID;
}

export function randomIntInclusive(min: number, max: number): number {
  const lo = Math.ceil(min);
  const hi = Math.floor(max);
  if (hi < lo) return lo;

  // Use crypto for stable distribution (browser + modern runtimes).
  const span = hi - lo + 1;
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return lo + (buf[0] % span);
}

export function randomSecretValue(): number {
  return randomIntInclusive(1, 100);
}
