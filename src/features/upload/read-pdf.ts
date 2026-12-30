import { MAX_PDF_BYTES, type PdfTextResult } from "@/domain/text/pdf";

export type ReadPdfResult = PdfTextResult | { ok: false; reason: "upload-failed" };

/** Envia o PDF para virar texto. O tamanho é conferido antes, para não gastar a conexão à toa. */
export async function readPdf(file: File): Promise<ReadPdfResult> {
  if (file.size > MAX_PDF_BYTES) return { ok: false, reason: "too-large" };
  try {
    const response = await fetch("/api/pdf-text", {
      method: "POST",
      headers: { "content-type": "application/pdf" },
      body: file,
      signal: AbortSignal.timeout(30_000),
    });
    return (await response.json()) as PdfTextResult;
  } catch {
    return { ok: false, reason: "upload-failed" };
  }
}
