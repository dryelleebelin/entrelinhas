import type { Adjustment, PriceIndex } from "../lease/types";
import { NUMBER, PERCENT } from "../text/numbers";
import { type Candidate, find, findIn, lastOf, quantity, withContinuation } from "./candidates";
import type { Sentence } from "./sentences";
import { isAbout, LATE } from "./vocabulary";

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

const ADJUST = /reajust|corrig|correcao|atualiz|\bsobe|aument|\brevist|recompo|majorad|variacao|acompanhar/;
const RENT = /alugue|valor|quantia|contraprestac|remunerac|preco|prestac/;

const CAP_WORDS =
  "(?:limit\\w*|\\bteto|no maximo|maximo de|nao (?:pod\\w* |deve )?(?:[^.;%]{0,25}?)(?:ultrapass\\w*|exced\\w*|super\\w*|passar\\w*))";

function readInterval(sentences: Sentence[]): { months: number | null; at: Sentence } | null {
  const yearly = findIn(sentences, "anual|(?:por|cada|todo) ano\\b|todos os anos|aniversario do contrato");
  const counted = findIn(sentences, `\\b(?:cada|em)\\b[^.;]{0,20}?(${NUMBER})\\s+mes`);
  const years = findIn(sentences, `\\bcada\\b[^.;]{0,20}?(${NUMBER})\\s+anos?\\b`);
  if (counted) return { months: quantity(counted.match[1]), at: counted.at };
  if (years) {
    const amount = quantity(years.match[1]);
    return { months: amount === null ? null : amount * 12, at: years.at };
  }
  return yearly && { months: 12, at: yearly.at };
}

export function readAdjustment(sentences: Sentence[], index: number): Candidate<Adjustment>[] {
  const first = sentences[index];
  if (!first) return [];
  const isTopic = isAbout("adjustment", first);
  const isChange =
    ADJUST.test(first.folded) && (RENT.test(first.folded) || firstIndex(first.folded) !== null);
  if ((!isTopic && !isChange) || LATE.test(first.folded) || /debito/.test(first.folded)) return [];

  const window = withContinuation(sentences, index, { stop: LATE, length: 2 });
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
