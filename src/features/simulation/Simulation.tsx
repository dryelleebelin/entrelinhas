"use client";

import { useMemo, useState } from "react";
import type { IndexRate } from "@/domain/indexes/accumulated";
import type { LeaseContract } from "@/domain/lease/contract";
import type { RuleStatuses } from "@/domain/lease/proof";
import type { RuleKey } from "@/domain/lease/types";
import { findExcerpt } from "@/domain/text/excerpts";
import { splitParagraphs, type KeyedRange } from "@/domain/text/paragraphs";
import { clauseId, ContractSheet, firstLitClause, type SheetNote } from "@/features/sheet/ContractSheet";
import { Announcer } from "./Announcer";
import {
  describeQuestion,
  initialValues,
  QUESTIONS,
  questionTitle,
  rangeFor,
  type QuestionKey,
} from "./questions";
import { RangeField } from "./RangeField";
import styles from "./Simulation.module.css";

function locateRules({ text, rules }: LeaseContract): KeyedRange[] {
  return Object.entries(rules).flatMap(([key, { excerpt }]) => {
    const range = excerpt === null ? null : findExcerpt(text, excerpt);
    return range === null ? [] : [{ ...range, key }];
  });
}

function lawNote({ rules }: LeaseContract): SheetNote | null {
  if (rules.earlyExit.value === null) return null;
  const law =
    "A Lei do Inquilinato (art. 4º) manda calcular essa multa de forma proporcional ao tempo cumprido.";
  return {
    rule: "earlyExit",
    text: rules.earlyExit.value.proportional ? `${law} Este contrato já faz isso.` : law,
  };
}

type Props = {
  contract: LeaseContract;
  /** Acumulado do índice deste contrato, ou `null` se não foi possível consultar. */
  rate: IndexRate | null;
  /** Como cada regra foi comprovada. Sem isso, as regras já estão conferidas. */
  statuses?: RuleStatuses;
};

export function Simulation({ contract, rate, statuses }: Props) {
  const { rules, text } = contract;
  const [question, setQuestion] = useState<QuestionKey>("exit");
  const [values, setValues] = useState(() => initialValues(rules, rate));
  const [confirmed, setConfirmed] = useState<ReadonlySet<RuleKey>>(new Set());

  const paragraphs = useMemo(() => splitParagraphs(text), [text]);
  const ranges = useMemo(() => locateRules(contract), [contract]);

  const settings = rangeFor(question, rules, rate);
  const value = Math.min(settings.max, Math.max(settings.min, values[question]));
  const view = describeQuestion(question, rules, value, rate, statuses);
  const litRules = view.ok ? view.litRules : [];
  const target = firstLitClause(paragraphs, ranges, litRules);

  function toggleConfirmed(used: RuleKey[], isConfirmed: boolean) {
    setConfirmed((current) => {
      const next = new Set(current);
      for (const rule of used) {
        if (isConfirmed) next.delete(rule);
        else next.add(rule);
      }
      return next;
    });
  }

  const summary = view.ok
    ? `${view.headline} ${view.amounts[0].label}: ${view.amounts[0].value}.`
    : `${view.headline} ${view.explanation}`;
  const isConfirmed = view.ok && view.usedRules.every((rule) => confirmed.has(rule));

  return (
    <main className={styles.layout}>
      <section className={styles.panel} aria-label="Simulação">
        <div className={styles.questions} role="group" aria-label="Situação">
          {QUESTIONS.map((key) => (
            <button key={key} type="button" aria-pressed={key === question} onClick={() => setQuestion(key)}>
              {questionTitle(key, rules)}
            </button>
          ))}
        </div>

        <h1 className={styles.headline}>{view.headline}</h1>
        <Announcer message={summary} />

        {view.ok ? (
          <>
            <RangeField
              key={question}
              settings={settings}
              value={value}
              position={view.position}
              onChange={(next) => setValues((current) => ({ ...current, [question]: next }))}
            />

            <div className={styles.amountsBox}>
              <dl className={styles.amounts}>
                {view.amounts.map(({ label, value: amount }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{amount}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <p className={styles.suggestion}>{view.suggestion}</p>

            <div className={styles.rule}>
              <p>
                {view.source} <span className={styles.formula}>{view.formula}</span> {view.formulaNote}
              </p>
              {view.sourceNote && <p className={styles.sourceNote}>{view.sourceNote}</p>}
              <div className={styles.actions}>
                <button type="button" onClick={() => toggleConfirmed(view.usedRules, isConfirmed)}>
                  {isConfirmed ? "Regra conferida por você" : "Conferi esta regra com o texto"}
                </button>
                {target && (
                  <a className={styles.shortcut} href={`#${clauseId(target)}`}>
                    Ver no contrato
                  </a>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className={styles.suggestion}>{view.explanation}</p>
        )}
      </section>

      <div className={styles.contract}>
        <ContractSheet
          title={contract.title}
          paragraphs={paragraphs}
          ranges={ranges}
          litRules={litRules}
          note={question === "exit" ? lawNote(contract) : null}
        />
      </div>
    </main>
  );
}
