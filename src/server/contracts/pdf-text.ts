import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { MAX_PDF_BYTES, tidyExtractedText, type PdfTextResult } from "@/domain/text/pdf";
import { logError } from "@/server/log";

const SIGNATURE = "%PDF-";
const isPdf = (bytes: Uint8Array) =>
  // A especificação aceita a assinatura em qualquer ponto dos primeiros 1024 bytes.
  new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes(SIGNATURE);

/** Transforma o PDF em texto na memória. Nada é gravado. */
export async function extractPdfText(bytes: Uint8Array): Promise<PdfTextResult> {
  if (bytes.byteLength > MAX_PDF_BYTES) return { ok: false, reason: "too-large" };
  if (!isPdf(bytes)) return { ok: false, reason: "not-pdf" };

  try {
    const pdf = await getDocumentProxy(bytes, { verbosity: 0 });
    try {
      const { text } = await extractText(pdf, { mergePages: true });
      const tidy = tidyExtractedText(text);
      return tidy === "" ? { ok: false, reason: "no-text" } : { ok: true, text: tidy };
    } finally {
      await pdf.loadingTask.destroy();
    }
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException")
      return { ok: false, reason: "protected" };
    logError("pdf-ilegivel", error);
    return { ok: false, reason: "unreadable" };
  }
}
