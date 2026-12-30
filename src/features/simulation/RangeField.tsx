import { useId } from "react";
import type { RangeSettings } from "./questions";
import styles from "./RangeField.module.css";

type Props = {
  settings: RangeSettings;
  value: number;
  /** Valor em palavras, para quem vê e para o leitor de tela. */
  position: string;
  onChange: (value: number) => void;
};

export function RangeField({ settings, value, position, onChange }: Props) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className="visually-hidden" htmlFor={id}>
        {settings.label}
      </label>
      <input
        id={id}
        className={styles.range}
        type="range"
        min={settings.min}
        max={settings.max}
        step={settings.step}
        value={value}
        aria-valuetext={position}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
      <div className={styles.marks} aria-hidden="true">
        <span>{settings.minLabel}</span>
        <strong>{position}</strong>
        <span>{settings.maxLabel}</span>
      </div>
    </div>
  );
}
