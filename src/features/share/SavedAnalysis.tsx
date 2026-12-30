"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rateFor, type PublishedRates } from "@/domain/indexes/accumulated";
import { openSharedAnalysis, type SharedAnalysis } from "@/domain/lease/shared-analysis";
import { Simulation } from "@/features/simulation/Simulation";
import { DeleteLink } from "./DeleteLink";
import { formatExpiry } from "./links";
import { SharedNotice } from "./SharedNotice";
import styles from "./Share.module.css";

type Props = { token: string; analysis: SharedAnalysis; expiresAt: string; rates: PublishedRates };

export function SavedAnalysis({ token, analysis, expiresAt, rates }: Props) {
  const [isDeleted, setIsDeleted] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (isDeleted) title.current?.focus();
  }, [isDeleted]);

  if (isDeleted) {
    return (
      <SharedNotice titleRef={title} title="A análise foi apagada.">
        <p>O texto e as regras não estão mais guardados, e este link não abre para mais ninguém.</p>
        <Link href="/" className={styles.primary}>
          Ver os exemplos
        </Link>
      </SharedNotice>
    );
  }

  const { rules, statuses } = openSharedAnalysis(analysis);
  return (
    <>
      <section className={styles.saved} aria-label="Sobre este link">
        <p>
          Análise salva, com dados pessoais trocados por rótulos. O link abre até {formatExpiry(expiresAt)}.
        </p>
        <DeleteLink token={token} onDeleted={() => setIsDeleted(true)} />
      </section>
      <Simulation
        contract={{ label: "Contrato salvo", title: "Contrato salvo", text: analysis.text, rules }}
        rate={rateFor(rates, rules.adjustment.value?.index)}
        review={{
          statuses,
          decided: [...analysis.confirmed, ...analysis.corrected],
          corrected: analysis.corrected,
          owner: null,
        }}
      />
    </>
  );
}
