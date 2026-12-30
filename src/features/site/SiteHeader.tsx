import styles from "./SiteHeader.module.css";

export function SiteHeader({ contractLabel }: { contractLabel: string }) {
  return (
    <header className={styles.header}>
      <span className={styles.name}>Entrelinhas</span>
      <span className={styles.contract}>{contractLabel}</span>
    </header>
  );
}
