"use client";

import type { MouseEvent, ReactNode } from "react";
import styles from "./Button.module.css";

type Props = {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  href?: string;
  target?: "_self" | "_blank" | "_parent" | "_top";
  rel?: string;
  variant?: "orangeSolid" | "orangeOutline" | "greenSolid" | "redSolid" | "neutralSolid";
  size?: "md" | "lg";
  type?: "button" | "submit";
};

export function Button({
  children,
  onClick,
  disabled,
  href,
  target,
  rel,
  variant = "orangeSolid",
  size = "md",
  type = "button"
}: Props) {
  const className = `${styles.button} ${
    variant === "orangeOutline"
      ? styles.orangeOutline
      : variant === "greenSolid"
        ? styles.greenSolid
        : variant === "redSolid"
          ? styles.redSolid
          : variant === "neutralSolid"
            ? styles.neutralSolid
            : styles.orangeSolid
  } ${size === "lg" ? styles.lg : styles.md}`;

  if (href) {
    const onAnchorClick = (e: MouseEvent<HTMLAnchorElement>) => {
      if (disabled) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      onClick?.();
    };

    return (
      <a
        className={className}
        href={href}
        target={target}
        rel={rel}
        onClick={onAnchorClick}
        aria-disabled={disabled ? true : undefined}
        tabIndex={disabled ? -1 : undefined}
      >
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      className={className}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
