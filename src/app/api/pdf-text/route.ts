import { MAX_PDF_BYTES, type PdfTextResult } from "@/domain/text/pdf";
import { extractPdfText } from "@/server/contracts/pdf-text";

const respond = (result: PdfTextResult, status: number) =>
  Response.json(result, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_PDF_BYTES) {
    return respond({ ok: false, reason: "too-large" }, 413);
  }
  const result = await extractPdfText(new Uint8Array(await request.arrayBuffer()));
  if (result.ok) return respond(result, 200);
  return respond(result, result.reason === "too-large" ? 413 : 422);
}
