import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SavedAnalysis } from "@/features/share/SavedAnalysis";
import { PageHeader } from "@/features/site/PageHeader";
import { findAnalysis } from "@/server/analyses/analyses";
import { getDatabase } from "@/server/db/client";
import { getPublishedRates } from "@/server/indexes/index-rate";
import { logError } from "@/server/log";

/** O endereço é a chave: buscadores não guardam a página, e outros sites não o recebem. */
export const metadata: Metadata = {
  title: "Análise salva | Entrelinhas",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Uma análise apagada não pode continuar em nenhum cache. */
export const dynamic = "force-dynamic";

async function load(token: string) {
  const db = getDatabase();
  if (db === null) throw new Error("O banco não está configurado");
  try {
    return await findAnalysis(db, token, new Date());
  } catch (error) {
    logError("analise-abrir", error);
    // A mensagem original pode trazer dados da consulta, e o Next registra o que chega aqui.
    throw new Error("O banco não respondeu");
  }
}

export default async function SavedAnalysisPage({ params }: PageProps<"/analise/[token]">) {
  const { token } = await params;
  const [saved, rates] = await Promise.all([load(token), getPublishedRates(getDatabase())]);
  if (saved === null) notFound();
  return (
    <>
      <PageHeader />
      <SavedAnalysis
        token={token}
        analysis={saved.analysis}
        expiresAt={saved.expiresAt.toISOString()}
        rates={rates}
      />
    </>
  );
}
