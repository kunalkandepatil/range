import type { Feedback, Turn } from "@/lib/types";

export function clampGuess(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(100, Math.max(1, Math.trunc(n)));
}

export function otherTurn(turn: Turn): Turn {
  return turn === "p1" ? "p2" : "p1";
}

export function validateFeedback(args: {
  secret: number;
  guess: number;
  feedback: Feedback;
}): { ok: true } | { ok: false; error: string } {
  const { secret, guess, feedback } = args;

  if (feedback === "higher") {
    if (secret > guess) return { ok: true };
    return { ok: false, error: "Cheat detected: secret is not higher." };
  }

  if (feedback === "lower") {
    if (secret < guess) return { ok: true };
    return { ok: false, error: "Cheat detected: secret is not lower." };
  }

  if (secret === guess) return { ok: true };
  return { ok: false, error: "Cheat detected: secret is not correct." };
}
