import type { Metadata } from "next";
import { PageHeader } from "@/features/site/PageHeader";
import { ContractEntry } from "@/features/upload/ContractEntry";

export const metadata: Metadata = {
  title: "Usar meu contrato | Entrelinhas",
  description: "Cole o contrato de aluguel ou envie o PDF e revise o texto antes de qualquer leitura.",
};

export default function ContractPage() {
  return (
    <>
      <PageHeader />
      <ContractEntry />
    </>
  );
}
