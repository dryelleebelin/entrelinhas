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

const LATE = /\batras|\bmora\b|moratori|impontual|inadimpl|nao pag|apos o vencimento|vencido e nao/;
const EXIT =
  /devolu|devolv|rescind|rescis|resili|desocup|desist|\bsair|\bsaida\b|restitui\w* o imovel|(?:deixar|entregar) (?:o imovel|a casa|o apartamento|a kitnet|as chaves)|antes d[oe] (?:fim|termino|final|prazo|encerramento|vencimento do prazo)|antecipad/;
/** Multa por descumprir outra coisa: não é a de saída nem a de atraso. */
const BREACH = /infra[ct]|infring|descumpr|viola/;

/** Títulos de cláusula que dizem do que tratam as frases curtas dentro dela. */
const TOPICS = {
  term: /prazo|duracao|vigencia|periodo/,
  rent: /alugue|preco|\bvalor|locativ|locatici|pagamento|vencimento/,
  late: /atras|\bmora\b|inadimpl|impontual/,
  adjustment: /reajust|correcao|atualiz/,
  exit: /rescis|resili|devolu|saida|encerr|desocup|denuncia|antecipad/,
};
const isAbout = (topic: keyof typeof TOPICS, { heading }: Sentence) => TOPICS[topic].test(heading);
const isLate = (sentence: Sentence) => LATE.test(sentence.folded) || isAbout("late", sentence);
const isExit = (sentence: Sentence) => EXIT.test(sentence.folded) || isAbout("exit", sentence);

const topNumber = ({ number }: Pick<Sentence, "number">) => number?.split(".")[0] ?? null;

