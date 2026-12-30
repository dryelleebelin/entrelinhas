import { DATE, MONEY, MONTH_NAME, NUMBER, parseDate, parseQuantity, PERCENT } from "../text/numbers";
import type { Adjustment, Clause, LateFee, LeaseRules, Penalty, PriceIndex } from "../lease/types";
import { splitSentences, type Sentence } from "./sentences";

/**
 * Uma leitura possível. `value: null` quer dizer que a cláusula existe, mas o texto é contraditório
 * ou não traz um valor seguro: a pessoa decide.
 */
type Candidate<T> = { value: T | null; score: number; first: Sentence; last: Sentence };

const find = (pattern: string, text: string) => new RegExp(pattern).exec(text);
const quantity = (text: string | undefined) => (text === undefined ? null : parseQuantity(text));
const toCents = (reais: number | null) => (reais === null ? null : Math.round(reais * 100));

const LATE = /\batras|\bmora\b|moratori|impontual|inadimpl|nao pag|apos o vencimento/;
const EXIT =
  /devolu|devolv|rescind|rescis|desocup|desist|\bsair\b|\bsaida\b|antes d[oe] (?:fim|termino|final|prazo|encerramento)|antecipad/;

/** Frase seguida das próximas da mesma cláusula, onde a regra costuma continuar. */
function withContinuation(sentences: Sentence[], index: number, stop: RegExp | null): Sentence[] {
  const clauseOf = ({ number }: Sentence) => number?.split(".")[0] ?? null;
  const first = sentences[index];
  if (first === undefined) return [];
  const window = [first];
  for (const next of sentences.slice(index + 1, index + 3)) {
    if (clauseOf(next) !== clauseOf(first) || stop?.test(next.folded)) break;
    window.push(next);
  }
  return window;
}

/** Procura um padrão nas frases, em ordem, e diz em qual delas ele apareceu. */
function findIn(sentences: Sentence[], pattern: string): { match: RegExpExecArray; at: Sentence } | null {
  for (const at of sentences) {
    const match = find(pattern, at.folded);
    if (match) return { match, at };
  }
  return null;
}

const lastOf = (first: Sentence, ...others: (Sentence | undefined)[]) =>
  others.reduce<Sentence>((last, other) => (other && other.end > last.end ? other : last), first);

/** Fica com a melhor leitura. Se as melhores discordam entre si, não escolhe nenhuma. */
function choose<T>(contract: string, candidates: Candidate<T>[]): Clause<T> {
  const best = Math.max(...candidates.map(({ score }) => score));
  const finalists = candidates.filter(({ score }) => score === best);
  const [winner] = finalists;
  if (winner === undefined) return { value: null, excerpt: null, number: null };
  const agree = finalists.every(({ value }) => JSON.stringify(value) === JSON.stringify(winner.value));
  return {
    value: agree ? winner.value : null,
    excerpt: contract.slice(winner.first.start, winner.last.end),
    number: winner.first.number,
  };
}

function readTerm(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const match = find(
    `\\b(?:prazo|duracao|dura|vale|vigora\\w*|vigera|vigencia|periodo)\\b([^.;]{0,90}?)(${NUMBER})\\s+(mes|meses|ano|anos)\\b(?:\\s+e\\s+(${NUMBER})\\s+mes(?:es)?\\b)?`,
    folded,
  );
  if (!match) return [];
  const around = folded.slice(Math.max(0, match.index - 40), match.index) + (match[1] ?? "");
  if (
    /avis|comunic|anteced|notific|reajust|corrig|cauc|garant|carenc|multa|\batras|prorrog|renov|por mais|desocup/.test(
      around,
    )
  ) {
    return [];
  }
  const isLease = /locacao|contrato|\baluga|instrumento/.test(folded);
  if (!isLease) return [];
  const amount = quantity(match[2]);
  const extra = match[4] === undefined ? 0 : quantity(match[4]);
  const unit = match[3]?.startsWith("ano") ? 12 : 1;
  const isMainTerm = /(?:prazo|duracao|vigencia)[^.;]{0,20}(?:locacao|contrato|instrumento)/.test(folded);
  return [
    {
      value: amount === null || extra === null ? null : amount * unit + extra,
      score: isMainTerm ? 2 : 1,
      first: sentence,
      last: sentence,
    },
  ];
}

