import { moneyIn } from "../text/numbers";
import { splitSentences } from "./sentences";

export type Deposit = {
  amountCents: number;
  /** O que o contrato diz sobre devolver a caução, com as palavras dele. */
  refund: { excerpt: string; number: string | null } | null;
};

/** Localiza a caução em dinheiro. Ela não entra em conta nenhuma: só lembra o que fica à parte. */
export function readDeposit(contract: string): Deposit | null {
  const mentions = splitSentences(contract).filter(({ folded }) => /\bcauc(?:ao|oes)\b/.test(folded));
  const amounts = mentions.flatMap(({ folded }) =>
    moneyIn(/\bcauc[^.;]{0,60}?(?:r\$|reais).*/.exec(folded)?.[0] ?? "").slice(0, 1),
  );
  const [amountCents] = amounts;
  if (amountCents === undefined || new Set(amounts).size > 1) return null;
  const refund = mentions.find(({ folded }) => /devolv|devolu|restitu/.test(folded));
  return {
    amountCents,
    refund: refund ? { excerpt: contract.slice(refund.start, refund.end), number: refund.number } : null,
  };
}