/** Frase seguida das próximas da mesma cláusula, onde a regra costuma continuar. */
function withContinuation(sentences: Sentence[], index: number, stop: RegExp | null): Sentence[] {
  const first = sentences[index];
  if (first === undefined) return [];
  const window = [first];
  for (const next of sentences.slice(index + 1, index + 3)) {
    if (topNumber(next) !== topNumber(first) || stop?.test(next.folded)) break;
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

const LEASE_WORDS =
  "(?:prazo|duracao|dura\\w*|vale\\w*|vigora\\w*|vigera|vigencia|periodo|locacao|locad[oa]|alugad[oa]|aluga)";
const DURATION = `(${NUMBER})\\s+(mes|meses|ano|anos)\\b(?:\\s+e\\s+(${NUMBER})\\s+mes(?:es)?\\b)?`;
const OTHER_TERMS =
  /avis|comunic|anteced|notific|reajust|corrig|cauc|garant|fianc|carenc|multa|\batras|\bprorrog|renov|por mais|\bcada\b|desocup|devol|vistori|reparo|pintura/;

function readTerm(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const isTopic = isAbout("term", sentence);
  const match =
    find(`\\b${LEASE_WORDS}\\b([^.;]{0,90}?)${DURATION}`, folded) ??
    (isTopic ? find(`^([^.;]{0,60}?)${DURATION}`, folded) : null);
  if (!match) return [];
  const around = folded.slice(Math.max(0, match.index - 40), match.index) + (match[1] ?? "");
  if (OTHER_TERMS.test(around)) return [];
  if (!isTopic && !/locacao|contrato|\balug|instrumento/.test(folded)) return [];
  const amount = quantity(match[2]);
  const extra = match[4] === undefined ? 0 : quantity(match[4]);
  const unit = match[3]?.startsWith("ano") ? 12 : 1;
  const isMainTerm = /(?:prazo|duracao|vigencia)[^.;]{0,20}(?:locacao|contrato|instrumento|aluguel)/.test(
    folded,
  );
  return [
    {
      value: amount === null || extra === null ? null : amount * unit + extra,
      score: isMainTerm || isTopic ? 2 : 1,
      first: sentence,
      last: sentence,
    },
  ];
}

const START_WORDS = "(?:inici\\w*|comec\\w*|a partir d[eo]|a contar d[eo]|contad[oa]s? d[eo]|desde|entre)";

function readStart(sentence: Sentence): Candidate<string>[] {
  const { folded } = sentence;
  const match =
    find(`\\bde\\s+(${DATE})\\s+(?:a|ate)\\s+(?:o\\s+dia\\s+)?${DATE}`, folded) ??
    find(`\\b${START_WORDS}\\b((?:(?!termin|\\bfim\\b|encerr)[^;]){0,50}?)(${DATE})`, folded);
  if (
    !match ||
    /reajust|parcela|primeiro aluguel|\bpag|vistori/.test(folded.slice(0, match.index + match[0].length))
  ) {
    return [];
  }
  const isTerm = isAbout("term", sentence) || /prazo|locacao|contrato|vig/.test(folded);
  return [
    { value: parseDate(match[2] ?? match[1] ?? ""), score: isTerm ? 2 : 1, first: sentence, last: sentence },
  ];
}

const RENT_WORDS =
  "(?:aluguel|alugueis|locatici\\w*|pela locacao|(?:quantia|importancia|valor|preco|prestacao) mensal|mensalidade)";
const NOT_RENT =
  /cauc|garanti|multa|descont|abat|abono|bonific|condomini|iptu|taxa|seguro|agua|energia|\batras/;

function readRent(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const isTopic = isAbout("rent", sentence);
  const match =
    find(`\\b${RENT_WORDS}\\b([^;]{0,110}?)${MONEY}`, folded) ??
    (isTopic || find(RENT_WORDS, folded)
      ? find(`()${MONEY}[^.;]{0,30}?(?:mensa|por mes|ao mes)`, folded)
      : null);
  if (!match) return [];
  const end = match.index + match[0].length;
  const before = folded.slice(Math.max(0, match.index - 40), match.index) + (match[1] ?? "");
  const after = folded.slice(end, end + 30).split(/[,;(]/)[0] ?? "";
  if (NOT_RENT.test(before) || /\bde (?:condomini|iptu|taxa|cauc|multa|descont)/.test(after)) return [];
  const isMonthly = /mensa|por mes|ao mes|cada mes/.test(folded);
  const isDefinition =
    /alugue[^.;]{0,20}\b(?:e|sera|fica|de|no valor)\b/.test(folded) || !/alugue/.test(match[0]);
  return [
    {
      value: toCents(quantity(match[2] ?? match[3])),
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

function readDueDay(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const isTopic = isAbout("rent", sentence);
  if (!isTopic && !/venc|\bpag|todo dia/.test(folded)) return [];
  if (!isTopic && !/alugue|cada mes|todo mes|mensa|por mes|mes seguinte|todo dia/.test(folded)) return [];
  if (LATE.test(folded) && !/alugue/.test(folded)) return [];
  const isDiscount = /descont|abat|abono|bonific/.test(folded.slice(0, folded.search(/\bdia\b/) + 40));
  const score =
    Number(/cada mes|todo mes|todo dia|do mes|mensa|por mes/.test(folded)) +
    Number(/alugue|venciment/.test(folded + sentence.heading)) -
    (isDiscount ? 2 : 0);
  if (/dias?\s+ute?is|dia\s+util/.test(folded)) {
    return [{ value: null, score, first: sentence, last: sentence }];
  }
  const match =
    find(`\\bdia\\s+(${NUMBER}|${ORDINAL})\\s*[ºo°]?(?!\\s*[/\\d])(?!\\s+de\\s+${MONTH_NAME})`, folded) ??
    find(`\\b(${ORDINAL})\\s+dia\\b`, folded);
  if (!match) return [];
  const ordinal = ORDINAL_DAYS.indexOf(match[1] ?? "") + 1;
  const day = ordinal > 0 ? ordinal : quantity(match[1]);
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
  if (!first) return [];
  const isTopic = isAbout("adjustment", first);
  if (!isTopic && !/reajust|corrig|correcao|atualiz|\bsobe|aument/.test(first.folded)) return [];
  if (
    (!isTopic && !/alugue|valor|reajust/.test(first.folded)) ||
    LATE.test(first.folded) ||
    /debito/.test(first.folded)
  )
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

const RATE_UNIT =
  "(ao mes|mensa|a\\.?\\s?m\\b|por mes|ao dia|diari|a\\.?\\s?d\\b|por dia|ao ano|anua|a\\.?\\s?a\\b)";
const FINE = `\\bmulta\\b(?:(?!juros)[^%;]){0,70}?${PERCENT}`;
const FINE_AFTER = `${PERCENT}\\s*(?:de|a titulo de)\\s+multa`;
const INTEREST = `\\bjuros\\b((?:(?!multa)[^%;]){0,60}?)${PERCENT}\\s*${RATE_UNIT}?`;
const INTEREST_AFTER = `()${PERCENT}\\s*(?:ao mes\\s+)?(?:de|a titulo de)\\s+juros[^%.;]{0,20}?${RATE_UNIT}`;

function monthlyRate(rate: number | null, unit: string | null): number | null {
  if (rate === null || unit === null) return null;
  if (/dia|diari|d$/.test(unit)) return Number((rate * 30).toFixed(6));
  if (/ano|anua|^a\.?\s?a$/.test(unit)) return Number((rate / 12).toFixed(6));
  return rate;
}

/** Duas porcentagens de multa na mesma frase são faixas, e o site não calcula faixas. */
const hasTieredFine = (text: string) => {
  const fines = text.slice(text.search(/\bmulta\b/)).split(/juros|honorari|correcao/)[0] ?? "";
  const percents = [...fines.matchAll(new RegExp(PERCENT, "g"))].map((match) => quantity(match[1]));
  return new Set(percents).size > 1;
};

function readLate(sentences: Sentence[], index: number): Candidate<LateFee>[] {
  const first = sentences[index];
  if (!first || !isLate(first) || !/\bmulta\b|\bjuros\b/.test(first.folded)) return [];
  if (BREACH.test(first.folded)) return [];

  const window = withContinuation(sentences, index, EXIT);
  const mentions = (pattern: RegExp) => window.some(({ folded }) => pattern.test(folded));
  const fine = findIn(window, FINE_AFTER) ?? findIn(window, FINE);
  const interest = findIn(window, INTEREST_AFTER) ?? findIn(window, INTEREST);

  const finePercent = fine
    ? quantity(`${fine.match[1]}${fine.match[2] ?? ""}`)
    : mentions(/\bmulta\b/)
      ? null
      : 0;
  const rate = interest ? quantity(`${interest.match[2]}${interest.match[3] ?? ""}`) : null;
  const unit = interest?.match[4] ?? (/mensa/.test(interest?.match[1] ?? "") ? "mensa" : null);
  const interestPercent = interest ? monthlyRate(rate, unit) : mentions(/\bjuros\b/) ? null : 0;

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

const RENTS = `(${NUMBER})\\s+(?:(?:mes|meses|vezes)\\s+(?:de\\s+|do\\s+|o\\s+)?)?(?:valor\\s+(?:mensal\\s+)?do\\s+)?(?:ultimo\\s+)?(?:alugue(?:l|is)|mensalidades?)\\b`;
const PROPORTIONAL = /proporc|pro rata|(?:reduz\w*|diminu\w*)[^.;]{0,40}(?:tempo|prazo|periodo|mes)/;
const NOT_PROPORTIONAL =
  /sem (?:qualquer )?(?:reducao|desconto|proporc)|nao (?:sera |ha |havera |se aplica )?[^.;]{0,20}proporcion|independente\w* d[oea]s? (?:tempo|prazo|periodo|mes)|qualquer que seja|\bintegral|por inteiro/;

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
  if (
    !first ||
    !isExit(first) ||
    BREACH.test(first.folded) ||
    /\blocador (?:pagara|devera pagar)/.test(first.folded)
  )
    return [];

  const window = withContinuation(sentences, index, new RegExp(`${LATE.source}|${BREACH.source}`));
  const priced = window.find((sentence) => readPenalty(sentence).isFound);
  const at = priced ?? window.find(({ folded }) => /multa/.test(folded));
  if (!at) return [];

  const { value } = readPenalty(at);
  const settled = window.find(({ folded }) => NOT_PROPORTIONAL.test(folded) || PROPORTIONAL.test(folded));
  const proportional = settled !== undefined && !NOT_PROPORTIONAL.test(settled.folded);
  // A multa que some depois de alguns meses não cabe na conta do site.
  const clause = topNumber(first);
  const hasExemption = sentences.some(
    ({ folded, ...sentence }) =>
      /multa/.test(folded) &&
      (EXIT.test(folded) || (clause !== null && topNumber(sentence) === clause)) &&
      /isent|sem (?:o pagamento d[ea] )?(?:qualquer )?multa|dispensad|nao (?:havera|sera devida|incidira|pagara)/.test(
        folded,
      ) &&
      /(?:apos|depois|decorrid|cumprid|completad|a partir)[^.;]{0,40}\bmes/.test(folded),
  );
  return [
    {
      value: value === null || hasExemption ? null : { ...value, proportional },
      score:
        (priced ? 2 : 0) +
        Number(EXIT.test(first.folded)) +
        Number(/locatari|inquilin|\bquem\b/.test(first.folded)),
      first,
      last: lastOf(first, at, settled),
    },
  ];
}

const OTHER_NOTICES =
  /visit|vistori|\bobra|reajust|venda|interessad|defeit|reparo|consert|boleto|fiador|\bseguro\b|locador(?:a|es|as)?\s+(?:\w+\s+){0,2}(?:avis|comunic|notific)|^(?:o|a|os|as) locador/;

function readNotice(sentence: Sentence): Candidate<number>[] {
  const { folded } = sentence;
  const isTenant = /locatari|inquilin/.test(folded);
  const isWarning = /\bavis|comunic|notific|anteced|previ[ao]/.test(folded);
  // Fora do assunto da saída, só vale o aviso com antecedência dado por quem aluga.
  const isLeaving =
    isExit(sentence) || (isTenant && /anteced|previ[ao]/.test(folded) && !/renov|prorrog/.test(folded));
  if (!isWarning || !isLeaving || OTHER_NOTICES.test(folded)) return [];
  const days = find(`(${NUMBER})\\s+dias\\b`, folded);
  const months = find(`(${NUMBER})\\s+mes(?:es)?\\s+de\\s+anteced`, folded);
  if (!days && !months) return [];
  return [
    {
      value: days ? quantity(days[1]) : null,
      score:
        1 + Number(EXIT.test(folded)) + Number(/anteced|previ[ao]|\bantes\b/.test(folded)) + Number(isTenant),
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
