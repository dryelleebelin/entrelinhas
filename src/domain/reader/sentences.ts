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
};

const ORDINALS: Record<string, number> = {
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
  if (digits !== undefined) return digits;
  const words =
    fold(label)
      .match(/[a-z]+/g)
      ?.slice(1) ?? [];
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

export function splitSentences(contract: string): Sentence[] {
  let number: string | null = null;
  return splitParagraphs(contract).flatMap((paragraph) => {
    // Um parágrafo sem número continua a cláusula anterior.
    if (paragraph.label !== null) number = clauseNumber(paragraph.label);
    return splitText(paragraph.text).map(({ start, end }) => ({
      folded: fold(paragraph.text.slice(start, end)),
      start: paragraph.start + start,
      end: paragraph.start + end,
      number,
    }));
  });
}
