"use client";

import type { HTMLAttributes } from "react";
import styles from "./TextInput.module.css";

type Props = {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  maxLength?: number;
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  variant?: "default" | "pill" | "number";
};

export function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  inputMode,
  variant = "default"
}: Props) {
  return (
    <input
      className={`${styles.input} ${
        variant === "pill" ? styles.pill : variant === "number" ? styles.number : ""
      }`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      inputMode={inputMode}
    />
  );
}
