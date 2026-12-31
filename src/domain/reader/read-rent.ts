import { MONEY, MONTH_NAME, NUMBER } from "../text/numbers";
import { type Candidate, find, quantity, toCents } from "./candidates";
import type { Sentence } from "./sentences";
import { isAbout, LATE } from "./vocabulary";

const RENT_WORDS =
  "(?:aluguel|alugueis|locatici\\w*|pela locacao|contraprestacao|(?:quantia|importancia|valor|preco|prestacao|remuneracao|renda) mensal|mensalidade)";
const DISCOUNT = /descont|abat|abono|bonific|bonus|deduc|dispensad|incentivo|adiantad|antecipa|\btira\b/;
const NOT_RENT = new RegExp(
  `primeir[oa] (?:pagamento|parcela|aluguel|mes)|\\bao custo|limpeza|manutenc|cauc|garanti|deposit|multa|penalid|indeniz|condomini|iptu|taxa|seguro|agua|energia|\\batras|${DISCOUNT.source}`,
);
/** A soma do mês junta o aluguel a outras cobranças. */
const SUM = /\btotal\b|\bsom(?:a|am|ados?)\b/;
const OTHER_BILLS = /cauc|garanti|multa|condomini|iptu|taxa|seguro|\bagua|\bluz\b|energia/;
const MONTHLY = "(?:mensa|por mes|ao mes|(?:cada|todo) mes|todos os meses)";

/** Valor do aluguel dito junto da palavra, ou um pagamento mensal que só pode ser ele. */
function findRent(sentence: Sentence): RegExpExecArray | null {
  const { folded } = sentence;
  const named =
    find(`\\b${RENT_WORDS}\\b[^;]{0,110}?${MONEY}`, folded) ?? find(`${MONEY}\\s+de\\s+aluguel`, folded);
  if (named) return named;
  if (!isAbout("rent", sentence) && !find(RENT_WORDS, folded) && !/\bpag|devid|\bvalor\b/.test(folded))
    return null;
  return find(`${MONEY}[^.;]{0,30}?${MONTHLY}`, folded) ?? find(`${MONTHLY}[^.;]{0,80}?${MONEY}`, folded);
}

export function readRent(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const match = findRent(sentence);
  if (!match) return [];
  const isNamed = find(`^${RENT_WORDS}`, match[0]) !== null;
  const end = match.index + match[0].length;
  const before = folded.slice(isNamed ? Math.max(0, match.index - 40) : 0, end);
  const after = folded.slice(end, end + 30).split(/[,;(]/)[0] ?? "";
  if (NOT_RENT.test(before) || /\bde (?:condomini|iptu|taxa|cauc|multa|descont)/.test(after)) return [];
  if (SUM.test(before) && (!/alugue/.test(match[0]) || /encargo/.test(before))) return [];
  const isMonthly = find(MONTHLY, folded) !== null;
  const isDefinition =
    /alugue[^.;]{0,20}\b(?:e|sera|fica|de|no valor)\b/.test(folded) ||
    /^aluguel(?: mensal)?\s*:?\s*r\$/.test(folded) ||
    !/alugue/.test(match[0]);
  return [
    {
      value: toCents(quantity(match[1] ?? match[2])),
      score: 1 + Number(isMonthly) + Number(isDefinition),
      first: sentence,
      last: sentence,
    },
  ];
}

const ORDINAL_DAYS = [
  "primeiro",
  "segundo",
  "terceiro",
  "quarto",
  "quinto",
  "sexto",
  "setimo",
  "oitavo",
  "nono",
  "decimo",
];
const ORDINAL = `(?:${ORDINAL_DAYS.join("|")})`;

export function readDueDay(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const isTopic = isAbout("rent", sentence);
  const isRent = find(RENT_WORDS, folded) !== null;
  if (!isTopic && !/venc|\bpag|\bquit|exigi|todo dia/.test(folded)) return [];
  if (!isTopic && !isRent && (LATE.test(folded) || OTHER_BILLS.test(folded))) return [];
  const isDiscount = DISCOUNT.test(folded.slice(0, folded.search(/\bdia\b/) + 60));
  const score =
    Number(/cada mes|todo mes|todo dia|do mes|mensa|por mes/.test(folded)) +
    Number(isRent || /venciment/.test(folded) || isTopic) -
    (isDiscount ? 2 : 0);
  const only = { score, first: sentence, last: sentence };
  if (/dias?\s+ute?is|dia\s+util/.test(folded)) return [{ value: null, ...only }];
  const match =
    find(`\\bdia\\s+(${NUMBER}|${ORDINAL})\\s*[ºo°]?(?!\\s*[/\\d])(?!\\s+de\\s+${MONTH_NAME})`, folded) ??
    find(`\\b(${ORDINAL}|\\d{1,2})\\s*[ºo°]?\\s+dia\\b`, folded);
  if (!match) return [];
  const ordinal = ORDINAL_DAYS.indexOf(match[1] ?? "") + 1;
  const day = ordinal > 0 ? ordinal : quantity(match[1]);
  const isDay = day !== null && Number.isInteger(day) && day >= 1 && day <= 31;
  return [{ value: isDay ? day : null, ...only }];
}
