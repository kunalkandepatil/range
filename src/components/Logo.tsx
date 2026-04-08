import styles from "./Logo.module.css";

type Props = {
  size?: "lg" | "md";
};

export function Logo({ size = "lg" }: Props) {
  return (
    <div className={`${styles.logo} ${size === "md" ? styles.md : styles.lg}`}>
      <span className={styles.shadow} aria-hidden>
        RANGE
      </span>
      <span className={styles.front}>RANGE</span>
    </div>
  );
}
