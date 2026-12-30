import Anthropic from "@anthropic-ai/sdk";
import type { ReadingOutput } from "@/server/ai/schema";

const nothing = { value: null, excerpt: null, number: null };
export const emptyReading: ReadingOutput = {
  termMonths: nothing,
  startDate: nothing,
  rent: nothing,
  dueDay: nothing,
  adjustment: nothing,
  late: nothing,
  earlyExit: nothing,
  noticeDays: nothing,
};

type Reply =
  { stop?: string; text?: string; model?: string; usage?: object } | { status: number } | "offline";

/** Resposta no formato da API de mensagens, para o SDK de verdade interpretar. */
const message = ({
  stop = "end_turn",
  text,
  model = "claude-opus-5-6",
  usage,
}: Exclude<Reply, "offline" | { status: number }>) => ({
  id: "msg_teste",
  type: "message",
  role: "assistant",
  model,
  content: text === undefined ? [] : [{ type: "text", text, citations: null }],
  stop_reason: stop,
  stop_sequence: null,
  stop_details: null,
  usage: { input_tokens: 1000, output_tokens: 500, iterations: null, ...usage },
});

/** Cliente real da Anthropic, com a rede trocada por respostas prontas, uma por chamada. */
export function createFakeClaude(...replies: Reply[]) {
  const requests: Record<string, unknown>[] = [];
  const client = new Anthropic({
    apiKey: "chave-de-teste",
    maxRetries: 0,
    fetch: async (_url, init) => {
      requests.push({ ...JSON.parse(String(init?.body)), headers: new Headers(init?.headers) });
      const reply = replies[Math.min(requests.length, replies.length) - 1];
      if (reply === undefined || reply === "offline") throw new TypeError("fetch failed");
      if ("status" in reply) {
        const error = {
          type: "error",
          error: { type: "api_error", message: "falha com o texto do contrato" },
        };
        return Response.json(error, { status: reply.status });
      }
      return Response.json(message(reply));
    },
  });
  return { client, requests };
}
