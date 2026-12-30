import Link from "next/link";
import styles from "./SiteFooter.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <p>As contas são uma simulação e não substituem um advogado.</p>
      <Link href="/privacidade">Privacidade e limites</Link>
    </footer>
  );
}
