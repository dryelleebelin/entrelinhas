import type { LeaseRules } from "@/domain/lease/types";

/** Um contrato pronto para simular: o texto que aparece na folha e as regras lidas dele. */
export type SimulationContract = {
  label: string;
  title: string;
  text: string;
  rules: LeaseRules;
};
