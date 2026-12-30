import type { LeaseRules } from "./types";

/** Um contrato pronto para simular: o texto que aparece na folha e as regras lidas dele. */
export type LeaseContract = {
  label: string;
  title: string;
  text: string;
  rules: LeaseRules;
};
