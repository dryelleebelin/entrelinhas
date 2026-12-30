/** Dólares por milhão de tokens, conferidos em dezembro de 2026. */
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-opus-5-6": { input: 4, output: 20 },
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-opus-5": { input: 5, output: 25 },
  "claude-opus-4-8": { input: 5, output: 25 },
  "claude-sonnet-5-6": { input: 2, output: 10 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-sonnet-5": { input: 2, output: 10 },
};
/** Preço do modelo mais caro à venda, para um nome novo nunca aparecer como barato. */
const UNKNOWN = { input: 10, output: 50 };

/** Dólar por milhão de tokens é o mesmo que milionésimo de dólar por token. */
export function costMicroUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = PRICES[model] ?? UNKNOWN;
  return Math.round(inputTokens * price.input + outputTokens * price.output);
}
