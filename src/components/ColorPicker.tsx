"use client";

import type { PlayerColorKey } from "@/lib/playerColor";
import { PLAYER_COLOR_KEYS } from "@/lib/playerColor";
import styles from "./ColorPicker.module.css";

type Props = {
  value: PlayerColorKey;
  onChange: (next: PlayerColorKey) => void;
  label?: string;
};

export function ColorPicker({ value, onChange, label = "Your color" }: Props) {
  return (
    <div className={styles.wrap}>
      <div className={styles.label}>{label}</div>
      <div className={styles.row} role="radiogroup" aria-label={label}>
        {PLAYER_COLOR_KEYS.map((key) => {
          const selected = key === value;
          return (
            <button
              key={key}
              type="button"
              className={`${styles.swatch} ${selected ? styles.selected : ""}`}
              style={{ background: `var(--player-${key})` }}
              onClick={() => onChange(key)}
              aria-checked={selected}
              role="radio"
            />
          );
        })}
      </div>
    </div>
  );
}
