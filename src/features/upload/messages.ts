import type { ContractTextProblem } from "@/domain/text/contract-text";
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
