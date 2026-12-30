import { startsClause } from "./paragraphs";

/** Limite do PDF. A função da Vercel aceita até 4,5 MB por requisição. */
export const MAX_PDF_BYTES = 4 * 1024 * 1024;

export type PdfProblem = "not-pdf" | "too-large" | "protected" | "no-text" | "unreadable";
export type PdfTextResult = { ok: true; text: string } | { ok: false; reason: PdfProblem };

export const isHeading = (line: string) => /\p{L}/u.test(line) && line === line.toLocaleUpperCase("pt-BR");
export const startsParagraph = (line: string) =>
  startsClause(line) || /^(?:par[áa]grafo\b|§|[a-z]\)\s)/i.test(line);

/** A linha acaba em vírgula ou em palavra que pede continuação, como "de" ou "pelo". */
export const endsMidSentence = (line: string) =>
  /(?:,|\s(?:[aoe]|[ao]s|[àa]o?s?|d[aoe]s?|n[ao]s?|em|por|pel[ao]s?|com|para|que|at[ée]|ou|sob|sobre))$/i.test(
    line,
  );

/** O PDF quebra a linha na margem. Aqui cada cláusula ou parágrafo volta a ocupar uma linha só. */
export function tidyExtractedText(text: string): string {
  const paragraphs: string[] = [];
  let breakBefore = true;

  for (const raw of text.split("\n")) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (line === "") {
      breakBefore = true;
      continue;
    }
    const previous = paragraphs.at(-1);
    if (
      previous === undefined ||
      breakBefore ||
      startsParagraph(line) ||
      (!endsMidSentence(previous) && (isHeading(previous) || isHeading(line)))
    ) {
      paragraphs.push(line);
    } else {
      const splitWord = /\p{Ll}-$/u.test(previous) && /^\p{Ll}/u.test(line);
      paragraphs[paragraphs.length - 1] = splitWord ? previous.slice(0, -1) + line : `${previous} ${line}`;
    }
    breakBefore = false;
  }
  return paragraphs.join("\n");
}
