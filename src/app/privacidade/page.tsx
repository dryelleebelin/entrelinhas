import type { Metadata } from "next";
import Link from "next/link";
import sheet from "@/features/sheet/ContractSheet.module.css";
import { PageHeader } from "@/features/site/PageHeader";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Privacidade e limites | Entrelinhas",
  description:
    "O que o Entrelinhas faz com o seu contrato, o que fica guardado, por quanto tempo, e o que a simulação não garante.",
};

export default function PrivacyPage() {
  return (
    <>
      <PageHeader />
      <main className={styles.layout}>
        <div className={styles.panel}>
          <h1>Seu contrato só é guardado se você pedir.</h1>
          <p>
            O texto que você cola é lido no seu próprio navegador. O site não usa cadastro, cookies, anúncios
            nem ferramentas que acompanham a sua visita.
          </p>
          <p>As contas ajudam a entender o contrato, mas não substituem um advogado.</p>
          <Link href="/contrato" className={styles.own}>
            Usar meu contrato
          </Link>
        </div>

        <article className={`${sheet.sheet} ${styles.paper}`}>
          <h2>Quando você cola o texto</h2>
          <p>
            Um programa que roda na página procura as cláusulas. O texto não é enviado e some quando você
            fecha ou recarrega a página. Nenhuma inteligência artificial lê o contrato.
          </p>

          <h2>Quando você envia um PDF</h2>
          <p>
            O arquivo vai para o servidor do site só para virar texto, volta para o seu navegador e não é
            guardado.
          </p>

          <h2>Quando você cria um link privado</h2>
          <p>
            O site guarda o texto, as regras lidas e o que você conferiu. Antes disso, troca por rótulos CPF,
            CNPJ, RG, telefone, e-mail e dados bancários, e mostra como vai ficar. A troca segue padrões e
            pode deixar algo passar. Nomes e endereços não são trocados.
          </p>
          <p>
            O link abre por 30 dias. Depois disso ele para de funcionar, e o conteúdo é apagado quando alguém
            cria o próximo link. Você pode apagar na hora, na própria análise.
          </p>
          <p>
            O endereço é sorteado e funciona como uma senha: quem o tiver pode ver a análise e também apagar.
            Mande só para quem deve ver.
          </p>

          <h2>O que fica registrado</h2>
          <p>
            Quando algo falha, o site anota só o tipo do erro, nunca o contrato. O serviço que hospeda o site
            pode registrar dados técnicos do acesso, como o endereço IP e a página aberta, o que inclui o
            endereço de um link privado.
          </p>

          <h2>O que a leitura não garante</h2>
          <p>
            Ela erra. Em um teste com 10 contratos fictícios que o programa nunca tinha visto, ele acertou 71
            de 80 informações, deixou 6 para a pessoa preencher e errou 3 sem avisar. Compare cada regra com o
            texto antes de confiar na conta.
          </p>

          <h2>O que a conta não garante</h2>
          <p>
            O site só trata de aluguel residencial e olha oito regras: prazo, início, valor, vencimento,
            reajuste, atraso, saída antecipada e aviso. Outras cláusulas podem mudar o resultado.
          </p>
          <p>
            O{" "}
            <a href="https://www.planalto.gov.br/ccivil_03/leis/l8245.htm">artigo 4º da Lei do Inquilinato</a>{" "}
            manda pagar a multa de saída proporcional ao período cumprido, mas não traz uma fórmula. O site
            multiplica a multa pelos meses que faltam e divide pelo prazo. Um juiz ou o próprio contrato podem
            chegar a outro valor.
          </p>
          <p>
            O IPCA e o IGP-M vêm do Banco Central, com a data da consulta na tela. Eles mostram o passado, não
            o próximo reajuste.
          </p>
        </article>
      </main>
    </>
  );
}
