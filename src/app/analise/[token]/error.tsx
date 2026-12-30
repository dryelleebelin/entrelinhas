"use client";

import { NoticePage } from "@/features/site/Notice";

export default function AnalysisError({ retry }: { retry: () => void }) {
  return (
    <NoticePage
      title="Não conseguimos abrir a análise agora."
      action={
        <button type="button" onClick={retry}>
          Tentar de novo
        </button>
      }
    >
      <p>O problema é do site, não do link. Se ela ainda está no prazo, continua guardada.</p>
    </NoticePage>
  );
}
