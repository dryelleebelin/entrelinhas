"use client";

import { SharedNotice } from "@/features/share/SharedNotice";
import styles from "@/features/share/Share.module.css";
import { PageHeader } from "@/features/site/PageHeader";

export default function AnalysisError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <>
      <PageHeader />
      <SharedNotice title="Não conseguimos abrir a análise agora.">
        <p>O problema é do site, não do link. Se ela ainda está no prazo, continua guardada.</p>
        <button type="button" className={styles.primary} onClick={retry}>
          Tentar de novo
        </button>
      </SharedNotice>
    </>
  );
}
