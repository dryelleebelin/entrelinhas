import sheet from "@/features/sheet/ContractSheet.module.css";
import styles from "./ContractEntry.module.css";

const LABEL = /(\[(?:CPF|CNPJ|RG|telefone|e-mail|dado bancário)\])/;

/** O texto exato que segue para a leitura, com cada dado trocado aceso pelo marca-texto. */
export function MaskedSheet({ text }: { text: string }) {
  const paragraphs = text.split("\n").filter((line) => line.trim() !== "");
  return (
    <section className={`${sheet.sheet} ${styles.masked}`} aria-label="Texto que será enviado">
      {paragraphs.map((paragraph, index) => (
        <p key={index}>
          {paragraph
            .split(LABEL)
            .map((part, position) => (position % 2 === 1 ? <mark key={position}>{part}</mark> : part))}
        </p>
      ))}
    </section>
  );
}
