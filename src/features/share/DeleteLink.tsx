"use client";

import { useEffect, useRef, useState } from "react";
import { deleteLink } from "./links";
import styles from "./Share.module.css";

type Props = { token: string; onDeleted: () => void };

/** Apagar não tem volta, então pede uma confirmação ali mesmo. */
export function DeleteLink({ token, onDeleted }: Props) {
  const [step, setStep] = useState<"idle" | "asking" | "deleting" | "failed">("idle");
  const confirm = useRef<HTMLButtonElement>(null);
  const isAsking = step !== "idle";

  useEffect(() => {
    if (isAsking) confirm.current?.focus();
  }, [isAsking]);

  async function erase() {
    if (step === "deleting") return;
    setStep("deleting");
    if (await deleteLink(token)) onDeleted();
    else setStep("failed");
  }

  if (!isAsking) {
    return (
      <button type="button" className={styles.quiet} onClick={() => setStep("asking")}>
        Apagar agora
      </button>
    );
  }

  return (
    <div className={styles.confirm} role="group" aria-label="Apagar a análise">
      <p role="alert">
        {step === "failed"
          ? "Não conseguimos apagar. O link continua valendo. Tente de novo em instantes."
          : "O texto e as regras somem do site, e o link para de abrir. Não dá para desfazer."}
      </p>
      <button
        ref={confirm}
        type="button"
        className={styles.secondary}
        aria-disabled={step === "deleting"}
        onClick={() => void erase()}
      >
        {step === "deleting" ? "Apagando" : step === "failed" ? "Tentar de novo" : "Apagar de vez"}
      </button>
      <button
        type="button"
        className={styles.quiet}
        disabled={step === "deleting"}
        onClick={() => setStep("idle")}
      >
        Manter
      </button>
    </div>
  );
}
