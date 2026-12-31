import { fold } from "./numbers";

/** Tipos de aluguel que o site não trata, mas cujo contrato se parece com o residencial. */
export type LeaseKind = "commercial" | "seasonal";

const LEASE = "\\b(?:locacao|aluguel|arrendamento|loca-se|aluga-se)";
const PURPOSE = "\\b(?:fi(?:m|ns)|uso|finalidade|destinacao|natureza)";
/** "exclusivamente", "de caráter", ": " e afins, entre a finalidade e o tipo. */
const LINK = "(?:\\s*:)?(?:\\s+(?:\\w+mente|de|do tipo|para|e|carater))*\\s+";
const NOT_RESIDENTIAL = "nao[ -]+residencia(?:l|is)";
const BUSINESS = `(?:comercia(?:l|is)|empresaria(?:l|is)|${NOT_RESIDENTIAL})`;
const HOME = "(?<!nao[ -]+)residencia(?:l|is)(?!\\s+(?:por|para|de)\\s+temporada)";

const KINDS: [LeaseKind | "residential", RegExp][] = [
  [
    "commercial",
    new RegExp(
      [
        `${LEASE}\\s+(?:de\\s+(?:um\\s+)?imovel\\s+)?(?:para\\s+(?:fins?|uso)\\s+)?${BUSINESS}\\b`,
        `${LEASE}\\s+d[eao]\\s+(?:uma?\\s+)?(?:sala comercial|ponto comercial|loja|galpao)\\b`,
        `${PURPOSE}${LINK}${BUSINESS}\\b`,
        "\\b(?:destina|utiliza|usa)\\w*[^.;]{0,40}\\b(?:comercio|atividades? comercia(?:l|is))\\b",
      ].join("|"),
    ),
  ],
  ["seasonal", /\b(?:por|para|(?:fi(?:m|ns)|uso|locacao|aluguel) de) temporada\b/],
  [
    "residential",
    new RegExp(
      `${LEASE}\\s+(?:de\\s+(?:um\\s+)?imovel\\s+)?(?:para\\s+(?:fins?|uso)\\s+)?${HOME}|${PURPOSE}${LINK}${HOME}|\\bmoradia\\b`,
    ),
  ],
];

/** Antes do tipo, na mesma frase: proíbe, supõe ou fala de outro contrato, como a sublocação. */
const NOT_ABOUT_LEASE =
  /\b(?:nao|vedad|veda\b|proib|defes[oa]|nem\b|sem\b|salvo|exceto|subloc|ceder|cessao|mudar|mudanca|alter|transform|convert)|(?<!-)\b(?:caso|se(?!\s+destin))\b/;
/** Logo depois do tipo, como em "o uso comercial é proibido" ou "gera multa". */
const FORBIDDEN_AFTER =
  /^,?\s*(?:(?:e|sera|fica|esta)\s+)?(?:expressamente\s+)?(?:proibid|vedad|motivo|causa|acarret|gera\b|implic|constitu|caracteriz|depende)/;

/**
 * Diz se o contrato se apresenta como comercial ou por temporada. Vale a primeira frase em que ele
 * fala do próprio tipo: o contrato residencial cita o uso comercial para proibir. Na dúvida, `null`.
 */
export function detectLeaseKind(contract: string): LeaseKind | null {
  for (const sentence of fold(contract).split(/[.;\n]/)) {
    const [first] = KINDS.flatMap(([kind, pattern]) => {
      const match = pattern.exec(sentence);
      if (!match) return [];
      const before = sentence.slice(0, match.index);
      const after = sentence.slice(match.index + match[0].length);
      const isAboutLease = !NOT_ABOUT_LEASE.test(before) && !FORBIDDEN_AFTER.test(after);
      return isAboutLease ? [{ kind, index: match.index }] : [];
    }).sort((a, b) => a.index - b.index);
    if (first) return first.kind === "residential" ? null : first.kind;
  }
  return null;
}
