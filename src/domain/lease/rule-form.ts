import { isIsoDate } from "./dates";
import { formatNumber } from "./text";
import type { Adjustment, LateFee, Penalty, PriceIndex, RuleKey, RuleValues } from "./types";

export type FormFields = Record<string, string>;
export type FormResult<T> = { ok: true; value: T } | { ok: false; field: string; message: string };

const MAX_MONTHS = 600;
const INDEXES: readonly PriceIndex[] = ["IPCA", "IGP-M", "other"];

class InvalidField extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

const money = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatMoney = (cents: number) => money.format(cents / 100);

/** Número no formato brasileiro: "2.400,00", "2400" ou "6,5". */
function parseDecimal(text: string): number | null {
  const plain = text
    .replace(/^\s*r\$/i, "")
    .replace(/%\s*$/, "")
    .trim();
  if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(plain)) return null;
  return Number(plain.replaceAll(".", "").replace(",", "."));
}

function read(fields: FormFields, field: string, min: number, max: number, message: string): number {
  const value = parseDecimal(fields[field] ?? "");
  if (value === null || value < min || value > max) throw new InvalidField(field, message);
  return value;
}

function readWhole(fields: FormFields, field: string, min: number, max: number, message: string): number {
  const value = read(fields, field, min, max, message);
  if (!Number.isInteger(value)) throw new InvalidField(field, message);
  return value;
}

const readCents = (fields: FormFields) =>
  Math.round(read(fields, "amount", 0.01, 10_000_000, "Escreva um valor em reais, como 2.400,00.") * 100);

type Form<T> = { toFields: (value: T | null) => FormFields; parse: (fields: FormFields) => T };

const forms: { [Key in RuleKey]: Form<RuleValues[Key]> } = {
  termMonths: {
    toFields: (months) => ({ months: months === null ? "" : String(months) }),
    parse: (fields) =>
      readWhole(fields, "months", 1, MAX_MONTHS, "Escreva um número inteiro de meses, de 1 a 600."),
  },
  startDate: {
    toFields: (date) => ({ date: date ?? "" }),
    parse: ({ date = "" }) => {
      if (!isIsoDate(date)) throw new InvalidField("date", "Escolha uma data que exista no calendário.");
      return date;
    },
  },
  rentCents: {
    toFields: (cents) => ({ amount: cents === null ? "" : formatMoney(cents) }),
    parse: readCents,
  },
  dueDay: {
    toFields: (day) => ({ day: day === null ? "" : String(day) }),
    parse: (fields) => readWhole(fields, "day", 1, 31, "Escreva um dia do mês, de 1 a 31."),
  },
  adjustment: {
    toFields: (value: Adjustment | null) => ({
      index: value?.index ?? "",
      everyMonths: value === null ? "" : String(value.everyMonths),
      cap: value?.capPercent == null ? "" : formatNumber(value.capPercent),
    }),
    parse: (fields) => {
      const index = INDEXES.find((name) => name === fields.index);
      if (index === undefined) throw new InvalidField("index", "Escolha o índice que está no contrato.");
      const everyMonths = readWhole(
        fields,
        "everyMonths",
        1,
        MAX_MONTHS,
        "Escreva de quantos em quantos meses, como 12.",
      );
      const hasCap = (fields.cap ?? "").trim() !== "";
      const capPercent = hasCap
        ? read(fields, "cap", 0, 100, "Escreva o teto em %, de 0 a 100, ou deixe vazio.")
        : null;
      return { index, everyMonths, capPercent };
    },
  },
  late: {
    toFields: (value: LateFee | null) => ({
      fine: value === null ? "" : formatNumber(value.finePercent),
      interest: value === null ? "" : formatNumber(value.monthlyInterestPercent),
    }),
    parse: (fields) => ({
      finePercent: read(fields, "fine", 0, 100, "Escreva a multa em %, de 0 a 100. Sem multa, escreva 0."),
      monthlyInterestPercent: read(
        fields,
        "interest",
        0,
        100,
        "Escreva os juros ao mês em %, de 0 a 100. Sem juros, escreva 0.",
      ),
    }),
  },
  earlyExit: {
    toFields: (value: Penalty | null) => ({
      kind: value?.kind ?? "rents",
      rents: value?.kind === "rents" ? formatNumber(value.rents) : "",
      amount: value?.kind === "fixed" ? formatMoney(value.amountCents) : "",
      proportional: value?.proportional ? "yes" : "",
    }),
    parse: (fields) => {
      const proportional = fields.proportional === "yes";
      if (fields.kind === "fixed") return { kind: "fixed", amountCents: readCents(fields), proportional };
      const rents = read(fields, "rents", 0.01, 100, "Escreva quantos aluguéis, como 3 ou 1,5.");
      return { kind: "rents", rents, proportional };
    },
  },
  noticeDays: {
    toFields: (days) => ({ days: days === null ? "" : String(days) }),
    parse: (fields) => readWhole(fields, "days", 0, 365, "Escreva um número inteiro de dias, de 0 a 365."),
  },
};

/** Valor da regra como a pessoa o vê no formulário. Sem valor, os campos vêm vazios. */
export function toFields<Key extends RuleKey>(key: Key, value: RuleValues[Key] | null): FormFields {
  return forms[key].toFields(value);
}

/** Lê o formulário. No primeiro campo inválido, diz qual é e como corrigir. */
export function parseRule<Key extends RuleKey>(key: Key, fields: FormFields): FormResult<RuleValues[Key]> {
  try {
    return { ok: true, value: forms[key].parse(fields) };
  } catch (error) {
    if (error instanceof InvalidField) return { ok: false, field: error.field, message: error.message };
    throw error;
  }
}
