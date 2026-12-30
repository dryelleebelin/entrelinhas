import Link from "next/link";
import { NoticePage } from "@/features/site/Notice";

export default function AnalysisNotFound() {
  return (
    <NoticePage
      title="Este link não abre nenhuma análise."
      action={<Link href="/contrato">Usar meu contrato</Link>}
    >
      <p>
        Ela pode ter sido apagada ou ter passado dos 30 dias. Confira também se o endereço foi copiado
        inteiro.
      </p>
    </NoticePage>
  );
}
