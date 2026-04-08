import styles from "./LoadingBattery.module.css";

type Props = {
  label?: string;
};

export function LoadingBattery({ label = "Loading" }: Props) {
  return (
    <div className={styles.wrap} aria-label={label} role="status">
      <div className={styles.battery} aria-hidden>
        <div className={styles.cap} />
        <div className={styles.fill} />
      </div>
      <div className={styles.text}>{label}</div>
    </div>
  );
}
