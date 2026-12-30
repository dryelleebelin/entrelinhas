import Link from "next/link";
import { SharedNotice } from "@/features/share/SharedNotice";
import styles from "@/features/share/Share.module.css";
import { PageHeader } from "@/features/site/PageHeader";

export default function AnalysisNotFound() {
  return (
    <>
      <PageHeader />
      <SharedNotice title="Este link não abre nenhuma análise.">
        <p>
          Ela pode ter sido apagada ou ter passado dos 30 dias. Confira também se o endereço foi copiado
          inteiro.
        </p>
        <Link href="/contrato" className={styles.primary}>
          Usar meu contrato
        </Link>
      </SharedNotice>
    </>
  );
}
