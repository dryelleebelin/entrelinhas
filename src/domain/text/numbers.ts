import { isIsoDate } from "../lease/dates";

const WORDS: Record<string, number> = {
  meio: 0.5,
  meia: 0.5,
  zero: 0,
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  quatorze: 14,
  catorze: 14,
  quinze: 15,
  dezesseis: 16,
  dezessete: 17,
  dezoito: 18,
  dezenove: 19,
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
  cem: 100,
  cento: 100,
  duzentos: 200,
  trezentos: 300,
  quatrocentos: 400,
  quinhentos: 500,
  seiscentos: 600,
  setecentos: 700,
  oitocentos: 800,
  novecentos: 900,
  mil: 1000,
};
const MONTHS = [
  "janeiro",
  "fevereiro",
  "marco",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

const word = `(?:${Object.keys(WORDS).join("|")})\\b`;
/** O limite de palavras cobre centenas de milhares e impede que um texto repetitivo trave a busca. */
const inWords = `\\b${word}(?:(?:\\s+e\\s+|\\s*,\\s*|\\s+)${word}){0,11}`;
const inDigits = "(?<![\\d.,/])\\d(?:[\\d.]*\\d)?(?:,\\d+)?";

/** Número em algarismos ou por extenso, com o extenso entre parênteses quando houver. */
export const NUMBER = `(?:${inDigits}|${inWords})(?:\\s*\\([^)]*\\))?`;
export const PERCENT = `(${NUMBER})\\s*(?:%|por cento)(\\s*\\([^)]*\\))?`;
export const MONEY = `(?:r\\$\\s*(${NUMBER})|(${NUMBER})\\s+reais)`;
const day = `(?:\\d{1,2}\\s*[ºo°]?|primeiro|${inWords})`;
export const DATE = `(?:${day}\\s+de\\s+(?:${MONTHS.join("|")})\\s+de\\s+(?:\\d{4}|${inWords})|(?<![\\d./-])\\d{1,2}[ºo°]?[/.-]\\d{1,2}[/.-](?:\\d{4}|\\d{2})(?!\\d))`;
export const MONTH_NAME = `(?:${MONTHS.join("|")})`;

/** Minúsculas sem acento, com o mesmo tamanho do original: as posições continuam valendo. */
export function fold(text: string): string {
  return Array.from({ length: text.length }, (_, index) => {
    // O traço dos formulários preenchidos à mão, como em "R$ _980,00_", vale como espaço.
    const character = text.charAt(index).replace("_", " ");
    const plain = character.normalize("NFD").charAt(0).toLowerCase();
    return plain.length === 1 ? plain : character;
  }).join("");
}

function parseWords(text: string): number | null {
  let total = 0;
  let group = 0;
  for (const token of text.split(/\s+e\s+|\s*,\s*|\s+/)) {
    const value = WORDS[token];
    if (value === undefined) return null;
    if (value === 1000) {
      total += (group || 1) * 1000;
      group = 0;
    } else {
      group += value;
    }
  }
  return total + group;
}

function parseDigits(text: string): number {
  // Ponto seguido de três dígitos separa milhar. Qualquer outro ponto é decimal, como em "1.5%".
  return Number(text.replace(/\.(?=\d{3}(?!\d))/g, "").replace(",", "."));
}

/** Valor do extenso entre parênteses, ou `null` se ali não há um número para comparar. */
function parseSpelledOut(text: string): number | null {
  if (/centesim|milesim|decim|virgula/.test(text)) return null;
  const [whole, cents] = text.split(/\s+rea(?:l|is)(?:\s+e\s+|\s*$)/);
  const start = new RegExp(`^\\s*(${inWords})`).exec(whole ?? "")?.[1];
  const value = start === undefined ? null : parseWords(start);
  if (value === null || !cents?.includes("centavo")) return value;
  const fraction = new RegExp(`^(${inWords})`).exec(cents)?.[1];
  return value + (fraction === undefined ? 0 : (parseWords(fraction) ?? 0) / 100);
}

/** Lê um número de um texto já passado por `fold`. Se número e extenso discordam, devolve `null`. */
export function parseQuantity(text: string): number | null {
  const parts = /^\s*([^(]+?)\s*(?:\(([^)]*)\))?\s*$/.exec(text);
  const main = parts?.[1];
  if (main === undefined) return null;
  const value = /^\d/.test(main) ? parseDigits(main) : parseWords(main);
  const spelled = parts?.[2] === undefined ? null : parseSpelledOut(parts[2]);
  if (value === null || Number.isNaN(value) || (spelled !== null && spelled !== value)) return null;
  return value;
}

const dayOrYear = (text: string) =>
  text === "primeiro" ? 1 : /^\d/.test(text) ? Number(text) : parseWords(text);

/** Data de um texto já passado por `fold`, no formato AAAA-MM-DD. */
export function parseDate(text: string): string | null {
  const written = /^(\d{1,2}(?=\s*[ºo°]?\s)|[a-z\s]+?)(?:(?<=\d)\s*[ºo°])?\s+de\s+([a-z]+)\s+de\s+(.+)$/.exec(
    text,
  );
  const numeric = /^(\d{1,2})[ºo°]?[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(text);
  const [, dayText, month, yearText] = written ?? numeric ?? [];
  if (dayText === undefined || month === undefined || yearText === undefined) return null;
  const monthNumber = written ? MONTHS.indexOf(month) + 1 : Number(month);
  const year = dayOrYear(yearText);
  // "10/02/27" é 2027: contrato de aluguel não vem do século passado.
  const fullYear = year !== null && yearText.length === 2 ? 2000 + year : year;
  const pad = (value: number | null) => String(value).padStart(2, "0");
  const date = `${fullYear}-${pad(monthNumber)}-${pad(dayOrYear(dayText))}`;
  return isIsoDate(date) ? date : null;
}

/** Todos os valores em dinheiro de um trecho, em centavos. Valor contraditório fica de fora. */
export function moneyIn(text: string): number[] {
  return [...fold(text).matchAll(new RegExp(MONEY, "g"))].flatMap((match) => {
    const reais = parseQuantity(match[1] ?? match[2] ?? "");
    return reais === null ? [] : [Math.round(reais * 100)];
  });
}
