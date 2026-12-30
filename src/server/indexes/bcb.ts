import "server-only";
import { z } from "zod";
import type { MonthlyRate } from "@/domain/indexes/accumulated";
import type { PriceIndex } from "@/domain/lease/types";

export type PublishedIndex = Exclude<PriceIndex, "other">;

const SERIES: Record<PublishedIndex, number> = { IPCA: 433, "IGP-M": 189 };
const TIMEOUT_MS = 5_000;

const responseSchema = z
  .array(
    z.object({ data: z.string().regex(/^\d{2}\/\d{2}\/\d{4}$/), valor: z.string().regex(/^-?\d+(\.\d+)?$/) }),
  )
  .min(1);

const brazilianDate = (date: Date) =>
  `${String(date.getUTCDate()).padStart(2, "0")}/${String(date.getUTCMonth() + 1).padStart(2, "0")}/${date.getUTCFullYear()}`;

/** Busca 14 meses para achar 12 completos, porque o mês mais recente costuma ainda não ter saído. */
export async function fetchMonthlyRates(
  index: PublishedIndex,
  today: Date,
  request: typeof fetch = fetch,
): Promise<MonthlyRate[]> {
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 14, 1));
  const url = new URL(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${SERIES[index]}/dados`);
  url.search = new URLSearchParams({
    formato: "json",
    dataInicial: brazilianDate(from),
    dataFinal: brazilianDate(today),
  }).toString();

  const response = await request(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Banco Central respondeu ${response.status}`);

  return responseSchema.parse(await response.json()).map(({ data, valor }) => ({
    month: `${data.slice(6)}-${data.slice(3, 5)}-01`,
    percent: Number(valor),
  }));
}
