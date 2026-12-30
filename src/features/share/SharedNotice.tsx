import type { ReactNode, Ref } from "react";
import styles from "./Share.module.css";

type Props = { title: string; children: ReactNode; titleRef?: Ref<HTMLHeadingElement> };

/** Página curta, para quando não há análise a mostrar. */
export function SharedNotice({ title, children, titleRef }: Props) {
  return (
    <main className={styles.notice}>
      <h1 ref={titleRef} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </main>
  );
}
