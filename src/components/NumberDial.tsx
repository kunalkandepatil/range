"use client";

import { useCallback } from "react";

import styles from "./NumberDial.module.css";

function ArrowIcon({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      className={`${styles.arrowIcon} ${direction === "right" ? styles.arrowRight : ""}`}
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      focusable="false"
    >
      <path
        d="M0.292893 6.65715C-0.0976314 7.04767 -0.0976315 7.68084 0.292893 8.07136L6.65685 14.4353C7.04738 14.8258 7.68054 14.8258 8.07107 14.4353C8.46159 14.0448 8.46159 13.4116 8.07107 13.0211L2.41421 7.36426L8.07107 1.7074C8.46159 1.31688 8.46159 0.683714 8.07107 0.293189C7.68054 -0.097335 7.04738 -0.0973351 6.65686 0.293189L0.292893 6.65715ZM15 7.36426L15 6.36426L1 6.36426L1 7.36426L1 8.36426L15 8.36426L15 7.36426Z"
        fill="white"
      />
    </svg>
  );
}

type Props = {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
};

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function NumberDial({
  value,
  onChange,
  min = 1,
  max = 100,
  step = 1,
  label
}: Props) {
  const inc = useCallback(() => {
    onChange(clamp(value + step, min, max));
  }, [max, min, onChange, step, value]);

  const dec = useCallback(() => {
    onChange(clamp(value - step, min, max));
  }, [max, min, onChange, step, value]);

  return (
    <div className={styles.wrap} aria-label={label}>
      {label ? <div className={styles.label}>{label}</div> : null}

      <div className={styles.panel}>
        <button type="button" className={styles.stepCircle} onClick={dec} aria-label="Decrease">
          <ArrowIcon direction="left" />
        </button>

        <div className={styles.value} aria-live="polite">
          {value}
        </div>

        <button type="button" className={styles.stepCircle} onClick={inc} aria-label="Increase">
          <ArrowIcon direction="right" />
        </button>
      </div>

      <input
        className={styles.slider}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label ?? "Number"}
      />
    </div>
  );
}
