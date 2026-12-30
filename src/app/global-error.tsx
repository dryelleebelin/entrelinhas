"use client";

import { Notice } from "@/features/site/Notice";
import "@/styles/globals.css";
import { newsreader, onest } from "./fonts";

/** Vale quando o próprio layout falha, então traz a página inteira. */
export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="pt-BR" className={`${newsreader.variable} ${onest.variable}`}>
      <body>
        <title>Erro | Entrelinhas</title>
        <Notice
          title="Algo falhou do nosso lado."
          action={
            <button type="button" onClick={retry}>
              Tentar de novo
            </button>
          }
        >
          <p>O site não carregou. Tente de novo em instantes.</p>
        </Notice>
      </body>
    </html>
  );
}
