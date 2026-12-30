import { countOf } from "@/domain/lease/text";
import type { ReadingProblem } from "@/domain/lease/reading";
import type { ContractTextProblem } from "@/domain/text/contract-text";
import type { MaskedText, PersonalData } from "@/domain/text/mask";
import type { PdfProblem } from "@/domain/text/pdf";

export type EntryProblem = ContractTextProblem | PdfProblem | "upload-failed";

export const PROBLEMS: Record<EntryProblem, string> = {
  empty: "A folha está vazia. Cole o contrato ou escolha um PDF.",
  "too-short":
    "O texto é curto demais para um contrato. Cole pelo menos as cláusulas de prazo, aluguel e multas.",
  "too-long": "O texto passa de 60 mil caracteres. Deixe só o contrato, sem os anexos.",
  "not-a-lease":
    "Não parece um contrato de aluguel: o texto precisa falar em aluguel e em locador ou locatário.",
  "not-pdf": "Esse arquivo não é um PDF. Escolha outro ou cole o texto na folha.",
  "too-large": "O PDF passa de 4 MB. Envie uma versão menor ou cole o texto na folha.",
  protected: "Esse PDF tem senha. Salve uma cópia sem senha ou cole o texto na folha.",
  "no-text":
    "Esse PDF parece escaneado: as páginas são imagens, sem texto para ler. Cole ou digite as cláusulas na folha.",
  unreadable: "Não conseguimos abrir esse PDF. Cole o texto na folha.",
  "upload-failed": "O envio do PDF falhou. Confira a conexão e tente de novo, ou cole o texto na folha.",
};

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

export const READING_PROBLEMS: Record<ReadingProblem | "offline", string> = {
  "invalid-text":
    "O servidor não reconheceu um contrato de aluguel neste texto. Edite o texto e tente de novo.",
  "visitor-limit":
    "Você já usou as leituras de hoje. Amanhã dá para ler outro contrato, e os exemplos continuam funcionando.",
  "day-limit":
    "O site chegou ao limite de leituras de hoje. Volte amanhã. Os exemplos continuam funcionando.",
  refused: "A IA recusou a leitura deste texto. Confira se ele traz só o contrato e tente de novo.",
  incomplete: "A leitura veio incompleta e foi descartada. Tente de novo.",
  unavailable: "A leitura por IA está fora do ar agora. Os exemplos continuam funcionando.",
  offline: "Não conseguimos falar com o servidor. Confira a conexão e tente de novo.",
};
