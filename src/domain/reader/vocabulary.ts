import { DATE, MONTH_NAME } from "../text/numbers";
import type { Sentence } from "./sentences";

/** Quem aluga e quem é dono, nos nomes que os contratos usam. */
export const TENANT = /locatari|inquilin|morador|ocupante/;
export const LANDLORD =
  "(?:locador(?:a|es|as)?|senhori[oa]|proprietari[oa]s?|don[oa]s?(?: do imovel| da casa)?|administradora)";

export const LATE =
  /\batras|\bmora\b|moratori|demora|falta d[eo] pagamento|impontual|inadimpl|nao (?:for |ser |haven\w* )?(?:pag|quit)|fora d[oa] (?:prazo|data)|(?:apos|depois d[eo]|passad[oa]) (?:o )?(?:prazo|dia|vencimento)|passar do dia|vencid[oa]s? e nao/;

export const EXIT =
  /devolu|devolv|rescind|rescis|resili|desocup|desist|\bsair|\bsaindo\b|\bsaida\b|denunciar|retirada|restitui\w* o imovel|mudar-se|embora|encerra\w* (?:a locacao|o contrato)|encerramento|(?:deixar|entregar|entrega d[oa]s?) (?:o imovel|imovel|a casa|casa|o apartamento|apartamento|a kitnet|as chaves|chaves)|antes d[oe] (?:fim|termino|final|prazo|encerramento|vencimento do prazo)|antecipad/;

/** Sair antes do fim: é isso que gera a multa de saída. */
export const EARLY = new RegExp(
  `antecipad|desist|antes do tempo|durante o prazo|nos primeiros\\b[^.;]{0,30}\\bmes|antes d[eoa]s?\\b[^.;]{0,45}(?:prazo|periodo|\\bfim\\b|termino|final|encerr|venc|\\bmes(?:es)?\\b|\\banos?\\b|\\bdata\\b|contrat|${DATE}|${MONTH_NAME})`,
);

/** Multa por descumprir outra coisa: não é a de saída nem a de atraso. */
export const BREACH =
  /infra[ct]|infring|descumpr|viola|transgr|inobserv|desrespeit|falt(?:ar|a|as) (?:a qualquer|contratua)|faltoso|inadimplemento d[ea] (?:obrig|qualquer|clausul)|\boutr[ao]s? (?:obrig|clausul|compromiss|falta|penalid|dever)|demais (?:obrig|clausul|dever|condic|penalid)/;

/** Títulos de cláusula que dizem do que tratam as frases curtas dentro dela. */
const TOPICS = {
  term: /prazo|duracao|vigencia|periodo|\btempo\b/,
  rent: /alugue|preco|\bvalor|locativ|locatici|remunerac|contraprestac|pagamento|vencimento/,
  late: /atras|\bmora\b|inadimpl|impontual/,
  adjustment: /reajust|correcao|atualiz/,
  exit: /rescis|resili|devolu|saida|encerr|desocup|denuncia|antecipad|desist|termino antes|clausula penal|compensator/,
  penalty: /clausula penal|compensator|multa rescis/,
};
export const isAbout = (topic: keyof typeof TOPICS, { heading }: Sentence) => TOPICS[topic].test(heading);
export const isLate = (sentence: Sentence) => LATE.test(sentence.folded) || isAbout("late", sentence);
export const isExit = (sentence: Sentence) => EXIT.test(sentence.folded) || isAbout("exit", sentence);
