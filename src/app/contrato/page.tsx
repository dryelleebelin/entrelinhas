import type { Metadata } from "next";
import { PageHeader } from "@/features/site/PageHeader";
import { ContractFlow } from "@/features/contract/ContractFlow";
import { getDatabase } from "@/server/db/client";
import { getPublishedRates } from "@/server/indexes/index-rate";

export const metadata: Metadata = {
  title: "Usar meu contrato | Entrelinhas",
  description:
    "Cole o contrato de aluguel ou envie o PDF e veja quanto custa sair antes, atrasar ou ter um reajuste.",
};

/** Os índices desta página se renovam junto com os da inicial. */
export const revalidate = 21600;

export default async function ContractPage() {
  const rates = await getPublishedRates(getDatabase());
  return (
    <>
      <PageHeader />
      <ContractFlow rates={rates} />
    </>
  );
}
