import type { ReadingResponse } from "@/domain/lease/reading";

export type ReadingResult = ReadingResponse | { ok: false; reason: "offline" };

export async function requestReading(text: string): Promise<ReadingResult> {
  try {
    const response = await fetch("/api/read-lease", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    return (await response.json()) as ReadingResponse;
  } catch {
    return { ok: false, reason: "offline" };
  }
}
