import type { TextRange } from "./excerpts";

export type Paragraph = {
  /** Número como está no contrato, com a pontuação: "1.", "10.2" ou "Cláusula 3ª.". */
  label: string | null;
  text: string;
  /** Posição de `text` no contrato inteiro. */
  start: number;
};

export type KeyedRange = TextRange & { key: string };
export type Segment = { text: string; keys: string[] };

/** O segundo termo cobre "Cláusula Décima Segunda". */
const NUMBERED =
  /^(cl[áa]usula\s+[\p{L}\d]+(?:\s+(?:primeira|segunda|terceira|quarta|quinta|sexta|s[ée]tima|oitava|nona))?(?:\s*[.:–—-])?|\d+[ªº]?(?:[.)]|(?:\.\d+)+[.)]?))\s+/iu;

export function startsClause(line: string): boolean {
  return NUMBERED.test(line);
}

export function splitParagraphs(contract: string): Paragraph[] {
  return [...contract.matchAll(/[^\n]+/g)].flatMap((line) => {
    const text = line[0].trim();
    if (text === "") return [];
    const lineStart = line.index + line[0].indexOf(text);
    const numbered = NUMBERED.exec(text);
    if (!numbered) return [{ label: null, text, start: lineStart }];
    return [
      {
        label: numbered[1] ?? null,
        text: text.slice(numbered[0].length),
        start: lineStart + numbered[0].length,
      },
    ];
  });
}

/** Divide o parágrafo nas bordas dos trechos, para cada parte acender sozinha. */
export function highlightSegments(paragraph: Paragraph, ranges: KeyedRange[]): Segment[] {
  const length = paragraph.text.length;
  const local = ranges
    .map(({ start, end, key }) => ({
      key,
      start: Math.max(0, start - paragraph.start),
      end: Math.min(length, end - paragraph.start),
    }))
    .filter(({ start, end }) => start < end);

  const edges = [...new Set([0, length, ...local.flatMap(({ start, end }) => [start, end])])].sort(
    (a, b) => a - b,
  );
  return edges.slice(0, -1).map((start, index) => ({
    text: paragraph.text.slice(start, edges[index + 1]),
    keys: local.filter((range) => range.start <= start && range.end > start).map(({ key }) => key),
  }));
}
