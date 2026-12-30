import "server-only";

const codeOf = (error: unknown): string | undefined =>
  error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : undefined;

/**
 * Registra uma falha sem conteúdo. A mensagem do erro fica de fora de propósito:
 * a do Drizzle, por exemplo, inclui os parâmetros da consulta, que podem ter o contrato.
 */
export function logError(event: string, error: unknown): void {
  const isError = error instanceof Error;
  const code = isError ? (codeOf(error) ?? codeOf(error.cause)) : undefined;
  // eslint-disable-next-line no-console -- único ponto de registro do servidor
  console.error(JSON.stringify({ event, error: isError ? error.name : "unknown", code }));
}
