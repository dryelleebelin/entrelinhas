import type { Clause } from "../lease/types";
import { parseQuantity } from "../text/numbers";
import type { Sentence } from "./sentences";

/**
 * Uma leitura possível. `value: null` quer dizer que a cláusula existe, mas o texto é contraditório
 * ou não traz um valor seguro: a pessoa decide.
 */
export type Candidate<T> = { value: T | null; score: number; first: Sentence; last: Sentence };

export const find = (pattern: string, text: string) => new RegExp(pattern).exec(text);
export const quantity = (text: string | undefined) => (text === undefined ? null : parseQuantity(text));
export const toCents = (reais: number | null) => (reais === null ? null : Math.round(reais * 100));

export const topNumber = ({ number }: Pick<Sentence, "number">) => number?.split(".")[0] ?? null;

const REFERS_BACK = /^(?:paragrafo|§|ess[ae]s?|est[ae]s?|tal|tais|[ao] (?:multa|penalidade|valor))\b/;

/** Sem numeração, cada linha é um assunto, a menos que ela retome a anterior. */
const isSameClause = (first: Sentence, next: Sentence) =>
  topNumber(first) === null
    ? topNumber(next) === null && (next.line === first.line || REFERS_BACK.test(next.folded))
    : topNumber(next) === topNumber(first);

/** Frase seguida das próximas da mesma cláusula, onde a regra costuma continuar. */
export function withContinuation(
  sentences: Sentence[],
  index: number,
  { stop, length }: { stop: RegExp; length: number },
): Sentence[] {
  const first = sentences[index];
  if (first === undefined) return [];
  const window = [first];
  for (const next of sentences.slice(index + 1, index + 1 + length)) {
    if (!isSameClause(first, next) || stop.test(next.folded)) break;
    window.push(next);
  }
  return window;
}

/** Procura um padrão nas frases, em ordem, e diz em qual delas ele apareceu. */
export function findIn(
  sentences: Sentence[],
  pattern: string,
): { match: RegExpExecArray; at: Sentence } | null {
  for (const at of sentences) {
    const match = find(pattern, at.folded);
    if (match) return { match, at };
  }
  return null;
}

export const lastOf = (first: Sentence, ...others: (Sentence | undefined)[]) =>
  others.reduce<Sentence>((last, other) => (other && other.end > last.end ? other : last), first);

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Fica com a melhor leitura. Se as melhores discordam entre si, não escolhe nenhuma. */
export function choose<T>(contract: string, candidates: Candidate<T>[]): Clause<T> {
  const best = Math.max(...candidates.map(({ score }) => score));
  const finalists = candidates.filter(({ score }) => score === best);
  const [first] = finalists;
  if (first === undefined) return { value: null, excerpt: null, number: null };
  const agree = finalists.every(({ value }) => isSame(value, first.value));
  // O quadro resumo repete a regra. Entre os dois, a cláusula numerada é a que vale como prova.
  const numbered = candidates
    .filter(({ value, first: { number } }) => number !== null && isSame(value, first.value))
    .sort((a, b) => b.score - a.score)[0];
  const winner = agree && first.first.number === null && numbered ? numbered : first;
  return {
    value: agree ? winner.value : null,
    excerpt: contract.slice(winner.first.start, winner.last.end),
    number: winner.first.number,
  };
}
