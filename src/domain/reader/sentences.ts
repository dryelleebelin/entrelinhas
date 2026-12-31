import { fold } from "../text/numbers";
import { splitParagraphs } from "../text/paragraphs";

export type Sentence = {
  /** Texto em minúsculas e sem acento, só para procurar padrões. */
  folded: string;
  /** Posição da frase no contrato. */
  start: number;
  end: number;
  /** Número da cláusula em que a frase está: "5", "3.1" ou `null`. */
  number: string | null;
  /** Linha do contrato em que a frase está. */
  line: number;
  /** Título da cláusula ou da seção, em minúsculas e sem acento, ou vazio. */
  heading: string;
};

export const ORDINALS: Record<string, number> = {
  primeira: 1,
  segunda: 2,
  terceira: 3,
  quarta: 4,
  quinta: 5,
  sexta: 6,
  setima: 7,
  oitava: 8,
  nona: 9,
  decima: 10,
  vigesima: 20,
  trigesima: 30,
};
const ROMAN: Record<string, number> = { i: 1, v: 5, x: 10, l: 50 };
const ABBREVIATION = /(?:^|[\s(])(?:arts?|n|sra?|dra?|av|r|inc|ltda|cf|fls|p|ex|tel|ap|apto|cj)\.$/i;

function parseRoman(text: string): number {
  const values = [...text].map((letter) => ROMAN[letter] ?? 0);
  return values.reduce((sum, value, index) => sum + (value < (values[index + 1] ?? 0) ? -value : value), 0);
}

/** "Cláusula Décima Segunda –" vira "12", e "3.1." vira "3.1". */
export function clauseNumber(label: string): string | null {
  const digits = /\d+(?:\.\d+)*/.exec(label)?.[0];
  if (digits !== undefined) return digits.replace(/\b0+(?=\d)/g, "");
  const words =
    fold(label)
      .match(/[a-z]+/g)
      ?.filter((word) => word !== "clausula") ?? [];
  const ordinal = words.reduce((sum, word) => sum + (ORDINALS[word] ?? 0), 0);
  if (ordinal > 0) return String(ordinal);
  const [first = ""] = words;
  return /^[ivxl]+$/.test(first) ? String(parseRoman(first)) : null;
}

function splitText(text: string): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  let start = 0;
  for (const match of text.matchAll(/[.;!?]\s+/g)) {
    const end = match.index + 1;
    const next = match.index + match[0].length;
    const startsSentence = match[0].startsWith(";") || /[\p{Lu}\d"“§(]/u.test(text.charAt(next));
    if (!startsSentence || ABBREVIATION.test(text.slice(start, end))) continue;
    ranges.push({ start, end });
    start = next;
  }
  if (start < text.length) ranges.push({ start, end: text.length });
  return ranges;
}

const MAX_HEADING_WORDS = 7;
const countWords = (text: string) => text.split(/\s+/).length;
const cleanHeading = (text: string) =>
  fold(text)
    .replace(/[^a-z]+/g, " ")
    .trim();

const CONTRACT_NAME = /^(?:contrato|termo|instrumento|ajuste|combinado|locacao|quadro)\b/;

/** "DO PRAZO" ou "2. Prazo", sozinhos na linha. */
function isHeadingLine(text: string, hasLabel: boolean): boolean {
  if (/\d/.test(text) || countWords(text) > MAX_HEADING_WORDS || !/\p{L}/u.test(text)) return false;
  return text === text.toLocaleUpperCase("pt-BR") || (hasLabel && !/[.;:!?]$/.test(text));
}

/** Título no começo do texto: "Da duração. O contrato…", "DO ALUGUEL: O valor…" ou "Atraso - multa…". */
function inlineHeading(text: string, hasLabel: boolean): { heading: string; length: number } | null {
  const inParentheses = /^\(([\p{L}\s,/]{3,60})\)\s*[.:–—-]?\s+/u.exec(text);
  if (inParentheses?.[1]) return { heading: cleanHeading(inParentheses[1]), length: inParentheses[0].length };
  const match = /^([\p{L}\s,/]{3,60}?)(\.\s+|\s*:\s+|\s+[–—-]\s+)(?=\S)/u.exec(text);
  const title = match?.[1];
  if (!match || title === undefined || countWords(title) > MAX_HEADING_WORDS) return null;
  const isNamed = /^d[aoe]s?\s/i.test(title);
  const isSentence = /^(?:[ao]s?|em|n[ao]s?|se|para|ficam?|par[áa]grafo|quem)\s/i.test(title);
  const isPeriod = match[2]?.startsWith(".") === true;
  if (isPeriod ? !isNamed : isSentence || !(isNamed || hasLabel)) return null;
  // Em "Aluguel mensal: R$ 900,00" o título faz parte da regra, então continua no trecho.
  const staysInExcerpt = match[2]?.includes(":") === true && !isNamed;
  return { heading: cleanHeading(title), length: staysInExcerpt ? 0 : match[0].length };
}

const LONE_LABEL = /^cl[áa]usula\s+[\p{L}\d]+(?:\s+\p{L}+)?[ªº]?\s*[.:–—-]?$/iu;

export function splitSentences(contract: string): Sentence[] {
  let number: string | null = null;
  let sectionHeading = "";
  let clauseHeading = "";

  return splitParagraphs(contract).flatMap(({ label, text, start: offset }, line) => {
    if (label === null && LONE_LABEL.test(text)) {
      number = clauseNumber(text);
      clauseHeading = "";
      return [];
    }
    // Um parágrafo sem número continua a cláusula anterior.
    if (label !== null) {
      const next = clauseNumber(label);
      if (next?.split(".")[0] !== number?.split(".")[0]) clauseHeading = "";
      number = next;
    }
    if (isHeadingLine(text, label !== null)) {
      // O nome do contrato no topo não diz do que trata cada cláusula.
      if (label === null) sectionHeading = CONTRACT_NAME.test(fold(text)) ? "" : cleanHeading(text);
      else clauseHeading = cleanHeading(text);
      if (label === null) clauseHeading = "";
      return [];
    }

    const inline = inlineHeading(text, label !== null);
    const isWholeClause = label !== null && !number?.includes(".");
    if (inline && isWholeClause) clauseHeading = inline.heading;
    const headings = [clauseHeading || sectionHeading, inline?.heading ?? ""];
    const heading = [...new Set(headings)].filter((title) => title !== "").join(" ");
    const skipped = inline?.length ?? 0;
    return splitText(text.slice(skipped)).map(({ start, end }) => ({
      folded: fold(text.slice(skipped + start, skipped + end)),
      start: offset + skipped + start,
      end: offset + skipped + end,
      number,
      line,
      heading,
    }));
  });
}
