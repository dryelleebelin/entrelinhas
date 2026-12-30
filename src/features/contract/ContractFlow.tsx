"use client";

import { useMemo, useState } from "react";
import { rateFor, type PublishedRates } from "@/domain/indexes/accumulated";
import { checkRules, withholdUnproven } from "@/domain/lease/proof";
import { readContract } from "@/domain/reader/read-contract";
import { Simulation } from "@/features/simulation/Simulation";
import { ContractEntry } from "@/features/upload/ContractEntry";

const NONE_CONFIRMED: ReadonlySet<never> = new Set();

/** O contrato da pessoa vive só aqui, na memória do navegador. */
export function ContractFlow({ rates }: { rates: PublishedRates }) {
  const [text, setText] = useState<string | null>(null);

  const checked = useMemo(() => {
    if (text === null) return null;
    const rules = readContract(text);
    const statuses = checkRules(text, rules);
    return { statuses, rules: withholdUnproven(rules, statuses, NONE_CONFIRMED) };
  }, [text]);

  if (text === null || checked === null) return <ContractEntry onSubmit={setText} />;
  return (
    <Simulation
      contract={{ label: "Seu contrato", title: "Seu contrato", text, rules: checked.rules }}
      rate={rateFor(rates, checked.rules.adjustment.value?.index)}
      statuses={checked.statuses}
    />
  );
}
