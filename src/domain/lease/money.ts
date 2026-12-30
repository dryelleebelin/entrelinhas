/** Escala das frações: percentuais e quantidades de aluguéis valem com até 6 casas decimais. */
export const SCALE = 1_000_000n;

/** Converte um número decimal em inteiro na escala acima, para a conta não passar por ponto flutuante. */
export function toScaled(value: number): bigint {
  return BigInt(Math.round(value * Number(SCALE)));
}

/** Divide e arredonda para o inteiro mais próximo, com meio para cima. O divisor precisa ser positivo. */
export function divideHalfUp(numerator: bigint, denominator: bigint): number {
  const doubled = 2n * numerator + denominator;
  const divisor = 2n * denominator;
  const quotient = doubled / divisor;
  const roundsDown = doubled < 0n && doubled % divisor !== 0n;
  return Number(roundsDown ? quotient - 1n : quotient);
}

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatCents(cents: number): string {
  return currency.format(cents / 100);
}
