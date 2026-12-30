import { countOf } from "@/domain/lease/text";
import type { MaskedText, PersonalData } from "@/domain/text/mask";

const PLURALS: Record<PersonalData, string> = {
  CPF: "CPFs",
  CNPJ: "CNPJs",
  RG: "RGs",
  telefone: "telefones",
  "e-mail": "e-mails",
  "dado bancário": "dados bancários",
};

const list = new Intl.ListFormat("pt-BR", { type: "conjunction" });

export function describeMasked(found: MaskedText["found"]): string {
  const counts = (Object.keys(found) as PersonalData[]).map((kind) =>
    countOf(found[kind] ?? 0, kind, PLURALS[kind]),
  );
  if (counts.length === 0) return "Não encontramos CPF, RG, telefone, e-mail nem dados bancários.";
  return `Trocamos por rótulos ${list.format(counts)}.`;
}
