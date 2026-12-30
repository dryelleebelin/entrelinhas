import type { Metadata } from "next";
import Link from "next/link";
import { NoticePage } from "@/features/site/Notice";

export const metadata: Metadata = { title: "Página não encontrada | Entrelinhas" };

export default function NotFound() {
  return (
    <NoticePage title="Esta página não existe." action={<Link href="/">Ver a simulação</Link>}>
      <p>O endereço pode ter mudado ou ter sido copiado pela metade.</p>
    </NoticePage>
  );
}
