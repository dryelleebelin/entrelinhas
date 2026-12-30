import Link from "next/link";
import styles from "./HomeHeader.module.css";

type Props = {
  options: { slug: string; label: string }[];
  selected: string;
  onSelect: (slug: string) => void;
};

export function HomeHeader({ options, selected, onSelect }: Props) {
  return (
    <header className={styles.header}>
      <span className={styles.name}>Entrelinhas</span>
      <Link href="/contrato" className={styles.own}>
        Usar meu contrato
      </Link>
      <label className={styles.example}>
        <span>Exemplo:</span>
        <select value={selected} onChange={(event) => onSelect(event.target.value)}>
          {options.map(({ slug, label }) => (
            <option key={slug} value={slug}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </header>
  );
}
