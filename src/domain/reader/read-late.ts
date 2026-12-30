import type { LateFee } from "../lease/types";
import { PERCENT } from "../text/numbers";
import { type Candidate, findIn, lastOf, quantity, topNumber, withContinuation } from "./candidates";
import type { Sentence } from "./sentences";
import { BREACH, EARLY, EXIT, isLate } from "./vocabulary";

const RATE_UNIT =
  "(ao mes|mensa|a\\.?\\s?m\\b|por mes|ao dia|diari|a\\.?\\s?d\\b|por dia|ao ano|anua|a\\.?\\s?a\\b)";
const FINE = `\\bmulta\\b(?:(?!juros)[^%;]){0,70}?${PERCENT}`;
const FINE_AFTER = `${PERCENT}\\s*,?\\s*(?:a mais\\s+)?(?:de|a titulo de)\\s+multa`;
const INTEREST = `\\bjuros\\b((?:(?!multa)[^%;]){0,60}?)${PERCENT}\\s*${RATE_UNIT}?`;
const INTEREST_AFTER = `()${PERCENT}\\s*(?:ao mes\\s+)?(?:de|a titulo de)\\s+juros[^%.;]{0,20}?${RATE_UNIT}`;

const NO_FINE = /\b(?:nao|sem)\b[^.;%]{0,25}\bmulta\b/;
const NO_INTEREST = /\b(?:nao|sem)\b[^.;%]{0,25}\bjuros\b/;

function monthlyRate(rate: number | null, unit: string | null): number | null {
  if (rate === null || unit === null) return null;
  if (/dia|diari|d$/.test(unit)) return Number((rate * 30).toFixed(6));
  if (/ano|anua|^a\.?\s?a$/.test(unit)) return Number((rate / 12).toFixed(6));
  return rate;
}

/** Duas porcentagens de multa na mesma frase são faixas, e o site não calcula faixas. */
const hasTieredFine = (text: string) => {
  const fines = text.slice(text.search(/\bmulta\b/)).split(/juros|honorari|correcao/)[0] ?? "";
  // Em "multa de 2% e mais 1% de juros", a segunda porcentagem não é outra faixa.
  const percents = [...fines.matchAll(new RegExp(`${PERCENT}(?!\\s*(?:de|a titulo de)\\s*$)`, "g"))].map(
    (match) => quantity(match[1]),
  );
  return new Set(percents).size > 1;
};

export function readLate(sentences: Sentence[], index: number): Candidate<LateFee>[] {
  const first = sentences[index];
  if (!first || !isLate(first)) return [];
  // A alínea é parte da frase que abre a cláusula, e quem lê as duas é a primeira.
  const previous = sentences[index - 1];
  if (/^[a-z]\)/.test(first.folded) && previous && topNumber(previous) === topNumber(first)) return [];
  if (BREACH.test(first.folded) || EARLY.test(first.folded)) return [];

  const window = withContinuation(sentences, index, { stop: EXIT, length: 3 });
  if (!window.some(({ folded }) => /\bmulta\b|\bjuros\b/.test(folded))) return [];
  const clause = sentences.filter(
    (other) => topNumber(first) !== null && topNumber(other) === topNumber(first),
  );
  // Zero só quando a cláusula inteira não fala do assunto: na dúvida, a pessoa decide.
  const mentions = (pattern: RegExp) => [...window, ...clause].some(({ folded }) => pattern.test(folded));
  const fine = findIn(window, FINE_AFTER) ?? findIn(window, FINE);
  const interest = findIn(window, INTEREST_AFTER) ?? findIn(window, INTEREST);

  const finePercent = fine
    ? quantity(`${fine.match[1]}${fine.match[2] ?? ""}`)
    : mentions(/\bmulta\b/) && !mentions(NO_FINE)
      ? null
      : 0;
  const rate = interest ? quantity(`${interest.match[2]}${interest.match[3] ?? ""}`) : null;
  const unit = interest?.match[4] ?? (/mensa/.test(interest?.match[1] ?? "") ? "mensa" : null);
  const interestPercent = interest
    ? monthlyRate(rate, unit)
    : mentions(/\bjuros\b/) && !mentions(NO_INTEREST)
      ? null
      : 0;

  const isSafe =
    finePercent !== null && interestPercent !== null && !window.some(({ folded }) => hasTieredFine(folded));
  return [
    {
      value: isSafe ? { finePercent, monthlyInterestPercent: interestPercent } : null,
      score: 1 + Number(fine !== null) + Number(interest !== null),
      first,
      last: lastOf(first, fine?.at, interest?.at),
    },
  ];
}
