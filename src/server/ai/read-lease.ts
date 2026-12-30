import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { LeaseRules } from "@/domain/lease/types";
import { logError } from "@/server/log";
import { costMicroUsd } from "./cost";
import { buildContractMessage, SYSTEM_PROMPT } from "./prompt";
import { readingSchema, toLeaseRules, type ReadingOutput } from "./schema";

export type ReadingUsage = { inputTokens: number; outputTokens: number; costMicroUsd: number };
export type FailedOutcome = "refused" | "truncated" | "malformed" | "unavailable";
export type Reading =
  { outcome: "ok"; rules: LeaseRules; usage: ReadingUsage } | { outcome: FailedOutcome; usage: ReadingUsage };

const MAX_TOKENS = 16_000;
/** Com uma repetição do SDK e uma nossa, o pior caso ainda cabe nos 300 s da função. */
const TIMEOUT_MS = 70_000;

const format = betaZodOutputFormat(readingSchema);
const outputFormat = {
  ...format,
  // O formato original lança erro em JSON cortado, e aí o motivo da parada e o consumo se perdem.
  parse: (content: string): ReadingOutput | null => {
    try {
      return format.parse(content);
    } catch {
      return null;
    }
  },
};

/** Soma o que cada modelo consumiu. Com o modelo reserva, uma chamada pode ter dois. */
function measure(message: Anthropic.Beta.BetaMessage, model: string): ReadingUsage {
  const attempts = (message.usage.iterations ?? []).filter(
    (entry) => entry.type === "message" || entry.type === "fallback_message",
  );
  const parts = attempts.length > 0 ? attempts : [{ ...message.usage, model: message.model }];
  return parts.reduce<ReadingUsage>(
    (total, part) => ({
      inputTokens: total.inputTokens + part.input_tokens,
      outputTokens: total.outputTokens + part.output_tokens,
      costMicroUsd:
        total.costMicroUsd + costMicroUsd(part.model ?? model, part.input_tokens, part.output_tokens),
    }),
    { inputTokens: 0, outputTokens: 0, costMicroUsd: 0 },
  );
}

async function askOnce(text: string, { client, model }: ReadOptions): Promise<Reading> {
  const message = await client.beta.messages.parse(
    {
      model,
      max_tokens: MAX_TOKENS,
      // Se o modelo recusar por engano, a API repete o pedido no modelo reserva recomendado.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: outputFormat },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildContractMessage(text) }],
    },
    { timeout: TIMEOUT_MS },
  );
  const usage = measure(message, model);

  // O motivo da parada vem antes do conteúdo: um pedaço cortado pode parecer válido.
  if (message.stop_reason === "refusal") return { outcome: "refused", usage };
  if (message.stop_reason === "max_tokens") return { outcome: "truncated", usage };
  if (message.stop_reason !== "end_turn" || message.parsed_output === null) {
    return { outcome: "malformed", usage };
  }
  return { outcome: "ok", rules: toLeaseRules(message.parsed_output), usage };
}

export type ReadOptions = { client: Anthropic; model: string };

/** Localiza as regras no contrato. Não calcula nada e não confere os trechos: isso é do domínio. */
export async function readLease(text: string, options: ReadOptions): Promise<Reading> {
  let spent: ReadingUsage = { inputTokens: 0, outputTokens: 0, costMicroUsd: 0 };
  const charge = ({ usage }: Reading) => {
    spent = {
      inputTokens: spent.inputTokens + usage.inputTokens,
      outputTokens: spent.outputTokens + usage.outputTokens,
      costMicroUsd: spent.costMicroUsd + usage.costMicroUsd,
    };
    return spent;
  };

  try {
    const first = await askOnce(text, options);
    charge(first);
    // Quando a saída não fecha com o esquema, repetir costuma resolver. Uma vez só, por causa do custo.
    if (first.outcome !== "malformed") return first;
    const second = await askOnce(text, options);
    return { ...second, usage: charge(second) };
  } catch (error) {
    if (!(error instanceof Anthropic.AnthropicError)) throw error;
    logError("leitura-indisponivel", error);
    // Só é "fora do ar", que não gasta a cota, quando nada foi cobrado.
    return { outcome: spent.costMicroUsd > 0 ? "malformed" : "unavailable", usage: spent };
  }
}
