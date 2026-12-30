import Link from "next/link";
import styles from "./PageHeader.module.css";

/** Cabeçalho das páginas internas: o nome leva de volta aos exemplos. */
export function PageHeader() {
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.name}>
        Entrelinhas
      </Link>
      <Link href="/" className={styles.back}>
        Ver os exemplos
      </Link>
    </header>
  );
}
