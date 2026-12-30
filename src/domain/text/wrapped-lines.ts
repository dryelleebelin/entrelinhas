import { endsMidSentence, isHeading, startsParagraph } from "./pdf";

/** Uma linha deste tamanho sem ponto final quase sempre foi cortada pela margem. */
const FULL_LINE_CHARACTERS = 60;

/**
 * Junta frases cortadas ao copiar de um PDF. É mais cautelosa que a do PDF enviado: quem cola pode
 * ter escrito um parágrafo por linha, então só junta quando a linha anterior ficou sem fim.
 */
export function joinWrappedLines(text: string): string {
  const paragraphs: string[] = [];
  let breakBefore = true;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      breakBefore = true;
      continue;
    }
    const previous = paragraphs.at(-1);
    const isUnfinished =
      previous !== undefined &&
      !breakBefore &&
      !startsParagraph(line) &&
      (endsMidSentence(previous) ||
        (!/[.;:!?]["”)]?$/.test(previous) &&
          !isHeading(previous) &&
          !isHeading(line) &&
          (/^(?:[\p{Ll}\d(]|R\$)/u.test(line) || previous.length >= FULL_LINE_CHARACTERS)));
    if (isUnfinished) paragraphs[paragraphs.length - 1] = `${previous} ${line}`;
    else paragraphs.push(line);
    breakBefore = false;
  }
  return paragraphs.join("\n");
}
