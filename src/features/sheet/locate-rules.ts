import type { LeaseRules } from "@/domain/lease/types";
import { findExcerpt } from "@/domain/text/excerpts";
import type { KeyedRange } from "@/domain/text/paragraphs";

/** Onde cada regra está no contrato, para o marca-texto acender o trecho certo. */
export function locateRules(text: string, rules: LeaseRules): KeyedRange[] {
  return Object.entries(rules).flatMap(([key, { excerpt }]) => {
    const range = excerpt === null ? null : findExcerpt(text, excerpt);
    return range === null ? [] : [{ ...range, key }];
  });
}
