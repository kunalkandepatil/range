import type { ReactNode } from "react";
import styles from "./Screen.module.css";

type Props = {
  children: ReactNode;
  tone?: "neon" | "red";
  frameClassName?: string;
};

export function Screen({ children, tone = "neon", frameClassName }: Props) {
  return (
    <main className={styles.main}>
      <div className={`${styles.frame} ${tone === "red" ? styles.red : ""} ${frameClassName ?? ""}`}>
        {children}
      </div>
    </main>
  );
}
