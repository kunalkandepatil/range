"use client";

import { useEffect, useRef } from "react";
import confetti from "canvas-confetti";

type Props = {
  active: boolean;
  seed: string;
};

function seededUnit(seed: string, index: number): number {
  // Deterministic pseudo-random in [0,1).
  let h = 2166136261;
  const s = `${seed}:${index}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // LCG-ish mix
  h = (h ^ (h >>> 13)) >>> 0;
  return (h % 10000) / 10000;
}

export function Confetti({ active, seed }: Props) {
  const firedRef = useRef<string>("");

  useEffect(() => {
    if (!active) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;

    // Fire once per win event.
    if (firedRef.current === seed) return;
    firedRef.current = seed;

    const u = (i: number) => seededUnit(seed, i);
    const root = window.getComputedStyle(document.documentElement);
    const colors = [
      root.getPropertyValue("--color-orange").trim() || "#FF8800",
      root.getPropertyValue("--color-green").trim() || "#44CD00",
      root.getPropertyValue("--pure-white").trim() || "#FFFFFF",
      root.getPropertyValue("--color-red").trim() || "#FF5053",
      root.getPropertyValue("--color-panel").trim() || "#292992"
    ];

    // Bottom-up arcade burst.
    const base = {
      origin: { x: 0.5, y: 1 },
      colors,
      ticks: 240,
      gravity: 1.15,
      scalar: 1,
      zIndex: 9999
    } as const;

    void confetti({
      ...base,
      particleCount: 140,
      spread: 72,
      startVelocity: 55,
      angle: 90
    });

    // Secondary side pops for extra juice.
    setTimeout(() => {
      void confetti({
        ...base,
        particleCount: 80,
        spread: 90,
        startVelocity: 50,
        angle: 88,
        origin: { x: 0.28 + 0.04 * (u(11) - 0.5), y: 1 }
      });
      void confetti({
        ...base,
        particleCount: 80,
        spread: 90,
        startVelocity: 50,
        angle: 92,
        origin: { x: 0.72 + 0.04 * (u(17) - 0.5), y: 1 }
      });
    }, 120);
  }, [active, seed]);

  return null;
}
