import { monthsBetween } from "../lease/dates";
import { DATE, NUMBER, parseDate } from "../text/numbers";
import { type Candidate, find, quantity } from "./candidates";
import type { Sentence } from "./sentences";
import { isAbout } from "./vocabulary";

const LEASE_WORDS =
  "(?:prazo|tempo d[eo]|duracao|dura\\w*|vale\\w*|vigora\\w*|vigera|vigencia|periodo|perdura\\w*|locacao|locad[oa]|alugad[oa]|aluga)";
const DURATION = `(${NUMBER})\\s+(mes|meses|ano|anos)\\b(?:\\s+e\\s+(?:(meio)\\b|(${NUMBER})\\s+mes(?:es)?\\b))?`;
const OTHER_TERMS =
  /avis|comunic|anteced|notific|reajust|corrig|revis|cauc|garant|fianc|carenc|multa|\batras|\bprorrog|renov|por mais|\bcada\b|desocup|devol|vistori|reparo|pintura|\bantes\b|\bapos\b|depois|completad|vencid|decorrid|primeir|rest|\bfalt/;
const LEASE_CONTEXT = /\bloca(?:cao|d[oa]|-se)|contrato|\balug|instrumento|\bajuste\b|\busa\w*|\buso\b/;
const PERIOD = `(${DATE})[^;]{0,40}?\\b(?:a|ao|ate|e)\\b[^;]{0,40}?(${DATE})`;

function readDuration(sentence: Sentence): number | null | undefined {
  const { folded } = sentence;
  const isTopic = isAbout("term", sentence);
  const match =
    find(`\\b${LEASE_WORDS}\\b([^.;]{0,90}?)${DURATION}`, folded) ??
    (isTopic ? find(`^([^.;]{0,60}?)${DURATION}`, folded) : null) ??
    find(`\\b((?:por|durante|perfazendo|totalizando)\\s+(?:um periodo de\\s+)?)${DURATION}`, folded);
  if (!match) return undefined;
  const around = folded.slice(Math.max(0, match.index - 40), match.index) + (match[1] ?? "");
  if (OTHER_TERMS.test(around)) return undefined;
  if (!isTopic && !LEASE_CONTEXT.test(folded) && !find(DATE, folded)) return undefined;
  const isYears = match[3]?.startsWith("ano") === true;
  const amount = quantity(match[2]);
  const extra = match[4] ? (isYears ? 6 : 0.5) : match[5] === undefined ? 0 : quantity(match[5]);
  return amount === null || extra === null ? null : amount * (isYears ? 12 : 1) + extra;
}

export function readTerm(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const only = { first: sentence, last: sentence };
  const duration = readDuration(sentence);
  if (duration !== undefined) {
    const isMainTerm =
      isAbout("term", sentence) ||
      /(?:prazo|duracao|vigencia)[^.;]{0,20}(?:locacao|contrato|instrumento|aluguel)/.test(folded);
    return [
      { value: duration, score: 1 + Number(isMainTerm) + Number(find(DATE, folded) !== null), ...only },
    ];
  }
  // Sem a duração escrita, o prazo ainda sai das duas datas, se elas fecharem meses inteiros.
  const period = find(PERIOD, folded);
  if (!period || !(isAbout("term", sentence) || /locacao|contrato|vig|prazo/.test(folded))) return [];
  if (OTHER_TERMS.test(folded.slice(0, period.index))) return [];
  const [start, end] = [parseDate(period[1] ?? ""), parseDate(period[2] ?? "")];
  const months = start && end ? monthsBetween(start, end) : null;
  return months === null ? [] : [{ value: months, score: 1.5, ...only }];
}

const START_WORDS =
  "(?:inici\\w*|comec\\w*|a partir d[eo]|a contar d[aeo]|contad[oa]s? d[aeo]|desde|entre|entra(?:da)?|marco inicial)";

export function readStart(sentence: Sentence): Candidate<string>[] {
  const { folded } = sentence;
  const match =
    find(`\\bd[eo]\\s+(?:dia\\s+)?(${DATE})\\s+(?:a|ao|ate)\\s+(?:o\\s+)?(?:dia\\s+)?${DATE}`, folded) ??
    find(`\\b${START_WORDS}\\b(?:(?!termin|\\bfim\\b|encerr)[^;]){0,60}?(${DATE})`, folded);
  if (
    !match ||
    /reajust|parcela|primeiro aluguel|\bpag|vistori/.test(folded.slice(0, match.index + match[0].length))
  ) {
    return [];
  }
  const isTerm = isAbout("term", sentence) || /prazo|locacao|contrato|vig/.test(folded);
  return [{ value: parseDate(match[1] ?? ""), score: isTerm ? 2 : 1, first: sentence, last: sentence }];
}
