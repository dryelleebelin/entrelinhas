export const MIN_CONTRACT_CHARACTERS = 200;
export const MAX_CONTRACT_CHARACTERS = 60_000;

export type ContractTextProblem = "empty" | "too-short" | "too-long" | "not-a-lease";
export type ContractTextCheck = { ok: true } | { ok: false; reason: ContractTextProblem };

/** Evita gastar uma leitura com um texto que claramente não é um contrato de aluguel. */
export function checkContractText(text: string): ContractTextCheck {
  const length = text.trim().length;
  if (length === 0) return { ok: false, reason: "empty" };
  if (length < MIN_CONTRACT_CHARACTERS) return { ok: false, reason: "too-short" };
  if (length > MAX_CONTRACT_CHARACTERS) return { ok: false, reason: "too-long" };
  const mentionsRent = /alugu[eé]/i.test(text);
  const mentionsLease = /loca(?:ção|cao|dor|t[áa]ri)|inquilin/i.test(text);
  return mentionsRent && mentionsLease ? { ok: true } : { ok: false, reason: "not-a-lease" };
}
