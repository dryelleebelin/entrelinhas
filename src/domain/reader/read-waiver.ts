import type { Waiver } from "../lease/types";
import { NUMBER, PERCENT } from "../text/numbers";
import { find, quantity } from "./candidates";
import { ORDINALS, type Sentence } from "./sentences";
import { LANDLORD } from "./vocabulary";

export const EXEMPTION =
  /isent|(?:sem|livre de) (?:o pagamento d[ea] )?(?:qualquer )?multa|dispensad|nao (?:havera|sera devida|incidira|pagara)(?! (?:qualquer )?(?:reducao|desconto|abatimento))/;
/** Fala de tempo cumprido, mesmo sem dizer quanto. Sem um número claro, a isenção não é lida. */
export const AFTER_PERIOD =
  /(?:apos|depois|decorrid|cumprid|completad|a partir)[^.;]{0,40}\b(?:mes|anos?\b)|\b(?:mes(?:es)?|anos?) (?:cumprid|complet|decorrid)|(?:apos|depois d) ?(?:ess[ea]|est[ea]) (?:periodo|prazo|tempo)|\b(?:cumpr|complet|permanec)[^.;]{0,30}\b(?:mes|anos?\b)/;

const START = "(apos|depois d[eo]|decorrid\\w+|cumprid\\w+|completad\\w+|a partir d[eo])";
const ORDINAL_WORD = "(?:primeir|segund|terceir|quart|quint|sext|setim|oitav|non|decim|vigesim|trigesim)o";
const ORDINAL = `(?:\\d+\\s*[ºo°]|${ORDINAL_WORD}(?:\\s+${ORDINAL_WORD})?)`;

/** "12º" ou "vigesimo quinto". */
const parseOrdinal = (text: string) =>
  /^\d/.test(text)
    ? Number.parseInt(text, 10)
    : text.split(/\s+/).reduce((sum, word) => sum + (ORDINALS[word.replace(/o$/, "a")] ?? 0), 0);

/** Quantos meses precisam ser cumpridos. "A partir do 13º mês" pede 12 meses completos. */
function readPeriod(folded: string): number | null {
  const [, start = "", ordinal, ordinalUnit = ""] =
    find(`${START}\\s+(?:o\\s+)?(${ORDINAL})\\s+(mes|ano)\\b`, folded) ?? [];
  const [, , cardinal, cardinalUnit = ""] =
    find(`${START}[^.;,]{0,30}?\\s(${NUMBER})\\s+(mes(?:es)?|anos?)\\b`, folded) ?? [];
  const count =
    ordinal === undefined
      ? quantity(cardinal)
      : parseOrdinal(ordinal) - (start.startsWith("a partir") ? 1 : 0);
  const unit = ordinal === undefined ? cardinalUnit : ordinalUnit;
  return count === null ? null : count * (unit.startsWith("ano") ? 12 : 1);
}

const NOTICE = /\bavis|pre-avis|comuni|notific|anteced/;
const CONDITION = /desde que|contanto|condicion|mediante/;
/** Outra exigência além do aviso: o site não tem como saber se a pessoa cumpre. */
const OTHER_CONDITION =
  /quit|adimpl|em dia\b|debit|divid|transfer|empreg|trabalho|\bvend|vistori|pintur|substitu|salvo|exceto|\bpagando|mediante (?:o )?pagamento/;
const ANOTHER_DEMAND = `\\be\\s+(?!com\\b|por\\b|previ|expres|escrit|formal|${NUMBER})`;
const PARTIAL = `(?:isent|dispensad)\\w*\\s+(?:d[eoa]\\s+)?(?:${PERCENT}|metade|parte)`;
const NEGATED = "\\bnao\\s+[^.;,]{0,15}(?:isent|dispensad)";
const FOR_OTHERS = `\\b(?:${LANDLORD}|fiador\\w*)\\s+[^.;,]{0,15}(?:isent|dispensad)`;

/** Lê "após 12 meses, isento da multa, com aviso de 30 dias". Com qualquer outra condição, devolve `null`. */
export function readWaiver({ folded }: Sentence): Waiver | null {
  if (OTHER_CONDITION.test(folded)) return null;
  if ([PARTIAL, NEGATED, FOR_OTHERS].some((pattern) => find(pattern, folded))) return null;
  const afterMonths = readPeriod(folded);
  if (afterMonths === null || afterMonths < 1) return null;

  const condition = folded.search(CONDITION);
  if (condition >= 0 && find(ANOTHER_DEMAND, folded.slice(condition))) return null;
  if (!NOTICE.test(folded)) {
    const isConditional =
      condition >= 0 || /\b(?:se|caso|quando)\b/.test(folded.slice(folded.search(EXEMPTION)));
    return isConditional ? null : { afterMonths, noticeDays: null };
  }
  const days = [...folded.matchAll(new RegExp(`(${NUMBER})\\s+dias\\b`, "g"))].map((match) =>
    quantity(match[1]),
  );
  const [noticeDays = null] = days;
  return noticeDays === null || days.length > 1 ? null : { afterMonths, noticeDays };
}

/** "Para isso, deverá avisar…": a frase seguinte acrescenta uma exigência à isenção. */
export const ADDS_DEMAND =
  /^(?:para (?:isso|tanto|tal)|ness[ea]s? (?:caso|hipotese)|nest[ea]s? (?:caso|hipotese)|(?:a|ess[ae]|est[ae]|tal) (?:isencao|dispensa))\b/;
