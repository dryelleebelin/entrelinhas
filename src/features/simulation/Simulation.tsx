"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { IndexRate } from "@/domain/indexes/accumulated";
import type { LeaseContract } from "@/domain/lease/contract";
import type { RuleStatuses } from "@/domain/lease/proof";
import type { RuleKey } from "@/domain/lease/types";
import { readDeposit } from "@/domain/reader/read-deposit";
import { detectLeaseKind } from "@/domain/text/lease-kind";
import { splitParagraphs } from "@/domain/text/paragraphs";
import { clauseId, ContractSheet, firstLitClause, type SheetNote } from "@/features/sheet/ContractSheet";
import { locateRules } from "@/features/sheet/locate-rules";
import { LeaseKindNotice } from "@/features/site/LeaseKindNotice";
import { Announcer } from "./Announcer";
import { describeExitDetails } from "./describe-exit-details";
import { ExitDetails } from "./ExitDetails";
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

function lawNote({ rules }: LeaseContract): SheetNote | null {
  if (rules.earlyExit.value === null) return null;
  const law =
    "A Lei do Inquilinato (art. 4º) manda calcular essa multa de forma proporcional ao tempo cumprido.";
  return {
    rule: "earlyExit",
    text: rules.earlyExit.value.proportional ? `${law} Este contrato já faz isso.` : law,
  };
}

/** O que a pessoa decidiu sobre o próprio contrato. Os exemplos não têm isso. */
type Review = {
  statuses: RuleStatuses;
  decided: readonly RuleKey[];
  corrected: readonly RuleKey[];
  /** O que só quem está com o próprio contrato pode fazer. Uma análise salva é só para ver. */
  owner: {
    /** Pergunta em que a pessoa estava antes de sair desta tela. */
    question: QuestionKey;
    onReview: (rule: RuleKey | null, question: QuestionKey) => void;
    onShare: (question: QuestionKey) => void;
  } | null;
};

/** A partir daqui a cláusula acesa pode estar fora da tela, mesmo no computador. */
const LONG_CONTRACT_PARAGRAPHS = 12;

type Props = {
  contract: LeaseContract;
  /** Acumulado do índice deste contrato, ou `null` se não foi possível consultar. */
  rate: IndexRate | null;
  review?: Review;
};

export function Simulation({ contract, rate, review }: Props) {
  const { rules, text } = contract;
  const owner = review?.owner;
  const author = review?.owner === null ? "quem salvou" : "você";
  const [question, setQuestion] = useState<QuestionKey>(review?.owner?.question ?? "exit");
  const [values, setValues] = useState(() => initialValues(rules, rate));
  const [confirmed, setConfirmed] = useState<ReadonlySet<RuleKey>>(new Set());

  const paragraphs = useMemo(() => splitParagraphs(text), [text]);
  const ranges = useMemo(() => locateRules(text, rules), [text, rules]);

  const exitDetails = useMemo(() => describeExitDetails(rules), [rules]);
  const leaseKind = useMemo(() => detectLeaseKind(text), [text]);
  const deposit = useMemo(() => readDeposit(text), [text]);

  const settings = rangeFor(question, rules, rate);
  const value = Math.min(settings.max, Math.max(settings.min, values[question]));
  const view = describeQuestion(question, rules, value, rate, review?.statuses, review?.corrected, author);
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

  const ownerActions = owner && (
    <>
      <button type="button" onClick={() => owner.onReview(null, question)}>
        Ver todas as regras
      </button>
      <button type="button" onClick={() => owner.onShare(question)}>
        Criar link privado
      </button>
    </>
  );
  const summary = view.ok
    ? `${view.headline} ${view.amounts[0].label}: ${view.amounts[0].value}.`
    : `${view.headline} ${view.explanation}`;
  const isConfirmed = view.ok && view.usedRules.every((rule) => confirmed.has(rule));
  const undecided = view.ok ? view.usedRules.find((rule) => !review?.decided.includes(rule)) : undefined;

  // Quem vem da conferência continua daqui, com o teclado ou o leitor de tela.
  const title = useRef<HTMLHeadingElement>(null);
  const comesFromReview = useRef(Boolean(owner));
  useEffect(() => {
    if (!comesFromReview.current) return;
    window.scrollTo({ top: 0, behavior: "instant" });
    title.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className={styles.layout}>
      {/* O Firefox pararia no painel com o Tab, porque ele rola. Os controles de dentro já bastam. */}
      <section className={styles.panel} aria-label="Simulação" tabIndex={-1}>
        {leaseKind && <LeaseKindNotice id="tipo-do-contrato" kind={leaseKind} />}
        <div className={styles.questions} role="group" aria-label="Situação">
          {QUESTIONS.map((key) => (
            <button key={key} type="button" aria-pressed={key === question} onClick={() => setQuestion(key)}>
              {questionTitle(key, rules)}
            </button>
          ))}
        </div>

        <h1
          ref={title}
          tabIndex={-1}
          className={styles.headline}
          aria-describedby={leaseKind ? "tipo-do-contrato" : undefined}
        >
          {view.headline}
        </h1>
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
                {review === undefined ? (
                  <button type="button" onClick={() => toggleConfirmed(view.usedRules, isConfirmed)}>
                    {isConfirmed ? "Regra conferida por você" : "Conferi esta regra com o texto"}
                  </button>
                ) : undecided === undefined ? (
                  <span>Regra conferida por {author}</span>
                ) : !owner ? (
                  <span>Regra ainda não conferida por {author}</span>
                ) : (
                  <button type="button" onClick={() => owner.onReview(undecided, question)}>
                    Conferir com o texto
                  </button>
                )}
                {target && (
                  <a
                    className={styles.shortcut}
                    data-always={paragraphs.length > LONG_CONTRACT_PARAGRAPHS || undefined}
                    href={`#${clauseId(target)}`}
                  >
                    Ver no contrato
                  </a>
                )}
                {ownerActions}
              </div>
            </div>
            {question === "exit" && exitDetails && <ExitDetails details={exitDetails} deposit={deposit} />}
          </>
        ) : (
          <>
            <p className={styles.suggestion}>{view.explanation}</p>
            {owner && view.fields[0] && (
              <button
                type="button"
                className={styles.fill}
                onClick={() => owner.onReview(view.fields[0] ?? null, question)}
              >
                {review?.statuses[view.fields[0]] === "unproven" ? "Conferir a regra" : "Preencher à mão"}
              </button>
            )}
            <div className={styles.actions}>{ownerActions}</div>
          </>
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
