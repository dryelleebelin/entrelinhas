import { startsClause } from "./paragraphs";
import { endsMidSentence } from "./pdf";

/** Um trecho de texto e onde ele está na página, com a origem embaixo, à esquerda. */
export type PdfPiece = {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  hasEOL: boolean;
};

const isBlank = (piece: PdfPiece) => piece.str.trim() === "";
const isClauseLabel = (text: string) => startsClause(`${text} X`);
const startsLowercase = (text: string) => /^\p{Ll}/u.test(text);

// Cabeçalho e rodapé

/** Mais linhas repetidas que isto já é conteúdo, como duas vias do contrato no mesmo arquivo. */
const MAX_EDGE_LINES = 4;
const SAME_HEIGHT = 2;

/** `parts` alterna texto e número, já separados: cada linha é comparada com as de todas as páginas. */
type PageLine = { y: number; text: string; parts: string[] };

function linesFromTop(page: PdfPiece[]): PageLine[] {
  const rows: { y: number; pieces: PdfPiece[] }[] = [];
  for (const piece of page.filter((candidate) => !isBlank(candidate))) {
    const row = rows.find(({ y }) => Math.abs(y - piece.y) <= SAME_HEIGHT);
    if (row) row.pieces.push(piece);
    else rows.push({ y: piece.y, pieces: [piece] });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map(({ y, pieces }) => {
      const text = pieces
        .sort((a, b) => a.x - b.x)
        .map(({ str }) => str.trim())
        .join(" ");
      return { y, text, parts: text.split(/(\d+)/) };
    });
}

/** O mesmo texto, em que só o número da página pode mudar. */
function isSameText(left: string[], right: string[], pagesApart: number): boolean {
  return (
    left.length === right.length &&
    left.every((part, index) => {
      const other = right[index];
      return part === other || (index % 2 === 1 && Number(other) - Number(part) === pagesApart);
    })
  );
}

/** Quantas linhas seguidas, a partir da borda, se repetem em pelo menos metade das páginas. */
function countRepeated(edges: PageLine[][], page: number): number {
  const own = edges[page] ?? [];
  const needed = Math.max(2, Math.ceil(edges.length / 2));
  const firstUnique = own.findIndex(({ y, text, parts }) => {
    if (isClauseLabel(text)) return true;
    const pages = edges.filter((lines, other) =>
      lines.some(
        (line) => Math.abs(line.y - y) <= SAME_HEIGHT && isSameText(parts, line.parts, other - page),
      ),
    );
    return pages.length < needed;
  });
  const count = firstUnique === -1 ? own.length : firstUnique;
  return count > MAX_EDGE_LINES ? 0 : count;
}

/** Alturas do cabeçalho e do rodapé de cada página. */
function findRepeatedHeights(pages: PdfPiece[][]): number[][] {
  const allLines = pages.map(linesFromTop);
  // Só as bordas são comparadas. A página inteira deixaria um arquivo de muitas páginas lento.
  const fromTop = allLines.map((lines) => lines.slice(0, MAX_EDGE_LINES + 1));
  const fromBottom = allLines.map((lines) => lines.slice(-MAX_EDGE_LINES - 1).reverse());
  return allLines.map((lines, page) => {
    const top = countRepeated(fromTop, page);
    const bottom = countRepeated(fromBottom, page);
    if (top + bottom >= lines.length) return [];
    return [...lines.slice(0, top), ...lines.slice(lines.length - bottom)].map(({ y }) => y);
  });
}

// Linhas de tabela

/** Espaço entre células, em relação ao corpo da letra. */
const CELL_GAP = 1.5;
/** Distância máxima entre duas linhas da mesma célula, em relação ao corpo da letra. */
const LINE_PITCH = 1.7;
const SAME_COLUMN = 1.5;
const AMOUNT = /^(?:R\$\s*)?[\d.,/%-]+$/;

/** Pedaço contínuo de uma linha. `first` e `last` são posições na lista de trechos da página. */
type Run = { x: number; right: number; y: number; size: number; text: string; first: number; last: number };
type Cell = Run[];
type Row = { cells: Cell[]; first: number; last: number };

function splitRuns(page: PdfPiece[]): Run[] {
  const runs: Run[] = [];
  page.forEach((piece, index) => {
    if (isBlank(piece)) return;
    const run = runs.at(-1);
    const right = piece.x + piece.width;
    const gap = run ? piece.x - run.right : 0;
    const isContinuation =
      run !== undefined &&
      Math.abs(run.y - piece.y) <= run.size / 4 &&
      gap < run.size * CELL_GAP &&
      gap > -run.size / 2;
    if (isContinuation) Object.assign(run, { right, text: run.text + piece.str, last: index });
    else {
      const { x, y, fontSize: size } = piece;
      runs.push({ x, right, y, size, text: piece.str.trim(), first: index, last: index });
    }
  });
  return runs;
}

/** Junta as linhas de uma mesma célula. Um parágrafo comum também vira um bloco assim. */
function groupBlocks(runs: Run[]): Cell[] {
  const blocks: Cell[] = [];
  for (const run of runs) {
    const block = blocks.at(-1);
    const above = block?.at(-1);
    const pitch = above ? above.y - run.y : 0;
    if (
      block &&
      above &&
      pitch > 0 &&
      pitch <= above.size * LINE_PITCH &&
      Math.abs(above.x - run.x) <= SAME_COLUMN
    )
      block.push(run);
    else blocks.push([run]);
  }
  return blocks;
}

const topOf = (cell: Cell) => cell[0]?.y ?? 0;
const middleOf = (cell: Cell) => (topOf(cell) + (cell.at(-1)?.y ?? 0)) / 2;
const rightOf = (cell: Cell) => Math.max(...cell.map(({ right }) => right));

function isBeside(left: Cell, right: Cell): boolean {
  const size = left[0]?.size ?? 0;
  const isAligned =
    Math.abs(topOf(left) - topOf(right)) <= size / 3 ||
    Math.abs(middleOf(left) - middleOf(right)) <= size / 3;
  return isAligned && (right[0]?.x ?? 0) - rightOf(left) >= size * CELL_GAP;
}

/** O parágrafo acima da tabela pode estar no mesmo bloco. Só o fim dele é a primeira célula. */
function firstCell(block: Cell, next: Cell): Cell | null {
  for (let count = 1; count <= block.length; count += 1) {
    const cell = block.slice(-count);
    if (isBeside(cell, next)) return cell;
  }
  return null;
}

function findCandidates(blocks: Cell[]): Row[] {
  const rows: Row[] = [];
  let index = 0;
  while (index < blocks.length - 1) {
    const cell = firstCell(blocks[index] ?? [], blocks[index + 1] ?? []);
    const cells = cell ? [cell] : [];
    index += 1;
    if (!cell) continue;
    for (let next = blocks[index]; next && isBeside(cells.at(-1) ?? [], next); next = blocks[index]) {
      cells.push(next);
      index += 1;
    }
    rows.push({ cells, first: cell[0]?.first ?? 0, last: cells.at(-1)?.at(-1)?.last ?? 0 });
  }
  return rows;
}

function sharesColumn(row: Row, other: Row): boolean {
  const amountEdge = ({ cells }: Row) => {
    const last = cells.at(-1) ?? [];
    return AMOUNT.test(last[0]?.text ?? "") ? rightOf(last) : null;
  };
  const [edge, otherEdge] = [amountEdge(row), amountEdge(other)];
  if (edge !== null && otherEdge !== null && Math.abs(edge - otherEdge) <= SAME_COLUMN) return true;
  return row.cells
    .slice(1)
    .some((cell) =>
      other.cells
        .slice(1)
        .some((candidate) => Math.abs((cell[0]?.x ?? 0) - (candidate[0]?.x ?? 0)) <= SAME_COLUMN),
    );
}

/**
 * Espaço largo sozinho não prova que há tabela: texto justificado também abre espaços. A coluna
 * precisa se repetir na página, e a linha não pode começar no meio de uma frase.
 */
function findRows(page: PdfPiece[]): Row[] {
  const runs = splitRuns(page);
  const candidates = findCandidates(groupBlocks(runs)).filter(({ cells }) => {
    const text = cells[0]?.[0]?.text ?? "";
    return !startsLowercase(text) && !isClauseLabel(text);
  });
  const rows = candidates.filter((row) =>
    candidates.some((other) => other !== row && sharesColumn(row, other)),
  );
  return rows.filter(({ first }) => {
    const before = runs.findLast(({ last }) => last < first);
    const followsRow = rows.some(({ last }) => last === before?.last);
    return before === undefined || followsRow || !endsMidSentence(before.text);
  });
}

// Texto

/** Nem todo PDF traz o espaço entre duas células. */
const hasWideGap = (before: PdfPiece, piece: PdfPiece) =>
  piece.x - (before.x + before.width) >= piece.fontSize * CELL_GAP;

function writePage(page: PdfPiece[], repeated: number[]): string {
  const isRepeated = (piece: PdfPiece) => repeated.some((y) => Math.abs(y - piece.y) <= SAME_HEIGHT);
  const rows = findRows(page.map((piece) => (isRepeated(piece) ? { ...piece, str: "" } : piece)));
  const findNext = (index: number) =>
    page.slice(index + 1).find((piece) => !isBlank(piece) && !isRepeated(piece));

  const lines: string[] = [];
  let line = "";
  let before: PdfPiece | null = null;
  // Só a linha vazia do próprio arquivo separa parágrafos, não a que sobra onde o cabeçalho saiu.
  let isAfterRepeated = false;
  const endLine = () => {
    if (line.trim() !== "") lines.push(line);
    line = "";
  };

  page.forEach((piece, index) => {
    if (isRepeated(piece)) {
      endLine();
      isAfterRepeated = true;
      return;
    }
    const row = rows.find(({ first, last }) => index >= first && index <= last);
    if (row?.first === index) {
      endLine();
      lines.push("");
    }
    if (!isBlank(piece)) {
      if (before && hasWideGap(before, piece)) line += " ";
      before = piece;
      isAfterRepeated = false;
    }
    line += piece.str;
    if (row?.last === index) {
      endLine();
      if (!startsLowercase(findNext(index)?.str.trim() ?? "")) lines.push("");
    } else if (row && piece.hasEOL) {
      line += " ";
    } else if (piece.hasEOL) {
      if (line.trim() === "" && !isAfterRepeated) lines.push("");
      endLine();
    }
  });
  endLine();
  return lines.join("\n");
}

/**
 * O texto do PDF sem cabeçalho nem rodapé repetidos e com cada linha de tabela entre linhas vazias.
 * As outras quebras são as do arquivo.
 */
export function layoutPdfText(pages: PdfPiece[][]): string {
  const repeated = findRepeatedHeights(pages);
  return pages.map((page, index) => writePage(page, repeated[index] ?? [])).join("\n");
}
