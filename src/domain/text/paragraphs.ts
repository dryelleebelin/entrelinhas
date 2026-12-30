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

const ORDINAL = "(?:primeir|segund|terceir|quart|quint|sext|s[ée]tim|oitav|non)a";
const TENS = "(?:d[ée]cim|vig[ée]sim|trig[ée]sim)a";
const LABELS = [
  // "Cláusula 3ª.", "CLÁUSULA II -" e "Cláusula Décima Segunda"
  `cl[áa]usula\\s+[\\p{L}\\d]+(?:\\s+${ORDINAL})?(?:\\s*[.:–—-])?`,
  // "Art. 2º -", "Art. 2º O…" e "Item 2."
  "(?:art(?:igo)?\\.?|item)\\s*\\d+(?:\\.\\d+)*\\s*[ºo°ª]?(?:\\s*[.:–—-])?",
  // "Primeira." e "Décima segunda –"
  `(?:${TENS}(?:\\s+${ORDINAL})?|${ORDINAL})\\s*[.:–—-]`,
  // "3.", "3ª)", "10.2" e "2 -"
  "\\d+[ªº]?(?:[.)]|(?:\\.\\d+)+[.)]?)",
  "\\d{1,2}[ªº]?\\s+[–—-]",
];
const NUMBERED = new RegExp(`^(${LABELS.join("|")})\\s+`, "iu");

/** "VI - Do reajuste." é cláusula só quando nada mais tem número. Senão, é inciso da cláusula anterior. */
const ROMAN = /^([IVXL]{1,7}\s*[.)–—-])\s+/u;

/** "Cláusula Terceira pagará", no começo de uma linha quebrada, só cita a cláusula: não começa outra. */
const isCitation = ([whole, label = ""]: RegExpExecArray, text: string) =>
  /^(?:cl|art|item)/i.test(label) &&
  !/[.:–—-]$/.test(label) &&
  /^(?:\(?\p{Ll}|,)/u.test(text.slice(whole.length));

function matchLabel(text: string): RegExpExecArray | null {
  const match = NUMBERED.exec(text);
  return match && !isCitation(match, text) ? match : null;
}

export function startsClause(line: string): boolean {
  return matchLabel(line) !== null || ROMAN.test(line);
}

export function splitParagraphs(contract: string): Paragraph[] {
  const lines = [...contract.matchAll(/[^\n]+/g)];
  const isRomanOnly = lines.every((line) => matchLabel(line[0].trim()) === null);
  return lines.flatMap((line) => {
    const text = line[0].trim();
    if (text === "") return [];
    const lineStart = line.index + line[0].indexOf(text);
    const numbered = matchLabel(text) ?? (isRomanOnly ? ROMAN.exec(text) : null);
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
