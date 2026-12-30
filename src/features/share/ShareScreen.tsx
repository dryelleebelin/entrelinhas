"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { prepareSharedAnalysis, type SharedAnalysis } from "@/domain/lease/shared-analysis";
import { DeleteLink } from "./DeleteLink";
import { describeMasked } from "./describe-masked";
import { createLink, formatExpiry, type LinkProblem } from "./links";
import { MaskedSheet } from "./MaskedSheet";
import styles from "./Share.module.css";

const PROBLEMS: Record<LinkProblem, string> = {
  limit: "O site chegou ao limite de links novos por hoje. Nada foi salvo. Tente de novo amanhã.",
  unavailable: "Não conseguimos salvar agora. Nada foi salvo. Tente de novo em instantes.",
};

type State =
  | { step: "preview"; problem: LinkProblem | null }
  | { step: "saving" }
  | { step: "ready"; token: string; url: string; expiresAt: string }
  | { step: "deleted" };

const TITLES: Record<State["step"], string> = {
  preview: "Este é o texto que será salvo.",
  saving: "Este é o texto que será salvo.",
  ready: "Seu link está pronto.",
  deleted: "A análise foi apagada.",
};

type Props = { analysis: SharedAnalysis; onBack: () => void };

/** Mostra o texto como vai ficar guardado antes de guardar qualquer coisa. */
export function ShareScreen({ analysis, onBack }: Props) {
  const prepared = useMemo(() => prepareSharedAnalysis(analysis), [analysis]);
  const [state, setState] = useState<State>({ step: "preview", problem: null });
  const [copied, setCopied] = useState<"yes" | "by-hand" | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const address = useRef<HTMLInputElement>(null);
  const heading = TITLES[state.step];

  // Cada etapa troca a tela inteira: o foco acompanha, para o teclado e o leitor de tela.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    title.current?.focus({ preventScroll: true });
  }, [heading]);

  async function save() {
    if (state.step === "saving") return;
    setState({ step: "saving" });
    const created = await createLink(prepared.analysis);
    if (!created.ok) {
      setState({ step: "preview", problem: created.reason });
      return;
    }
    const url = `${window.location.origin}/analise/${created.token}`;
    setState({ step: "ready", token: created.token, url, expiresAt: created.expiresAt });
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      address.current?.select();
      setCopied("by-hand");
    }
  }

  const back = (
    <button type="button" className={styles.secondary} disabled={state.step === "saving"} onClick={onBack}>
      Voltar à simulação
    </button>
  );

  return (
    <main className={styles.layout}>
      <div className={styles.panel}>
        <h1 ref={title} tabIndex={-1}>
          {heading}
        </h1>

        {(state.step === "preview" || state.step === "saving") && (
          <>
            <p>{describeMasked(prepared.found)} Nomes e endereços continuam no texto.</p>
            <p>
              O texto e as regras ficam guardados por 30 dias. Quem tiver o link pode ver a análise e também
              apagar.
            </p>
            <div role="alert">
              {state.step === "preview" && state.problem && (
                <p className={styles.problem}>{PROBLEMS[state.problem]}</p>
              )}
            </div>
            <div className={styles.buttons}>
              <button
                type="button"
                className={styles.primary}
                aria-disabled={state.step === "saving"}
                onClick={() => void save()}
              >
                {state.step === "saving" ? "Salvando" : "Criar link privado"}
              </button>
              {back}
            </div>
          </>
        )}

        {state.step === "ready" && (
          <>
            <p>
              Ele abre até {formatExpiry(state.expiresAt)}. Guarde o endereço: sem ele, não há como achar nem
              apagar a análise antes do prazo.
            </p>
            <div className={styles.address}>
              <input
                ref={address}
                readOnly
                value={state.url}
                aria-label="Endereço do link privado"
                onFocus={(event) => event.target.select()}
              />
              <button type="button" className={styles.primary} onClick={() => void copy(state.url)}>
                Copiar link
              </button>
            </div>
            <p role="status" className={styles.status}>
              {copied === "yes" && "Link copiado."}
              {copied === "by-hand" &&
                "O navegador não deixou copiar. O endereço está selecionado: copie à mão."}
            </p>
            <div className={styles.buttons}>
              <Link href={`/analise/${state.token}`} prefetch={false} className={styles.secondary}>
                Abrir a análise
              </Link>
              {back}
            </div>
            <DeleteLink token={state.token} onDeleted={() => setState({ step: "deleted" })} />
          </>
        )}

        {state.step === "deleted" && (
          <>
            <p>O link não abre mais. O contrato continua só aqui, no seu navegador.</p>
            <div className={styles.buttons}>{back}</div>
          </>
        )}
      </div>

      <div className={styles.paper}>
        <MaskedSheet text={prepared.analysis.text} />
      </div>
    </main>
  );
}
