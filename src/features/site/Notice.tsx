import type { ReactNode, Ref } from "react";
import styles from "./Notice.module.css";
import { PageHeader } from "./PageHeader";

type Props = {
  title: string;
  children: ReactNode;
  /** Botão ou link que tira a pessoa dali. */
  action: ReactNode;
  titleRef?: Ref<HTMLHeadingElement>;
};

/** Página curta para quando não há simulação a mostrar: não encontrada, com erro ou apagada. */
export function Notice({ title, children, action, titleRef }: Props) {
  return (
    <main className={styles.notice}>
      <h1 ref={titleRef} tabIndex={-1}>
        {title}
      </h1>
      {children}
      <div className={styles.action}>{action}</div>
    </main>
  );
}

export function NoticePage(props: Props) {
  return (
    <>
      <PageHeader />
      <Notice {...props} />
    </>
  );
}
