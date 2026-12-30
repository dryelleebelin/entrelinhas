import { useId, type KeyboardEvent } from "react";
import { nextKeyboardValue, type RangeSettings } from "./questions";

import styles from "./RangeField.module.css";

const DIRECTIONS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };

type Props = {
  settings: RangeSettings;
  value: number;
  /** Valor em palavras, para quem vê e para o leitor de tela. */
  position: string;
  onChange: (value: number) => void;
};

export function RangeField({ settings, value, position, onChange }: Props) {
  const id = useId();

  function moveWithArrows(event: KeyboardEvent) {
    const direction = DIRECTIONS[event.key];
    if (direction === undefined) return;
    event.preventDefault();
    const next = nextKeyboardValue(value, direction, settings.keyStep);
    onChange(Math.min(settings.max, Math.max(settings.min, next)));
  }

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
        onKeyDown={moveWithArrows}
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
