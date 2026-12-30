import type { LeaseRules } from "../lease/types";
import { type Candidate, choose } from "./candidates";
import { readAdjustment } from "./read-adjustment";
import { readEarlyExit } from "./read-early-exit";
import { readLate } from "./read-late";
import { readNotice } from "./read-notice";
import { readDueDay, readRent } from "./read-rent";
import { readStart, readTerm } from "./read-term";
import { splitSentences, type Sentence } from "./sentences";

/** Localiza as regras no contrato por padrões de texto. Não calcula e não completa o que falta. */
export function readContract(contract: string): LeaseRules {
  const sentences = splitSentences(contract);
  const each = <T>(read: (sentence: Sentence) => Candidate<T>[]) => choose(contract, sentences.flatMap(read));
  const eachWindow = <T>(read: (all: Sentence[], index: number) => Candidate<T>[]) =>
    choose(
      contract,
      sentences.flatMap((_, index) => read(sentences, index)),
    );

  return {
    termMonths: each(readTerm),
    startDate: each(readStart),
    rentCents: each(readRent),
    dueDay: each(readDueDay),
    adjustment: eachWindow(readAdjustment),
    late: eachWindow(readLate),
    earlyExit: eachWindow(readEarlyExit),
    noticeDays: eachWindow(readNotice),
  };
}
