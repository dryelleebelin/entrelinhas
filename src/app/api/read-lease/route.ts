import { getReadingConfig } from "@/server/ai/config";
import { handleReading } from "@/server/ai/handle-reading";

/** A leitura pode levar mais de um minuto em contratos longos. */
export const maxDuration = 300;

export function POST(request: Request) {
  return handleReading(request, getReadingConfig());
}
