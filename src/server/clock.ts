import "server-only";

const brasilia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

/** Dia no fuso de Brasília, no formato AAAA-MM-DD. */
export const brasiliaDay = (now: Date): string => brasilia.format(now);