function readStart(sentence: Sentence): Candidate<string>[] {
  const { folded } = sentence;
  const match =
    find(`\\bde\\s+(${DATE})\\s+(?:a|ate)\\s+(?:o\\s+dia\\s+)?${DATE}`, folded) ??
    find(
      `\\b(?:inici\\w*|comec\\w*|a partir d[eo]|entre)\\b((?:(?!termin|\\bfim\\b|encerr)[^;]){0,50}?)(${DATE})`,
      folded,
    );
  if (!match || /reajust|parcela|primeiro aluguel|\bpag/.test(folded)) return [];
  const isTerm = /prazo|locacao|contrato|vig/.test(folded);
  return [
    { value: parseDate(match[2] ?? match[1] ?? ""), score: isTerm ? 2 : 1, first: sentence, last: sentence },
  ];
}

function readRent(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  if (!/\balugue(?:l|is)\b|locatici/.test(folded)) return [];
  const match =
    find(`\\b(?:aluguel|alugueis|locatici\\w*)\\b([^;]{0,110}?)${MONEY}`, folded) ??
    find(`()${MONEY}[^.;]{0,30}?(?:mensa|por mes|ao mes)`, folded);
  if (!match) return [];
  const before = folded.slice(Math.max(0, match.index - 40), match.index) + (match[1] ?? "");
  if (/cauc|garanti|multa|descont|condomini|iptu|taxa|seguro|\batras/.test(before)) return [];
  const isMonthly = /mensa|por mes|ao mes|cada mes/.test(folded);
  const isDefinition = /alugue[^.;]{0,20}\b(?:e|sera|fica|de|no valor)\b/.test(folded);
  return [
    {
      value: toCents(quantity(match[2] ?? match[3])),
      score: 1 + Number(isMonthly) + Number(isDefinition),
      first: sentence,
      last: sentence,
    },
  ];
}

function readDueDay(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  if (!/venc|\bpag|todo dia/.test(folded) || !/alugue|cada mes|todo mes|mensa/.test(folded)) return [];
  if (LATE.test(folded) && !/alugue/.test(folded)) return [];
  const score =
    Number(/cada mes|todo mes|todo dia|do mes|mensa/.test(folded)) + Number(/alugue/.test(folded));
  if (/dias?\s+ute?is|dia\s+util/.test(folded)) {
    return [{ value: null, score, first: sentence, last: sentence }];
  }
  const match = find(
    `\\bdia\\s+(${NUMBER}|primeiro)\\s*[ºo°]?(?!\\s*[/\\d])(?!\\s+de\\s+${MONTH_NAME})`,
    folded,
  );
  if (!match) return [];
  const day = match[1] === "primeiro" ? 1 : quantity(match[1]);
  const isDay = day !== null && Number.isInteger(day) && day >= 1 && day <= 31;
  return [{ value: isDay ? day : null, score, first: sentence, last: sentence }];
}

const INDEXES: [PriceIndex, RegExp][] = [
  ["other", /ipca-(?:e\b|15)|igp-?di|\binpc\b|\bincc\b|\bivar\b|\bipc\b|salario minimo|\bdolar\b|\bselic\b/],
  ["other", /indice nacional de precos ao consumidor(?! amplo)/],
  ["IPCA", /\bipca\b(?!-(?:e\b|15))|precos ao consumidor amplo/],
  ["IGP-M", /\bigp-?\s?m\b|indice geral de precos\s*(?:do|-|–)?\s*mercado/],
];

/** Primeiro índice citado: os seguintes costumam ser só substitutos. */
function firstIndex(text: string): PriceIndex | null {
  const found = INDEXES.flatMap(([index, pattern]) => {
    const position = text.search(pattern);
    return position < 0 ? [] : [{ index, position }];
  });
  return found.sort((a, b) => a.position - b.position)[0]?.index ?? null;
}

const CAP_WORDS =
  "(?:limit\\w*|\\bteto|no maximo|maximo de|nao (?:podera |pode |deve )?(?:ultrapass\\w*|exced\\w*|super\\w*|passar\\w*))";

