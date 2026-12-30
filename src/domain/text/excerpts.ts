export type TextRange = { start: number; end: number };

/** Texto sem espaços, com a posição de cada caractere no original. */
function withoutSpaces(text: string): { characters: string; positions: number[] } {
  const positions: number[] = [];
  let characters = "";
  for (let index = 0; index < text.length; index += 1) {
    const character = text.charAt(index);
    if (/\s/.test(character)) continue;
    characters += character;
    positions.push(index);
  }
  return { characters, positions };
}

/** Procura um trecho literal, ignorando apenas espaços e quebras de linha. */
export function findExcerpt(text: string, excerpt: string): TextRange | null {
  const source = withoutSpaces(text);
  const target = withoutSpaces(excerpt).characters;
  if (target === "") return null;

  const first = source.characters.indexOf(target);
  const start = source.positions[first];
  const last = source.positions[first + target.length - 1];
  return start === undefined || last === undefined ? null : { start, end: last + 1 };
}
