export type PersonalData = "CPF" | "CNPJ" | "RG" | "telefone" | "e-mail" | "dado bancário";
export type MaskedText = { text: string; found: Partial<Record<PersonalData, number>> };

/**
 * A ordem importa: a chave Pix pode ter o formato de CPF ou de telefone, e o CPF contém dígitos que
 * pareceriam um RG. O primeiro grupo, quando existe, é o contexto que fica no texto.
 */
const PATTERNS: [PersonalData, RegExp][] = [
  ["e-mail", /()[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ["dado bancário", /(\bchave\s+pix[\s:]*(?:n[ºo°.]*\s*)?)(?=[^\s,;[]*\d)[^\s,;[]+/gi],
  [
    "dado bancário",
    /(\b(?:ag[êe]ncia|ag\.|conta(?:\s+(?:corrente|poupan[çc]a))?|c\/c|c\.c\.)[\s:]*(?:n[ºo°.]*\s*)?)\d[\d.]*(?:-[\dx])?/gi,
  ],
  ["CNPJ", /()\b\d{2}\.?\d{3}\.?\d{3}\/\d{4}-?\d{2}\b/g],
  ["CPF", /()\b(?:\d{3}\.\d{3}\.\d{3}-?|\d{9}-)\d{2}\b/g],
  ["CPF", /(\bCPF\b[^\d\n[]{0,25})\d{11}\b/gi],
  ["RG", /(\b(?:RG|identidade)\b[^\d\n[]{0,25}?)(?:[A-Z]{1,2}-?)?\d[\d.]{4,}\d(?:-?[\dX])?\b/gi],
  ["telefone", /()(?<!\d)(?:\+?55[\s-]?)?(?:\(\d{2}\)|\d{2})[\s-]?9\d{4}[-\s.]?\d{4}\b/g],
  ["telefone", /()\(\d{2}\)\s?\d{4}[-\s.]?\d{4}\b/g],
  [
    "telefone",
    /(\b(?:tel(?:efone)?|fone|celular|whatsapp)\b[^\d\n[]{0,15})(?:\d{2}\s)?\d{4,5}[-\s.]?\d{4}\b/gi,
  ],
];

/** Troca dados pessoais por um rótulo. Nomes e endereços continuam: não há padrão seguro para achá-los. */
export function maskPersonalData(original: string): MaskedText {
  const found: MaskedText["found"] = {};
  const text = PATTERNS.reduce(
    (current, [kind, pattern]) =>
      current.replace(pattern, (_match, context: string) => {
        found[kind] = (found[kind] ?? 0) + 1;
        return `${context}[${kind}]`;
      }),
    original,
  );
  return { text, found };
}