function readInterval(sentences: Sentence[]): { months: number | null; at: Sentence } | null {
  const yearly = findIn(sentences, "anual|(?:por|ao|cada|todo) ano\\b|todos os anos|aniversario do contrato");
  const counted = findIn(sentences, `\\b(?:cada|em)\\b[^.;]{0,20}?(${NUMBER})\\s+mes`);
  if (counted) return { months: quantity(counted.match[1]), at: counted.at };
  return yearly && { months: 12, at: yearly.at };
}

function readAdjustment(sentences: Sentence[], index: number): Candidate<Adjustment>[] {
  const first = sentences[index];
  if (!first || !/reajust|corrig|correcao|atualiz|\bsobe|aument/.test(first.folded)) return [];
  if (!/alugue|valor|reajust/.test(first.folded) || LATE.test(first.folded) || /debito/.test(first.folded))
    return [];

  const window = withContinuation(sentences, index, LATE);
  const text = window.map(({ folded }) => folded).join(" ");
  const named = window.find(({ folded }) => firstIndex(folded) !== null);
  const interval = readInterval(window);
  const cap =
    findIn(window, `${CAP_WORDS}[^.;%]{0,60}?${PERCENT}`) ?? findIn(window, `${PERCENT}[^.;]{0,10}no maximo`);
  const capPercent = cap ? quantity(`${cap.match[1]}${cap.match[2] ?? ""}`) : null;
  const hasUnreadCap = capPercent === null && find(CAP_WORDS, text) !== null;
  const hasFloor =
    /(?:o que for|prevalec\w*)[^.;]{0,25}(?:maior|superior)/.test(text) ||
    /\bminim\w*[^.;]{0,20}%/.test(text);

  const priceIndex = named ? firstIndex(named.folded) : null;
  const months = interval?.months ?? null;
  const isSafe = priceIndex !== null && months !== null && !hasUnreadCap && !hasFloor;
  return [
    {
      value: isSafe ? { index: priceIndex, everyMonths: months, capPercent } : null,
      score: Number(priceIndex !== null) + Number(interval !== null),
      first,
      last: lastOf(first, named, interval?.at, cap?.at),
    },
  ];
}

const FINE = `\\bmulta\\b((?:(?!juros)[^%;]){0,70}?)${PERCENT}`;
const INTEREST = `\\bjuros\\b((?:(?!multa)[^%;]){0,60}?)${PERCENT}\\s*(ao mes|mensa|a\\.?\\s?m\\b|por mes|ao dia|diari|a\\.?\\s?d\\b|por dia)?`;

/** Duas porcentagens de multa na mesma frase são faixas, e o site não calcula faixas. */
const hasTieredFine = (text: string) => {
  const fines = text.slice(text.search(/\bmulta\b/)).split(/juros|honorari|correcao/)[0] ?? "";
  const percents = [...fines.matchAll(new RegExp(PERCENT, "g"))].map((match) => quantity(match[1]));
  return new Set(percents).size > 1;
};

