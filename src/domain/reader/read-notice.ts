import { NUMBER } from "../text/numbers";
import { type Candidate, find, quantity } from "./candidates";
import type { Sentence } from "./sentences";
import { EARLY, EXIT, isExit, LANDLORD, TENANT } from "./vocabulary";

const OTHER_NOTICES =
  /visit|vistori|\bobra|reajust|vend[ae]|interessad|defeit|reparo|consert|boleto|fiador|\bseguro\b|cauc|deposito|novo contrato|retomar/;
const FROM_LANDLORD = `\\b${LANDLORD}\\s+(?:\\w+\\s+){0,2}(?:avis[ae]r|avise|comunicar|comunique|notificar|notifique|informar|informe|dira)|^(?:[oa]s?) ${LANDLORD}`;
/** "avisará o locatário": quem recebe o aviso é quem aluga, então ele não é o de saída. */
const TO_TENANT = new RegExp(
  `(?:avisar|avisad|avise|comunicar|comunique|notificar|notifique|informar|informe)\\w*\\s+(?:[oa]s?|aos?)\\s+(?:${TENANT.source})|(?:${TENANT.source})\\w*\\s+(?:sera|serao)\\s+(?:avisad|comunicad|notificad|informad)`,
);
const WARNING = /\bavis|pre-avis|comunic|notific|inform|noticia|anteced|previ[ao]|\bantes\b/;
const IN_ADVANCE = /anteced|previ[ao]|pre-avis|\bantes\b/;

export function readNotice(sentences: Sentence[], index: number): Candidate<number>[] {
  const sentence = sentences[index];
  if (!sentence) return [];
  const previous = sentences[index - 1];
  const { folded } = sentence;
  const isTenant = TENANT.test(folded);
  // Fora do assunto da saída, só vale o aviso com antecedência dado por quem aluga.
  const isLeaving =
    isExit(sentence) ||
    (previous?.line === sentence.line && EARLY.test(previous.folded) && IN_ADVANCE.test(folded)) ||
    (isTenant && /anteced|previ[ao]/.test(folded) && !/renov|prorrog/.test(folded));
  if (!WARNING.test(folded) || !isLeaving) return [];
  if (OTHER_NOTICES.test(folded) || TO_TENANT.test(folded) || find(FROM_LANDLORD, folded)) return [];
  const days =
    find(`(${NUMBER})\\s+dias\\b[^.;]{0,30}?(?:\\bantes\\b|anteced)`, folded) ??
    find(`(${NUMBER})\\s+dias\\b`, folded);
  const months = find(`(${NUMBER})\\s+mes(?:es)?\\s+de\\s+anteced`, folded);
  if (!days && !months) return [];
  return [
    {
      value: days ? quantity(days[1]) : null,
      score: 1 + Number(EXIT.test(folded)) + Number(IN_ADVANCE.test(folded)) + Number(isTenant),
      first: sentence,
      last: sentence,
    },
  ];
}
