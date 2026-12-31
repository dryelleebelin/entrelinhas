import type { Penalty } from "../lease/types";
import { MONEY, NUMBER, PERCENT } from "../text/numbers";
import { type Candidate, find, lastOf, quantity, toCents, topNumber, withContinuation } from "./candidates";
import type { Sentence } from "./sentences";
import { ADDS_DEMAND, AFTER_PERIOD, EXEMPTION, readWaiver } from "./read-waiver";
import { BREACH, EARLY, EXIT, isAbout, isExit, LANDLORD, LATE, TENANT } from "./vocabulary";

const RENTS = `(${NUMBER})\\s+(?:(?:mes|meses|vezes)\\s+(?:de\\s+|do\\s+|o\\s+)?)?(?:valor\\s+(?:mensal\\s+)?do\\s+)?(?:ultimo\\s+)?(?:alugue(?:l|is)|mensalidades?)\\b(\\s+e\\s+meio\\b)?`;
const PENALTY = /multa|indeniz|penalidade|clausula penal|\bpena\b/;
/** Sem a palavra "multa", só vale o que se paga por sair antes. */
const COST = /\bpag|\bdever[ai]|arcar|custa|cobrad|implicara/;

const PROPORTIONAL =
  /proporc|pro rata|(?:reduz\w*|diminu\w*|descont\w*|abat\w*)[^.;]{0,60}(?:tempo|prazo|periodo|\bmes|cumprid)|correspondente a\w* (?:tempo|prazo|periodo|meses)[^.;]{0,20}(?:rest|falt)|\b1\/\d+ por mes/;
const NOT_PROPORTIONAL =
  /sem (?:qualquer )?(?:reducao|desconto|proporc)|nao (?:sera |ha |havera |se aplica )?[^.;]{0,20}proporcion|(?:nao|sem) (?:se |sera |havera )?(?:qualquer )?(?:reduz|diminu|abat|descont)|independente\w* d[oea]s? (?:tempo|prazo|periodo|mes)|qualquer que seja|nao import\w*|\bintegral|por inteiro/;

const penaltyStart = (sentence: Sentence) => {
  const named = sentence.folded.search(PENALTY);
  const isAboutLeaving = EARLY.test(sentence.folded) || isAbout("penalty", sentence);
  return named >= 0 || !isAboutLeaving ? named : sentence.folded.search(COST);
};

function readPenalty(sentence: Sentence): { value: Penalty | null; isFound: boolean } {
  const start = penaltyStart(sentence);
  if (start < 0) return { value: null, isFound: false };
  // O valor costuma vir depois da palavra "multa", mas "três aluguéis de multa" também existe.
  const after = sentence.folded.slice(start);
  const isShare = find(`${PERCENT}\\s+d[eoa]s?\\b`, after) !== null;
  const rents = find(RENTS, after) ?? find(RENTS, sentence.folded);
  if (rents && !isShare) {
    const amount = quantity(rents[1]);
    return {
      value:
        amount === null
          ? null
          : { kind: "rents", rents: amount + (rents[2] === undefined ? 0 : 0.5), proportional: false },
      isFound: true,
    };
  }
  const money = find(MONEY, after) ?? find(`${MONEY}\\s+de\\s+(?:multa|indeniz)`, sentence.folded);
  if (money && !isShare) {
    const amountCents = toCents(quantity(money[1] ?? money[2]));
    return {
      value: amountCents === null ? null : { kind: "fixed", amountCents, proportional: false },
      isFound: true,
    };
  }
  return { value: null, isFound: find(PERCENT, after) !== null };
}

/** "Dará causa à rescisão e a multa": a rescisão é castigo, não a saída de quem aluga. */
const isForOtherCause = (sentence: Sentence) =>
  !isAbout("exit", sentence) &&
  !TENANT.test(sentence.folded) &&
  !EXIT.test(sentence.folded.replace(/rescis\w*|resili\w*/g, ""));

export function readEarlyExit(sentences: Sentence[], index: number): Candidate<Penalty>[] {
  const first = sentences[index];
  if (!first || !isExit(first)) return [];
  const isEarly = EARLY.test(first.folded);
  if (BREACH.test(first.folded) && !isEarly) return [];
  if (!isEarly && isForOtherCause(first)) return [];
  if (find(`\\b${LANDLORD} (?:pagara|devera pagar)`, first.folded)) return [];

  const stop = new RegExp(`${LATE.source}|${BREACH.source}`);
  const window = withContinuation(sentences, index, { stop, length: 4 });
  const priced = window.find((sentence) => readPenalty(sentence).isFound);
  const at = priced ?? window.find(({ folded }) => PENALTY.test(folded));
  if (!at) return [];

  const { value } = readPenalty(at);
  const settled = window.find(({ folded }) => NOT_PROPORTIONAL.test(folded) || PROPORTIONAL.test(folded));
  const proportional = settled !== undefined && !NOT_PROPORTIONAL.test(settled.folded);
  // "3 aluguéis no primeiro ano, 2 no segundo": o site não calcula degraus.
  const amounts = window.flatMap(({ folded }) =>
    [...folded.matchAll(new RegExp(RENTS, "g"))].map((match) => quantity(match[1])),
  );
  const hasSteps = new Set(amounts).size > 1;
  const clause = topNumber(first);
  const exemptions = sentences.filter(
    (sentence) =>
      /multa/.test(sentence.folded) &&
      (EXIT.test(sentence.folded) || (clause !== null && topNumber(sentence) === clause)) &&
      EXEMPTION.test(sentence.folded) &&
      AFTER_PERIOD.test(sentence.folded),
  );
  // Só vale a isenção escrita junto da multa, sem outra exigência na frase seguinte.
  const [exemption] = exemptions;
  const isClear =
    exemption !== undefined &&
    exemptions.length === 1 &&
    window.includes(exemption) &&
    !ADDS_DEMAND.test(sentences[sentences.indexOf(exemption) + 1]?.folded ?? "");
  const waiver = isClear ? readWaiver(exemption) : null;
  const isUnsafe = hasSteps || (exemption !== undefined && waiver === null);
  return [
    {
      value: value === null || isUnsafe ? null : { ...value, proportional, ...(waiver && { waiver }) },
      score:
        (priced ? 2 : 0) +
        Number(EXIT.test(first.folded)) +
        Number(isEarly) +
        Number(TENANT.test(first.folded) || /\bquem\b/.test(first.folded)),
      first,
      last: lastOf(first, at, settled, exemption && window.includes(exemption) ? exemption : undefined),
    },
  ];
}
