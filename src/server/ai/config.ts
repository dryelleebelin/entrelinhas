import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { getDatabase } from "@/server/db/client";
import type { ReadingConfig } from "./handle-reading";

const DEFAULT_MODEL = "claude-opus-5-6";
let client: Anthropic | undefined;

function limitFrom(value: string | undefined, fallback: number): number {
  const limit = Number(value);
  return value && Number.isSafeInteger(limit) && limit >= 0 ? limit : fallback;
}

/** `null` quando falta a chave, o banco ou o sal: sem poder limitar o uso, a leitura não abre. */
export function getReadingConfig(): ReadingConfig | null {
  const { ANTHROPIC_API_KEY, ANTHROPIC_MODEL, VISITOR_SALT } = process.env;
  const db = getDatabase();
  if (!ANTHROPIC_API_KEY || !VISITOR_SALT || db === null) return null;
  // Uma repetição só: a função tem tempo máximo, e a pessoa está esperando.
  client ??= new Anthropic({ apiKey: ANTHROPIC_API_KEY, maxRetries: 1 });
  return {
    db,
    client,
    model: ANTHROPIC_MODEL || DEFAULT_MODEL,
    salt: VISITOR_SALT,
    limits: {
      perVisitor: limitFrom(process.env.READINGS_PER_VISITOR, 3),
      perDay: limitFrom(process.env.READINGS_PER_DAY, 30),
    },
  };
}
