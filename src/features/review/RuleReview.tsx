"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { nextUndecided, type Decision, type Decisions } from "@/domain/lease/decisions";
import type { RuleStatuses } from "@/domain/lease/proof";
import { RULE_KEYS, type Clause, type LeaseRules, type RuleKey, type RuleValues } from "@/domain/lease/types";
import { detectLeaseKind } from "@/domain/text/lease-kind";
import { splitParagraphs } from "@/domain/text/paragraphs";
import { clauseId, ContractSheet, firstLitClause } from "@/features/sheet/ContractSheet";
import { locateRules } from "@/features/sheet/locate-rules";
import { LeaseKindNotice } from "@/features/site/LeaseKindNotice";
import { describeRule, RULE_TITLES } from "./describe-rule";
import { RuleForm } from "./RuleForm";
import styles from "./RuleReview.module.css";

type AnyDecision = Decision<RuleValues[RuleKey]>;

type Props = {
  text: string;
  /** Regras como o leitor as encontrou, antes das decisões. */
  read: LeaseRules;
  statuses: RuleStatuses;
  decisions: Decisions;
  /** Regra que já abre em foco, quando a pessoa vem da simulação. */
  initialRule: RuleKey | null;
  onDecide: (rule: RuleKey, decision: AnyDecision) => void;
  onSimulate: () => void;
  onEditText: () => void;
};

const HELP: Partial<Record<RuleStatuses[RuleKey], string>> = {
  absent: "Se a regra está no contrato com outras palavras, preencha. Se não está, marque que não consta.",
  "not-computable":
    "Achamos a cláusula, mas o texto se contradiz ou foge das contas deste site. Leia o trecho e preencha, se fizer sentido.",
  unproven: "O valor não bate com o trecho. Ele só entra na conta se você confirmar.",
};

/** No computador a folha fica ao lado, então a cláusula acesa precisa estar à vista. */
function showOnSheet(id: string) {
  if (!window.matchMedia("(min-width: 801px)").matches) return;
  const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ block: "nearest", behavior: isCalm ? "instant" : "smooth" });
}

