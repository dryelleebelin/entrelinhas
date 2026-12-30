import { memo } from "react";
import { highlightSegments, type KeyedRange, type Paragraph } from "@/domain/text/paragraphs";
import styles from "./ContractSheet.module.css";

export type SheetNote = { rule: string; text: string };

type Props = {
  title: string;
  paragraphs: Paragraph[];
  ranges: KeyedRange[];
  litRules: string[];
  /** Nota que aparece encostada na cláusula de uma regra. */
  note: SheetNote | null;
};

export const clauseId = (paragraph: Paragraph) => `trecho-${paragraph.start}`;

/** Primeiro parágrafo aceso, para o atalho "Ver no contrato". */
export function firstLitClause(paragraphs: Paragraph[], ranges: KeyedRange[], litRules: string[]) {
  return paragraphs.find((paragraph) =>
    highlightSegments(paragraph, ranges).some(({ keys }) => keys.some((key) => litRules.includes(key))),
  );
}

/** A régua muda a conta, não a folha: um contrato longo não pode ser refeito a cada passo dela. */
const looksTheSame = (before: Props, after: Props) =>
  before.title === after.title &&
  before.paragraphs === after.paragraphs &&
  before.ranges === after.ranges &&
  before.litRules.join() === after.litRules.join() &&
  before.note?.rule === after.note?.rule &&
  before.note?.text === after.note?.text;

export const ContractSheet = memo(function ContractSheet({
  title,
  paragraphs,
  ranges,
  litRules,
  note,
}: Props) {
  return (
    <section className={styles.sheet} aria-label="Contrato">
      <h2 className={styles.title}>{title}</h2>
      {paragraphs.map((paragraph) => {
        const segments = highlightSegments(paragraph, ranges).map((segment) => ({
          ...segment,
          lit: segment.keys.some((key) => litRules.includes(key)),
        }));
        const isLit = segments.some(({ lit }) => lit);
        const hasNote = note !== null && segments.some(({ keys }) => keys.includes(note.rule));
        return (
          <div key={paragraph.start}>
            <p id={clauseId(paragraph)} className={styles.clause} data-lit={isLit || undefined} tabIndex={-1}>
              {paragraph.label !== null && (
                <>
                  <b>{paragraph.label}</b>{" "}
                </>
              )}
              {segments.map(({ text, lit }, index) => (
                <span key={index} className={styles.marker} data-lit={lit || undefined}>
                  {text}
                </span>
              ))}
            </p>
            {hasNote && <p className={styles.note}>{note.text}</p>}
          </div>
        );
      })}
    </section>
  );
}, looksTheSame);
