"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import type { LeaseRules } from "@/domain/lease/types";
import { checkContractText } from "@/domain/text/contract-text";
import { maskPersonalData } from "@/domain/text/mask";
import sheet from "@/features/sheet/ContractSheet.module.css";
import styles from "./ContractEntry.module.css";
import { MaskedSheet } from "./MaskedSheet";
import { describeMasked, PROBLEMS, READING_PROBLEMS, type EntryProblem } from "./messages";
import { readPdf } from "./read-pdf";
import { requestReading } from "./request-reading";

type Step = "writing" | "opening" | "review" | "reading";

type Props = {
  /** Recebe o texto mascarado e as regras que a IA leu nele. */
  onRead: (text: string, rules: LeaseRules) => void;
};

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

export function ContractEntry({ onRead }: Props) {
  const [step, setStep] = useState<Step>("writing");
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<EntryProblem | null>(null);
  const [readingProblem, setReadingProblem] = useState<keyof typeof READING_PROBLEMS | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);
  const textField = useRef<HTMLTextAreaElement>(null);
  const reviewTitle = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef<Step>("writing");

  const masked = useMemo(() => maskPersonalData(text.trim()), [text]);

  // O foco acompanha a troca de tela, para quem usa teclado ou leitor de tela.
  useEffect(() => {
    if (step === "review" && previousStep.current === "writing") {
      window.scrollTo({ top: 0, behavior: "instant" });
      reviewTitle.current?.focus({ preventScroll: true });
    } else if (previousStep.current === "review") {
      textField.current?.focus();
    }
    previousStep.current = step;
  }, [step]);

  async function openPdf(file: File | undefined) {
    if (file === undefined || step === "opening") return;
    setStep("opening");
    setProblem(null);
    setFileName(null);
    const result = await readPdf(file);
    if (result.ok) {
      setText(result.text);
      setFileName(file.name);
    } else {
      setProblem(result.reason);
    }
    setStep("writing");
  }

  function startReview() {
    const check = checkContractText(text);
    if (check.ok) {
      setReadingProblem(null);
      setStep("review");
      return;
    }
    setProblem(check.reason);
    textField.current?.focus();
  }

  async function read() {
    setStep("reading");
    setReadingProblem(null);
    const response = await requestReading(masked.text);
    if (response.ok) {
      onRead(masked.text, response.rules);
      return;
    }
    setReadingProblem(response.reason);
    setStep("review");
  }

  if (step === "review" || step === "reading") {
    const isReading = step === "reading";
    return (
      <main className={styles.layout}>
        <div className={`${styles.intro} ${styles.sticky}`}>
          <h1 ref={reviewTitle} tabIndex={-1}>
            É este o texto que a IA vai ler.
          </h1>
          <p>{describeMasked(masked.found)}</p>
          <p>Nomes e endereços continuam no texto. Se não quiser enviar algum, apague antes de seguir.</p>
          <p>
            Ao continuar, este texto vai para a Anthropic, a empresa da IA, que pode guardá-lo por até 30
            dias. Nós não guardamos o texto.
          </p>
          <div className={styles.buttons}>
            <button type="button" className={styles.primary} disabled={isReading} onClick={() => void read()}>
              Ler o contrato
            </button>
            <button
              type="button"
              className={styles.secondary}
              disabled={isReading}
              onClick={() => setStep("writing")}
            >
              Editar o texto
            </button>
          </div>
          <div role="alert">
            {readingProblem && <p className={styles.problem}>{READING_PROBLEMS[readingProblem]}</p>}
          </div>
          <p role="status" className={styles.progress}>
            {isReading && (
              <span>Procurando as cláusulas. Em contratos longos, isso pode passar de um minuto.</span>
            )}
          </p>
        </div>
        <div className={styles.paper}>
          <MaskedSheet text={masked.text} />
        </div>
      </main>
    );
  }

  const isOpening = step === "opening";
  return (
    <main
      className={styles.layout}
      onDragOver={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
      }}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        setIsDragging(false);
        void openPdf(event.dataTransfer.files[0]);
      }}
    >
      <div className={styles.intro}>
        <h1>Cole seu contrato ou envie o PDF.</h1>
        <p>
          Vale para aluguel residencial. Se o contrato está em papel, digite só as cláusulas de prazo, valor,
          reajuste, atraso e saída.
        </p>
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.secondary}
            disabled={isOpening}
            onClick={() => fileInput.current?.click()}
          >
            {isOpening ? "Lendo o PDF" : "Escolher PDF"}
          </button>
          <span className={styles.hint}>
            Até 4 MB. <span>Também dá para soltar o arquivo na folha.</span>
          </span>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(event) => {
            void openPdf(event.target.files?.[0]);
            event.target.value = ""; // permite escolher o mesmo arquivo de novo
          }}
        />
      </div>

      <div className={styles.paper} data-dragging={isDragging || undefined}>
        <textarea
          ref={textField}
          className={`${sheet.sheet} ${styles.field}`}
          aria-label="Texto do contrato"
          aria-describedby="problema"
          aria-invalid={problem !== null}
          placeholder="Cole aqui o texto do contrato"
          spellCheck={false}
          value={text}
          readOnly={isOpening}
          onChange={(event) => {
            setText(event.target.value);
            setProblem(null);
            setFileName(null);
          }}
        />
        {isDragging && <p className={styles.drop}>Solte o PDF aqui</p>}
      </div>

      <div className={styles.next}>
        <div id="problema" role="alert">
          {problem && <p className={styles.problem}>{PROBLEMS[problem]}</p>}
        </div>
        <p role="status">{fileName && `Lemos o arquivo ${fileName}. Confira o texto na folha.`}</p>
        <div className={styles.privacy}>
          <h2>O que acontece com o seu contrato</h2>
          <p>
            O PDF passa pelo nosso servidor só para virar texto e não fica guardado. CPF, RG, telefone, e-mail
            e dados bancários são trocados por rótulos no seu navegador. Nada vai para a IA antes de você
            revisar.
          </p>
        </div>
        <button type="button" className={styles.primary} disabled={isOpening} onClick={startReview}>
          Revisar o texto
        </button>
      </div>
    </main>
  );
}
