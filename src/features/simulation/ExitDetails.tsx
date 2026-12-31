import { useId } from "react";
import { formatCents } from "@/domain/lease/money";
import type { Deposit } from "@/domain/reader/read-deposit";
import type { ExitDetailsView } from "./describe-exit-details";
import styles from "./ExitDetails.module.css";

type Props = { details: ExitDetailsView; deposit: Deposit | null };

export function ExitDetails({ details, deposit }: Props) {
  const id = useId();
  return (
    <section className={styles.details} aria-labelledby={id}>
      <h2 id={id}>A multa ao longo do contrato</h2>
      <p>{details.intro}</p>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Sai após</th>
            <th scope="col">Faltam</th>
            {details.amountLabels.map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {details.rows.map(({ when, remaining, amounts }) => (
            <tr key={when}>
              <th scope="row">{when}</th>
              <td>{remaining}</td>
              {amounts.map((amount, index) => (
                <td key={details.amountLabels[index]}>{amount}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Além da multa, você ainda paga o que estiver em aberto, como aluguel, condomínio, IPTU e contas de
        consumo que o contrato deixa com você, e danos comprovados no imóvel. Isso não entra nesta conta.
      </p>
      {deposit && (
        <p>
          O contrato prevê caução de {formatCents(deposit.amountCents)}.
          {deposit.refund && (
            <>
              {" "}
              Sobre a devolução, ele diz{deposit.refund.number && ` na cláusula ${deposit.refund.number}`}: “
              {deposit.refund.excerpt}”
            </>
          )}
        </p>
      )}
    </section>
  );
}
