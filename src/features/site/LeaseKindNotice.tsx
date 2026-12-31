import type { LeaseKind } from "@/domain/text/lease-kind";
import styles from "./LeaseKindNotice.module.css";

const NAMES: Record<LeaseKind, string> = { commercial: "comercial", seasonal: "por temporada" };

/** O contrato pode ser outro, ou a leitura pode ter errado: o aviso não impede de seguir. */
export function LeaseKindNotice({ id, kind }: { id: string; kind: LeaseKind }) {
  return (
    <p id={id} className={styles.notice}>
      <strong>Este contrato parece ser de aluguel {NAMES[kind]}.</strong> O Entrelinhas foi feito para aluguel
      de moradia, e as contas podem não valer para ele. Se o imóvel é para morar, pode seguir.
    </p>
  );
}
