"use client";

import { useMemo, useState } from "react";
import { rateFor, type PublishedRates } from "@/domain/indexes/accumulated";
import { applyDecisions, type Decisions } from "@/domain/lease/decisions";
import { checkRules } from "@/domain/lease/proof";
import { RULE_KEYS, type RuleKey } from "@/domain/lease/types";
import { readContract } from "@/domain/reader/read-contract";
import { RuleReview } from "@/features/review/RuleReview";
import type { QuestionKey } from "@/features/simulation/questions";
import { Simulation } from "@/features/simulation/Simulation";
import { ShareScreen } from "@/features/share/ShareScreen";
import { ContractEntry } from "@/features/upload/ContractEntry";

type Screen = "entry" | "review" | "simulation" | "share";

/** O contrato da pessoa vive só aqui, na memória do navegador. */
export function ContractFlow({ rates }: { rates: PublishedRates }) {
  const [screen, setScreen] = useState<Screen>("entry");
  const [text, setText] = useState("");
  const [decisions, setDecisions] = useState<Decisions>({});
  const [ruleToReview, setRuleToReview] = useState<RuleKey | null>(null);
  const [question, setQuestion] = useState<QuestionKey>("exit");

  const reading = useMemo(() => {
    const read = readContract(text);
    return { read, statuses: checkRules(text, read) };
  }, [text]);
  const settled = useMemo(
    () => applyDecisions(reading.read, reading.statuses, decisions),
    [reading, decisions],
  );

  function submit(next: string) {
    // Uma decisão vale para o texto que a pessoa leu, não para outro.
    if (next !== text) setDecisions({});
    setText(next);
    setRuleToReview(null);
    setScreen("review");
  }

  if (screen === "entry") return <ContractEntry initialText={text} onSubmit={submit} />;

  if (screen === "review") {
    return (
      <RuleReview
        text={text}
        read={reading.read}
        statuses={reading.statuses}
        decisions={decisions}
        initialRule={ruleToReview}
        onDecide={(rule, decision) => setDecisions((current) => ({ ...current, [rule]: decision }))}
        onSimulate={() => setScreen("simulation")}
        onEditText={() => setScreen("entry")}
      />
    );
  }

  const confirmed = RULE_KEYS.filter((key) => decisions[key]?.kind === "confirmed");
  const corrected = RULE_KEYS.filter((key) => decisions[key]?.kind === "corrected");

  if (screen === "share") {
    return (
      <ShareScreen
        analysis={{ text, ...settled, confirmed, corrected }}
        onBack={() => setScreen("simulation")}
      />
    );
  }

  return (
    <Simulation
      contract={{ label: "Seu contrato", title: "Seu contrato", text, rules: settled.rules }}
      rate={rateFor(rates, settled.rules.adjustment.value?.index)}
      review={{
        statuses: settled.statuses,
        decided: RULE_KEYS.filter((key) => decisions[key] !== undefined),
        corrected,
        owner: {
          question,
          onReview: (rule, current) => {
            setQuestion(current);
            setRuleToReview(rule);
            setScreen("review");
          },
          onShare: (current) => {
            setQuestion(current);
            setScreen("share");
          },
        },
      }}
    />
  );
}