export function RuleReview(props: Props) {
  const { text, read, statuses, decisions, initialRule, onDecide, onSimulate, onEditText } = props;
  const [open, setOpen] = useState<RuleKey | null>(
    () => initialRule ?? RULE_KEYS.find((key) => decisions[key] === undefined) ?? null,
  );
  const [isEditing, setIsEditing] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const title = useRef<HTMLHeadingElement>(null);
  const simulate = useRef<HTMLButtonElement>(null);
  const toggles = useRef(new Map<RuleKey, HTMLButtonElement>());

  const paragraphs = useMemo(() => splitParagraphs(text), [text]);
  const ranges = useMemo(() => locateRules(text, read), [text, read]);
  const leaseKind = useMemo(() => detectLeaseKind(text), [text]);
  const decided = RULE_KEYS.filter((key) => decisions[key] !== undefined).length;
  const progress = `${decided} de ${RULE_KEYS.length} regras conferidas`;

  // Ao chegar, o foco vai para o título, ou direto para a regra que a pessoa veio preencher.
  const arrival = useRef(initialRule);
  useEffect(() => {
    if (arrival.current === null) {
      window.scrollTo({ top: 0, behavior: "instant" });
      title.current?.focus({ preventScroll: true });
    } else {
      toggles.current.get(arrival.current)?.focus();
    }
  }, []);

  function openRule(rule: RuleKey | null) {
    flushSync(() => {
      setOpen(rule);
      setIsEditing(false);
    });
    const clause = rule && firstLitClause(paragraphs, ranges, [rule]);
    if (clause) showOnSheet(clauseId(clause));
  }

  function decide(rule: RuleKey, decision: AnyDecision) {
    const next = nextUndecided({ ...decisions, [rule]: decision }, rule);
    flushSync(() => onDecide(rule, decision));
    openRule(next);
    (next === null ? simulate.current : toggles.current.get(next))?.focus();
    const total = RULE_KEYS.filter((key) => key === rule || decisions[key] !== undefined).length;
    setAnnouncement(
      `${RULE_TITLES[rule]}: decisão guardada. ${total} de ${RULE_KEYS.length} regras conferidas.`,
    );
  }

  function stopEditing(rule: RuleKey) {
    flushSync(() => setIsEditing(false));
    toggles.current.get(rule)?.focus();
  }

  function renderBody(rule: RuleKey) {
    const clause: Clause<RuleValues[RuleKey]> = read[rule];
    const decision: AnyDecision | undefined = decisions[rule];
    const current = decision?.kind === "corrected" ? decision.value : clause.value;
    const help = decision === undefined ? HELP[statuses[rule]] : undefined;
    return (
      <div id={`regra-${rule}`} className={styles.body}>
        {clause.excerpt !== null && (
          <blockquote id={`trecho-da-regra-${rule}`} className={styles.excerpt}>
            <span>{clause.excerpt}</span>
          </blockquote>
        )}
        {help && <p className={styles.help}>{help}</p>}
        {isEditing ? (
          <RuleForm
            rule={rule}
            value={current}
            onSave={(value) => decide(rule, { kind: "corrected", value })}
            onCancel={() => stopEditing(rule)}
          />
        ) : (
          <div
            className={styles.actions}
            role="group"
            aria-label={`Decisão sobre ${RULE_TITLES[rule].toLowerCase()}`}
            aria-describedby={clause.excerpt === null ? undefined : `trecho-da-regra-${rule}`}
          >
            {clause.value !== null && (
              <button
                type="button"
                className={styles.main}
                onClick={() => decide(rule, { kind: "confirmed" })}
              >
                Está certo
              </button>
            )}
            <button
              type="button"
              className={clause.value === null ? styles.main : undefined}
              onClick={() => setIsEditing(true)}
            >
              {current === null ? "Preencher" : "Corrigir"}
            </button>
            <button type="button" onClick={() => decide(rule, { kind: "absent" })}>
              Não consta
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <main className={styles.layout}>
      <section className={styles.panel} aria-label="Conferência">
        <h1
          ref={title}
          tabIndex={-1}
          className={styles.title}
          aria-describedby={leaseKind ? "tipo-do-contrato" : undefined}
        >
          Confira o que lemos no contrato.
        </h1>
        {leaseKind && <LeaseKindNotice id="tipo-do-contrato" kind={leaseKind} />}
        <p className={styles.lead}>
          A leitura procura as frases mais comuns e pode errar. Compare cada regra com o trecho aceso na
          folha.
        </p>

        <ul className={styles.rules} role="list">
          {RULE_KEYS.map((rule) => {
            const view = describeRule(rule, read[rule], statuses[rule], decisions[rule]);
            const isOpen = rule === open;
            return (
              <li key={rule} data-open={isOpen || undefined}>
                <h2>
                  <button
                    ref={(button) => {
                      if (button) toggles.current.set(rule, button);
                      else toggles.current.delete(rule);
                    }}
                    type="button"
                    className={styles.toggle}
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? `regra-${rule}` : undefined}
                    onClick={() => openRule(isOpen ? null : rule)}
                  >
                    <span className={styles.name}>{RULE_TITLES[rule]}</span>{" "}
                    <span className={styles.value}>{view.value}</span>{" "}
                    <span className={styles.state} data-decided={view.isDecided || undefined}>
                      {view.state}
                    </span>
                  </button>
                </h2>
                {isOpen && renderBody(rule)}
              </li>
            );
          })}
        </ul>

        <div className={styles.footer}>
          <button ref={simulate} type="button" className={styles.simulate} onClick={onSimulate}>
            Simular
          </button>
          <button type="button" className={styles.edit} onClick={onEditText}>
            Editar o texto
          </button>
          <p>{progress}</p>
        </div>
        <p className="visually-hidden" role="status">
          {announcement}
        </p>
      </section>

      <div className={styles.contract}>
        <ContractSheet
          title="Seu contrato"
          paragraphs={paragraphs}
          ranges={ranges}
          litRules={open === null ? [] : [open]}
          note={null}
        />
      </div>
    </main>
  );
}
