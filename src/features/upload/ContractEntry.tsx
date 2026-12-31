"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import { checkContractText } from "@/domain/text/contract-text";
import { joinWrappedLines } from "@/domain/text/wrapped-lines";
import sheet from "@/features/sheet/ContractSheet.module.css";
import styles from "./ContractEntry.module.css";
import { PROBLEMS, type EntryProblem } from "./messages";
import { readPdf } from "./read-pdf";

type Props = {
  /** Texto de volta para edição, quando a pessoa retorna à folha. */
  initialText: string;
  /** Recebe o texto já conferido, com cada parágrafo em uma linha. */
  onSubmit: (text: string) => void;
};

const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

/** `false` até o React assumir a página: antes disso, um clique se perderia. */
const useIsReady = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

export function ContractEntry({ initialText, onSubmit }: Props) {
  const isReady = useIsReady();
  const [isOpening, setIsOpening] = useState(false);
  const [problem, setProblem] = useState<EntryProblem | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);
  // O próprio campo guarda o texto: o que foi colado durante o carregamento não se perde.
  const textField = useRef<HTMLTextAreaElement>(null);

  async function openPdf(file: File | undefined) {
    if (file === undefined || isOpening) return;
    setIsOpening(true);
    setProblem(null);
    setFileName(null);
    const result = await readPdf(file);
    if (result.ok) {
      if (textField.current) textField.current.value = result.text;
      setFileName(file.name);
    } else {
      setProblem(result.reason);
    }
    setIsOpening(false);
  }

  function submit() {
    const text = textField.current?.value ?? "";
    const check = checkContractText(text);
    if (check.ok) {
      onSubmit(joinWrappedLines(text));
      return;
    }
    setProblem(check.reason);
    textField.current?.focus();
  }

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
        <dl className={styles.accepted}>
          <dt>Serve</dt>
          <dd>Aluguel de casa ou apartamento para morar, com prazo definido.</dd>
          <dt>Não serve</dt>
          <dd>Aluguel comercial ou por temporada, compra e venda, trabalho e outros contratos.</dd>
          <dt>Arquivo</dt>
          <dd>
            PDF com texto, de até 4 MB. Se está no Word, copie e cole. Se está em papel ou foto, digite as
            cláusulas de prazo, valor, reajuste, atraso e saída.
          </dd>
        </dl>
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.secondary}
            disabled={!isReady || isOpening}
            data-busy={isOpening || undefined}
            onClick={() => fileInput.current?.click()}
          >
            {isOpening ? "Lendo o PDF" : "Escolher PDF"}
          </button>
          <span className={styles.hint}>Também dá para soltar o arquivo na folha.</span>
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
          defaultValue={initialText}
          readOnly={isOpening}
          onChange={() => {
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
            O texto colado é lido no seu navegador e não sai dele. O PDF passa pelo nosso servidor só para
            virar texto e não fica guardado.
          </p>
          <Link href="/privacidade">Como tratamos o contrato</Link>
        </div>
        <button
          type="button"
          className={styles.primary}
          disabled={!isReady || isOpening}
          data-busy={isOpening || undefined}
          onClick={submit}
        >
          Ler o contrato
        </button>
      </div>
    </main>
  );
}