function readLate(sentences: Sentence[], index: number): Candidate<LateFee>[] {
  const first = sentences[index];
  if (!first || !LATE.test(first.folded) || !/\bmulta\b|\bjuros\b/.test(first.folded)) return [];

  const window = withContinuation(sentences, index, EXIT);
  const mentions = (pattern: RegExp) => window.some(({ folded }) => pattern.test(folded));
  const fine = findIn(window, FINE);
  const interest = findIn(window, INTEREST);

  const finePercent = fine
    ? quantity(`${fine.match[2]}${fine.match[3] ?? ""}`)
    : mentions(/\bmulta\b/)
      ? null
      : 0;
  const rate = interest ? quantity(`${interest.match[2]}${interest.match[3] ?? ""}`) : null;
  const unit = interest?.match[4] ?? (/mensa/.test(interest?.match[1] ?? "") ? "mensa" : null);
  const perMonth =
    unit === null || rate === null
      ? null
      : /dia|diari|d\b/.test(unit)
        ? Number((rate * 30).toFixed(6))
        : rate;
  const interestPercent = interest ? perMonth : mentions(/\bjuros\b/) ? null : 0;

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

const RENTS = `(${NUMBER})\\s+(?:(?:mes|meses|vezes)\\s+(?:de\\s+|do\\s+|o\\s+)?)?(?:valor\\s+(?:mensal\\s+)?do\\s+)?(?:ultimo\\s+)?alugue(?:l|is)\\b`;
const NOT_PROPORTIONAL =
  /sem (?:qualquer )?(?:reducao|desconto|proporc)|nao (?:sera |ha |havera |se aplica )?[^.;]{0,20}proporcion|independente|qualquer que seja|integral/;

function readPenalty(sentence: Sentence): { value: Penalty | null; isFound: boolean } {
  const start = sentence.folded.search(/multa|indeniz|penalidade/);
  if (start < 0) return { value: null, isFound: false };
  // O valor costuma vir depois da palavra "multa", mas "três aluguéis de multa" também existe.
  const after = sentence.folded.slice(start);
  const rents = find(RENTS, after) ?? find(RENTS, sentence.folded);
  if (rents) {
    const amount = quantity(rents[1]);
    return {
      value: amount === null ? null : { kind: "rents", rents: amount, proportional: false },
      isFound: true,
    };
  }
  const money = find(MONEY, after);
  if (money) {
    const amountCents = toCents(quantity(money[1] ?? money[2]));
    return {
      value: amountCents === null ? null : { kind: "fixed", amountCents, proportional: false },
      isFound: true,
    };
  }
  return { value: null, isFound: find(PERCENT, after) !== null };
}

function readEarlyExit(sentences: Sentence[], index: number): Candidate<Penalty>[] {
  const first = sentences[index];
  if (!first || !EXIT.test(first.folded) || /\blocador (?:pagara|devera pagar)/.test(first.folded)) return [];

  const window = withContinuation(sentences, index, LATE);
  const priced = window.find((sentence) => readPenalty(sentence).isFound);
  const at = priced ?? window.find(({ folded }) => /multa/.test(folded));
  if (!at) return [];

  const { value } = readPenalty(at);
  const settled = window.find(
    ({ folded }) => NOT_PROPORTIONAL.test(folded) || /proporc|pro rata/.test(folded),
  );
  const proportional = settled !== undefined && !NOT_PROPORTIONAL.test(settled.folded);
  // A multa que some depois de alguns meses não cabe na conta do site.
  const hasExemption = sentences.some(
    ({ folded }) =>
      /multa/.test(folded) &&
      /isent|sem (?:o pagamento d[ea] )?(?:qualquer )?multa|dispensad|nao (?:havera|sera devida|incidira|pagara)/.test(
        folded,
      ) &&
      /(?:apos|depois|decorrid|cumprid|completad|a partir)[^.;]{0,40}\bmes/.test(folded),
  );
  return [
    {
      value: value === null || hasExemption ? null : { ...value, proportional },
      score: (priced ? 2 : 0) + Number(/locatari|inquilin|\bquem\b/.test(first.folded)),
      first,
      last: lastOf(first, at, settled),
    },
  ];
}

function readNotice(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const isNotice = /\bavis|comunic|notific|anteced|previ[ao]/.test(folded) && EXIT.test(folded);
  if (
    !isNotice ||
    /visit|vistori|\bobra|reajust|venda|\blocador (?:avis|comunic|notific|devera|podera)/.test(folded)
  ) {
    return [];
  }
  const days = find(`(${NUMBER})\\s+dias\\b`, folded);
  const months = find(`(${NUMBER})\\s+mes(?:es)?\\s+de\\s+anteced`, folded);
  if (!days && !months) return [];
  return [
    {
      value: days ? quantity(days[1]) : null,
      score: 1 + Number(/anteced|previ/.test(folded)) + Number(/locatari|inquilin/.test(folded)),
      first: sentence,
      last: sentence,
    },
  ];
}

/** Localiza as regras no contrato por padrões de texto. Não calcula e não completa o que falta. */
export function readContract(contract: string): LeaseRules {
  const sentences = splitSentences(contract);
  const each = <T>(read: (sentence: Sentence) => Candidate<T>[]) => choose(contract, sentences.flatMap(read));
  const eachWindow = <T>(read: (all: Sentence[], index: number) => Candidate<T>[]) =>
    choose(
      contract,
      sentences.flatMap((_, index) => read(sentences, index)),
    );

  return {
    termMonths: each(readTerm),
    startDate: each(readStart),
    rentCents: each(readRent),
    dueDay: each(readDueDay),
    adjustment: eachWindow(readAdjustment),
    late: eachWindow(readLate),
    earlyExit: eachWindow(readEarlyExit),
    noticeDays: each(readNotice),
  };
}
