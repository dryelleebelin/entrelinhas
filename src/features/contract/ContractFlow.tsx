"use client";

import { useMemo, useState } from "react";
import { rateFor, type PublishedRates } from "@/domain/indexes/accumulated";
import { checkRules, withholdUnproven } from "@/domain/lease/proof";
import type { LeaseRules } from "@/domain/lease/types";
import { Simulation } from "@/features/simulation/Simulation";
import { ContractEntry } from "@/features/upload/ContractEntry";

const NONE_CONFIRMED: ReadonlySet<never> = new Set();

/** O contrato da pessoa vive só aqui, na memória do navegador. */
export function ContractFlow({ rates }: { rates: PublishedRates }) {
  const [reading, setReading] = useState<{ text: string; rules: LeaseRules } | null>(null);

  const checked = useMemo(() => {
    if (reading === null) return null;
    const statuses = checkRules(reading.text, reading.rules);
    return { statuses, rules: withholdUnproven(reading.rules, statuses, NONE_CONFIRMED) };
  }, [reading]);

  if (reading === null || checked === null) {
    return <ContractEntry onRead={(text, rules) => setReading({ text, rules })} />;
  }
  return (
    <Simulation
      contract={{ label: "Seu contrato", title: "Seu contrato", text: reading.text, rules: checked.rules }}
      rate={rateFor(rates, checked.rules.adjustment.value?.index)}
      statuses={checked.statuses}
    />
  );
}
