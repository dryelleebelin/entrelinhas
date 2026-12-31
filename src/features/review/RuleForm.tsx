import { useId, useRef, useState, type FormEvent, type HTMLInputTypeAttribute, type ReactNode } from "react";
import { parseRule, toFields, type FormFields } from "@/domain/lease/rule-form";
import type { RuleKey, RuleValues } from "@/domain/lease/types";
import styles from "./RuleReview.module.css";

type FieldProps = {
  name: string;
  label: string;
  hint?: string;
  type?: HTMLInputTypeAttribute;
  /** Troca o campo de texto por outro controle. */
  options?: [value: string, label: string][];
};

const FIELDS: Record<RuleKey, FieldProps[]> = {
  termMonths: [{ name: "months", label: "Prazo em meses" }],
  startDate: [{ name: "date", label: "Primeiro dia da locação", type: "date" }],
  rentCents: [{ name: "amount", label: "Aluguel por mês, em reais" }],
  dueDay: [{ name: "day", label: "Dia do vencimento" }],
  adjustment: [
    {
      name: "index",
      label: "Índice",
      options: [
        ["", "Escolha"],
        ["IPCA", "IPCA"],
        ["IGP-M", "IGP-M"],
        ["other", "Outro índice"],
      ],
    },
    { name: "everyMonths", label: "De quantos em quantos meses" },
    { name: "cap", label: "Teto do reajuste, em %", hint: "Deixe vazio se o contrato não tem teto." },
  ],
  late: [
    { name: "fine", label: "Multa, em %" },
    { name: "interest", label: "Juros ao mês, em %", hint: "Juros por dia? Multiplique por 30." },
  ],
  earlyExit: [
    {
      name: "kind",
      label: "Como o contrato define a multa",
      options: [
        ["rents", "Em aluguéis"],
        ["fixed", "Em valor fixo"],
      ],
    },
    { name: "rents", label: "Quantos aluguéis" },
    { name: "amount", label: "Valor da multa, em reais" },
    {
      name: "waivedAfter",
      label: "Meses até a multa acabar",
      hint: "Deixe vazio se a multa vale até o fim do contrato.",
    },
    {
      name: "waiverNotice",
      label: "Dias de aviso para não pagar a multa",
      hint: "Deixe vazio se basta cumprir os meses.",
    },
  ],
  noticeDays: [{ name: "days", label: "Dias de antecedência" }],
};

type Props<Key extends RuleKey> = {
  rule: Key;
  value: RuleValues[Key] | null;
  onSave: (value: RuleValues[Key]) => void;
  onCancel: () => void;
};

export function RuleForm<Key extends RuleKey>({ rule, value, onSave, onCancel }: Props<Key>) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [fields, setFields] = useState<FormFields>(() => toFields(rule, value));
  const [problem, setProblem] = useState<{ field: string; message: string } | null>(null);

  const change = (name: string, next: string) => {
    setFields((current) => ({ ...current, [name]: next }));
    setProblem(null);
  };

  function save(event: FormEvent) {
    event.preventDefault();
    const result = parseRule(rule, fields);
    if (result.ok) {
      onSave(result.value);
      return;
    }
    setProblem(result);
    form.current?.querySelector<HTMLElement>(`[name="${result.field}"]`)?.focus();
  }

  const isHidden = (name: string) =>
    rule === "earlyExit" &&
    ((name === "rents" && fields.kind !== "rents") ||
      (name === "amount" && fields.kind !== "fixed") ||
      (name === "waiverNotice" && !fields.waivedAfter?.trim()));

  const renderField = (
    { name, label, hint, type = "text", options }: FieldProps,
    index: number,
  ): ReactNode => {
    const message = problem?.field === name ? problem.message : null;
    const common = {
      id: `${id}-${name}`,
      name,
      value: fields[name] ?? "",
      autoFocus: index === 0,
      "aria-invalid": message !== null,
      "aria-describedby": message || hint ? `${id}-${name}-nota` : undefined,
    };
    return (
      <div key={name} className={styles.formField}>
        <label htmlFor={common.id}>{label}</label>
        {options ? (
          <select {...common} onChange={(event) => change(name, event.target.value)}>
            {options.map(([option, text]) => (
              <option key={option} value={option}>
                {text}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...common}
            type={type}
            inputMode={type === "text" ? "decimal" : undefined}
            autoComplete="off"
            onChange={(event) => change(name, event.target.value)}
          />
        )}
        {(message || hint) && (
          <p id={`${id}-${name}-nota`} className={message ? styles.error : styles.fieldHint}>
            {message ?? hint}
          </p>
        )}
      </div>
    );
  };

  return (
    <form ref={form} className={styles.form} noValidate onSubmit={save}>
      {FIELDS[rule].filter(({ name }) => !isHidden(name)).map(renderField)}
      {rule === "earlyExit" && (
        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={fields.proportional === "yes"}
            onChange={(event) => change("proportional", event.target.checked ? "yes" : "")}
          />
          O contrato diminui a multa conforme o tempo cumprido
        </label>
      )}
      <div className={styles.actions}>
        <button type="submit" className={styles.main}>
          Salvar
        </button>
        <button type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
