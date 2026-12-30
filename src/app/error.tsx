"use client";

import { NoticePage } from "@/features/site/Notice";

export default function PageError({ retry }: { retry: () => void }) {
  return (
    <NoticePage
      title="Algo falhou do nosso lado."
      action={
        <button type="button" onClick={retry}>
          Tentar de novo
        </button>
      }
    >
      <p>A página não carregou. Se você tinha colado um contrato, talvez precise colar de novo.</p>
    </NoticePage>
  );
}
