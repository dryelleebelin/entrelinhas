# Entrelinhas

Simulador de contrato de aluguel. Você cola o contrato e pergunta "e se eu sair antes?". O site responde com o valor e acende, no próprio texto, as cláusulas que geraram a conta.

**No ar:** https://entrelinhas-umber.vercel.app

![Simulação do contrato de exemplo: à esquerda, a folha com quatro cláusulas marcadas em amarelo; à direita, a resposta com o valor](docs/captura.png)

## O problema

Quem aluga um imóvel costuma assinar sem saber quanto custa sair antes, atrasar ou ter um reajuste. A conta está no contrato, mas escondida no texto.

O Entrelinhas responde a três perguntas:

- **E se eu sair antes?** Mostra a multa que o contrato cobra e a multa proporcional que a Lei do Inquilinato manda aplicar.
- **E se eu atrasar?** Soma multa e juros por dia de atraso.
- **E se o índice subir?** Começa no IPCA ou no IGP-M dos últimos 12 meses, publicado pelo Banco Central.

A página inicial já traz três contratos fictícios, sem cadastro.

## Como funciona

```mermaid
flowchart LR
  subgraph Navegador
    A[Texto colado] --> B[Leitor por padrões]
    B --> C[Conferência do trecho]
    C --> D[Pessoa confirma ou corrige]
    D --> E[Motor de cálculo]
    E --> F[Resposta e cláusulas acesas]
  end
  P[PDF] -->|só para virar texto| S[Servidor]
  S --> A
  D -.->|só se a pessoa pedir| M[Texto mascarado]
  M -.-> N[(Postgres, 30 dias)]
  K[Banco Central] --> N
  N --> E
```

O leitor só localiza as cláusulas e devolve o valor com o trecho literal. Quem calcula é código puro e testado. Uma regra só entra na conta se o trecho existir no contrato e, quando é dinheiro, se o valor estiver escrito nele. Sem essa prova, ela fica de fora até a pessoa decidir.

## Quanto o leitor acerta

**Em 10 contratos que ele nunca tinha visto, acertou 71 de 80 campos (88,8%). A meta era 95% e não foi atingida.** Em 6 campos, ele pediu para a pessoa preencher. Em 3, errou sem avisar, e 2 deles eram valores em dinheiro.

Os erros dessa medição foram corrigidos com teste, mas a versão corrigida não foi medida em contratos inéditos. As cinco rodadas, o método e os limites estão em [evals/README.md](evals/README.md). Por isso o site mostra cada regra ao lado do texto e pede que a pessoa confira.

## Decisões técnicas

| Decisão | Motivo |
| --- | --- |
| Leitura separada do cálculo | Uma leitura errada pode ser vista e corrigida. Uma conta errada, não. |
| Domínio sem dependências (`src/domain`) | O mesmo código roda no navegador, no servidor e nos testes. Uma regra de lint impede importar algo de fora. |
| Dinheiro em centavos inteiros | Números com vírgula acumulam erro. O arredondamento acontece uma vez, no fim. |
| Regra ausente bloqueia a conta | Tratar o que falta como zero daria um valor falso com cara de certo. |
| Texto lido no navegador | O contrato tem dados pessoais. O que não é enviado não vaza. |
| Só o hash do link no banco | Quem ler o banco não consegue abrir nenhuma análise. |
| CSS Modules, sem biblioteca de componentes | O visual é próprio, e são poucas telas. |

## O que foi descartado

- **Leitura por IA.** Era o plano original, com a API da Claude. Saiu porque o projeto não pode ter custo. O código continua em `src/server/ai`, desligado: nenhuma página o chama, e ele **só foi testado com respostas simuladas**, nunca com a API de verdade.
- **Medir até passar.** Repetir a avaliação com contratos novos até chegar a 95% esconderia o erro. A última rodada foi definida antes de rodar.
- **Mascarar nomes e endereços.** Não há padrão seguro para achá-los. O site avisa que eles continuam no texto antes de salvar.

## Limites conhecidos

- Só trata de aluguel residencial e olha oito regras do contrato.
- Avisa quando o contrato parece comercial ou por temporada, mas só reconhece as frases mais comuns, como "locação comercial" e "para fins comerciais".
- PDF escaneado não tem texto para ler. O site avisa e oferece colar.
- O cabeçalho e o rodapé do PDF só saem do texto quando se repetem nas páginas. Num contrato de uma página, eles ficam.
- A lei manda calcular a multa proporcional, mas não traz a fórmula. O site usa `multa × meses que faltam ÷ prazo`.
- A máscara de dados pessoais segue padrões e pode deixar algo passar.
- Os contratos da avaliação são fictícios, escritos por IA. Contratos reais podem ser mais difíceis.
- Não substitui um advogado.

## Como rodar

Precisa do Node 22.13 ou mais novo.

```bash
npm ci
npm run dev
```

O site abre em http://localhost:3000. Sem banco, os exemplos e a leitura do contrato funcionam; o link privado, não.

Para ligar o banco local, que não precisa de Docker:

```bash
cp .env.example .env.local   # preencha DATABASE_URL com o endereço que o próximo comando mostrar
npm run db:local             # deixe aberto e use outro terminal para o resto
npm run db:migrate
npm run db:seed
```

## Como testar

```bash
npm run typecheck && npm run lint && npm run format:check
npm run test:coverage        # exige 90% de cobertura em src/domain
npm run eval                 # mede o leitor
npx playwright install       # só na primeira vez
npm run build && npm run test:e2e
```

Os testes de navegador rodam em Chromium, Firefox e WebKit, em tamanho de computador e de celular, com um Postgres em memória e com o axe.

## Tecnologias

Next.js 16, React 19, TypeScript, PostgreSQL com Drizzle, Zod, unpdf, Vitest, Playwright e axe. O GitHub Actions roda as verificações a cada envio, e a Vercel publica a `main`.

## Projetos parecidos

- [AluguelOK](https://aluguelok.com.br/) dá uma nota ao contrato.
- [LeaseGuard](https://www.leaseguard.ai/) simula custos, em inglês.

A diferença aqui é ver a cláusula acender ao lado da conta e poder conferir cada regra.
