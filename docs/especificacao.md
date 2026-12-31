# Especificação do Entrelinhas

Cópia fiel das seções 2 a 6 e 10 da especificação aprovada. A numeração original foi mantida. As etapas ficam em `docs/progresso.md`, e as regras de trabalho, em `CLAUDE.md`.

## Mudança aprovada em 30/12/2026: leitura por código

O projeto não pode ter nenhum custo. Por isso a leitura por IA saiu do site, e quem localiza as cláusulas é um leitor em código, por padrões de texto. Onde o texto abaixo fala em leitura por IA, vale o que está aqui:

- O leitor roda no navegador. O texto colado não sai do aparelho. O PDF ainda passa pelo servidor para virar texto.
- Ele devolve o mesmo formato previsto para a IA: valor, trecho literal e número da cláusula. A conferência dos trechos continua valendo.
- Se o texto é contraditório ou ele não chega a um valor seguro, aponta a cláusula sem valor. A pessoa preenche o que faltar.
- Não há limite de uso, aviso de envio nem etapa de revisar o texto antes do envio, porque não há envio. O mascaramento passa a valer para o link privado.
- A avaliação da seção 4 mede o leitor, é gratuita e tem a mesma meta.
- O código da leitura por IA fica no repositório, desligado. Ele só foi testado com respostas simuladas, e o README precisa dizer isso.

## Acréscimo pedido em 30/12/2026: isenção e detalhe da multa

- **Isenção:** se o contrato diz que a multa acaba depois de certo tempo, com ou sem aviso, a conta mostra os dois casos. Com qualquer outra condição, a multa fica sem valor e a pessoa decide.
- **Multa ao longo do contrato:** a pergunta sobre sair ganha uma tabela com a multa em alguns meses, o que ainda se paga à parte e o que o contrato diz da caução.

## 2. Objetivo e conceito

**O problema:** quem aluga um imóvel assina sem saber quanto custa sair antes, atrasar ou sofrer um reajuste. A conta está no contrato, mas escondida no texto.

**O produto:** a pessoa cola o contrato de aluguel ou envia o PDF e pergunta "e se eu sair antes?". O site responde com o valor em tamanho de manchete e acende, no próprio contrato, as cláusulas que geraram a conta.

**A ideia técnica que sustenta tudo:** a IA só lê. Ela localiza as cláusulas e devolve dados estruturados com o trecho literal. Quem calcula é código puro e testado, e a pessoa confere cada regra com o texto antes de confiar nela.

**Público:** quem vai assinar ou já assinou um contrato de aluguel residencial. Para o recrutador, a demonstração funciona em um minuto, sem cadastro e sem gastar IA.

**Projetos parecidos, para citar no README:** AluguelOK (https://aluguelok.com.br/) dá uma nota ao contrato, e LeaseGuard (https://www.leaseguard.ai/) simula custos em inglês. O diferencial aqui é ver a cláusula acender ao lado da conta e poder conferir a regra.

## 3. Design e experiência

**Referência:** o protótipo do anexo. A versão navegável fica em https://claude.ai/artifact/T6h6ScP4iyidofw5nbeR4X#entrelinhas (link privado, só abre na minha conta; o anexo basta).

**Conceito visual:** uma folha de contrato em papel branco sobre azul intenso, com marca-texto amarelo. A folha é a estrela. O resto é quieto.

| Uso | Cor |
|---|---|
| Fundo da página | `#2437c9` |
| Texto sobre o azul | `#ffffff` |
| Folha | `#ffffff`, texto `#15172b`, cláusula apagada `#5b5e76` |
| Marca-texto e caixa de resultado | `#ffe24a`, com texto `#15172b` |
| Fundo da regra lida | `#1727a0` |
| Sombra da folha | `0 18px 50px #0b146055` |

**Tipografia:** Newsreader 600 para títulos, folha e valores, com algarismos tabulares. Onest 400, 500 e 700 para a interface, em 16 px. O título da resposta usa `clamp(28px, 3.3vw, 42px)`, entrelinha 1,08 e espaçamento -0,015em. Reserve a altura de duas linhas para a página não pular.

**Layout no computador:** duas colunas, folha à esquerda (1fr) e painel à direita (1.02fr). O painel tem, nesta ordem: abas em pílula com as três perguntas, resposta em manchete, régua deslizante, dois valores lado a lado, sugestão de negociação e a regra lida com o botão de conferência.

**No celular (abaixo de 800 px):** uma coluna, com o painel primeiro e a folha depois. Ao mudar de pergunta, ofereça um atalho para "Ver no contrato", que leva à primeira cláusula acesa.

**Movimento**
- O marca-texto cresce da esquerda para a direita em 0,7 s (`background-size`), inclusive quando a cláusula quebra em várias linhas.
- A nota azul da lei aparece encostada na cláusula, com cantos `2px 14px 14px 14px`.
- Os valores mudam junto com a régua, sem atraso e sem contagem animada.

**Telas**
1. **Início:** a simulação do contrato de exemplo já funcionando. Não faça uma landing page antes do produto. Acima dela, uma linha com "Usar meu contrato" e a troca entre três exemplos.
2. **Enviar contrato:** colar texto ou soltar um PDF, com aviso claro sobre privacidade antes do envio. A tela diz quais contratos e arquivos servem, e um contrato que pareça comercial ou por temporada recebe aviso (pedidos em 30/12/2026).
3. **Conferir regras:** cada regra lida ao lado do trecho do contrato. A pessoa confirma, corrige ou marca "não consta".
4. **Simular:** a tela do protótipo, com o contrato dela.
5. **Privacidade e limites:** o que é enviado, para onde, por quanto tempo, e que o site não substitui um advogado.

**Defeitos do protótipo que você deve corrigir**
- Ele diz "custa" sem explicar o mês. Deixe claro que é a saída ao fim daquele mês.
- Se o contrato já prevê multa proporcional, os dois valores ficam iguais. Nesse caso, diga "O contrato já calcula de forma proporcional" em vez de sugerir negociação.
- A frase "costuma ser simples de negociar" não tem fonte. Troque por uma sugestão neutra, como "Você pode pedir outro vencimento antes de assinar".
- As contas usam números com vírgula. Use centavos inteiros.

**Para não parecer template nem feito por IA, evite:**
- rótulos em caixa alta espaçada acima dos títulos, numeração 01/02/03 decorativa e uma palavra do título em outra cor;
- fileiras de cards iguais com a mesma borda e a mesma sombra, vidro fosco, gradiente roxo e brilho neon;
- emoji como ícone, seta em texto de botão, fonte monoespaçada em rótulo e frases de efeito vazias;
- elementos surgindo de baixo para cima em toda seção. O movimento responde a uma ação ou explica uma mudança.

**Responsividade:** desenhe de verdade para 360, 390, 768, 1024, 1280, 1440 e 1920 px. Nada pode alargar a página. Alvos de toque com pelo menos 44 px e campos com texto de 16 px ou mais.

## 4. Funcionalidades e regras

### Motor de regras (funções puras, sem IA, sem banco e sem React)

Dinheiro sempre em centavos inteiros. Arredonde só no fim, com meio centavo para cima.

```ts
type Clause<T> = { value: T | null; excerpt: string | null; number: string | null }
type Penalty =
  | { kind: "rents"; rents: number; proportional: boolean }
  | { kind: "fixed"; amountCents: number; proportional: boolean }
type LeaseRules = {
  termMonths: Clause<number>; startDate: Clause<string>; rentCents: Clause<number>; dueDay: Clause<number>
  adjustment: Clause<{ index: "IPCA" | "IGP-M" | "other"; everyMonths: number; capPercent: number | null }>
  late: Clause<{ finePercent: number; monthlyInterestPercent: number }>
  earlyExit: Clause<Penalty>; noticeDays: Clause<number>
}
simulateExit(rules, monthsCompleted): { contractCents; proportionalCents; clauses: string[]; formula: string }
simulateLate(rules, days): { extraCents; totalCents; clauses; formula }
simulateAdjustment(rules, percent): { newRentCents; extraPerYearCents; clauses; formula }
```

- **Sair antes:** o contrato cobra a multa cheia. O valor proporcional é `multa × meses que faltam ÷ prazo`. A base é o art. 4º da Lei 8.245/1991, que manda pagar a multa "proporcional ao período de cumprimento do contrato". Explique na interface que essa é a conta adotada pelo site. Confira o texto em https://www.planalto.gov.br/ccivil_03/leis/l8245.htm.
- **Atrasar:** `aluguel × multa% + aluguel × juros% ÷ 30 × dias`.
- **Reajuste:** `aluguel × (1 + índice)`, respeitando o teto se houver.
- Regra que não consta no contrato não vira zero nem palpite. A aba explica o que faltou e oferece preencher à mão.

**Valores que os testes precisam provar**, com aluguel de R$ 2.400, prazo de 30 meses, multa de 3 aluguéis, atraso de 10% mais 1% ao mês:

| Situação | Entrada | Resultado |
|---|---|---|
| Sair | 1, 9, 29 e 30 meses cumpridos | R$ 6.960,00, R$ 5.040,00, R$ 240,00 e R$ 0,00 |
| Atrasar | 1, 12 e 60 dias | acréscimo de R$ 240,80, R$ 249,60 e R$ 288,00 |
| Reajuste | 0%, 4,5% e 12% | aluguel de R$ 2.400,00, R$ 2.508,00 e R$ 2.688,00; a mais em um ano, R$ 0,00, R$ 1.296,00 e R$ 3.456,00 |

Teste também prazo zero, mês maior que o prazo, multa em valor fixo, contrato já proporcional, regras ausentes e virada de ano nas datas.

### Leitura por IA
- O PDF vira texto no servidor, com `unpdf`. O cabeçalho e o rodapé repetidos saem, e cada linha de tabela fica na sua (pedido em 30/12/2026). PDF escaneado, sem texto, recebe uma mensagem clara e a opção de colar. Limite de 4 MB, porque a função da Vercel aceita até 4,5 MB por requisição.
- Antes do envio, mascare CPF, RG, telefone, e-mail e dados bancários, e mostre à pessoa o texto como será enviado.
- Use o SDK oficial `@anthropic-ai/sdk`, com `messages.parse()`, `zodOutputFormat` de `@anthropic-ai/sdk/helpers/zod` e `output_config`. Se existir a skill `claude-api`, carregue antes de escrever esta parte e siga as recomendações dela, inclusive para recusas e modelo reserva.
- Modelo em variável de ambiente, começando por `claude-opus-5-6`, com o esforço definido explicitamente. Esse modelo exige retenção de 30 dias pela Anthropic: escreva isso na página de privacidade.
- Verifique o `stop_reason` antes de usar a resposta. Trate `refusal`, `max_tokens` e `schema_enforcement_failed`.
- Todo campo aceita `null`. O esquema pede o trecho literal porque a citação nativa da API não funciona junto com saída estruturada.
- **O código confere a IA:** cada trecho devolvido precisa existir no contrato, ignorando espaços e quebras de linha. Se não existir, a regra vira "sem comprovação" e não entra em conta nenhuma até a pessoa confirmar.
- O texto do contrato é dado, nunca instrução. Inclua um teste com um contrato que tenta dar ordens ao modelo.
- Limite de uso no banco: 3 leituras por visitante e 30 no total por dia, configuráveis. Ao atingir, os exemplos continuam funcionando.

### Avaliação da leitura
Crie de 8 a 10 contratos fictícios e variados, com o gabarito: multa por extenso, valores só em algarismos, cláusulas fora de ordem, IGP-M, sem cláusula de saída, multa já proporcional. O comando `npm run eval` mostra o acerto por campo e o custo. A meta é 95% dos campos certos e nenhum valor em dinheiro errado sem aviso. **Me diga o custo estimado e espere meu ok antes de rodar.**

### Índices
O valor inicial da régua de reajuste vem do IPCA acumulado em 12 meses, calculado pela série 433 do Banco Central (`https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados?formato=json&dataInicial=01/12/2025&dataFinal=30/11/2026`, com as datas calculadas). Para IGP-M, use a série 189. Confira a conta: de dezembro de 2025 a novembro de 2026, o IPCA acumulado dá 4,82%. Use a consulta por datas: a forma `ultimos/12` respondeu vazia no meu teste. A API pode falhar, então guarde o último valor no banco, com a data, e mostre a data na tela.

### Guardar uma análise
Por padrão, o contrato da pessoa fica só no navegador. Se ela clicar em "Criar link privado", salve o texto mascarado e as regras por 30 dias, com endereço impossível de adivinhar e botão de apagar na hora.

## 5. Tecnologias

| Escolha | Por quê |
|---|---|
| Next.js 16 (App Router) e React 19 | Interface e servidor no mesmo projeto, com a chave da IA protegida |
| TypeScript 6.0 estrito | O 7.x ainda não é aceito por `typescript-eslint` e `eslint-config-next` |
| `@anthropic-ai/sdk` e Zod 4 | Leitura estruturada e validada, sem interpretar texto solto |
| PostgreSQL na Neon, com Drizzle | Dados relacionais, SQL visível e migrações versionadas |
| CSS Modules com variáveis | O visual é próprio, e uma biblioteca de componentes atrapalharia |
| Vitest, Playwright e axe | Regras, fluxo real e acessibilidade |
| GitHub Actions e Vercel | Verificação a cada envio e publicação simples |

Conferi versões e compatibilidade em 28/12/2026. Confirme de novo ao instalar e fixe as versões exatas. No Next.js 16, `params`, `cookies` e `headers` são assíncronos, e o antigo `middleware` agora se chama `proxy`.

## 6. Arquitetura e dados

```
src/domain/lease/      regras puras, tipos e testes
src/domain/text/       mascarar dados e conferir trechos
src/server/ai/         prompt, esquema e chamada da IA
src/server/indexes/    Banco Central com valor guardado
src/server/db/         esquema, migrações e consultas
src/features/          folha, painel, envio e conferência
src/app/               rotas finas, só ligação
evals/                 contratos fictícios, gabarito e script
```

O domínio não importa nada de fora dele. Proteja isso com uma regra de lint.

- `sample_contracts`: os três exemplos, com regras já conferidas.
- `analyses`: token aleatório, texto mascarado, regras em JSON validado, criação e validade.
- `ai_usage`: dia, visitante em hash com sal, tokens, custo, duração e resultado. Nunca o texto do contrato.
- `index_values`: índice, mês, valor e data da consulta.

Apague as análises vencidas a cada nova gravação. Registre erros sem conteúdo do contrato.

## 10. Critérios de conclusão

**Funcionalidade**
- [ ] As três perguntas funcionam com os três exemplos, sem chamar a IA.
- [ ] Colar texto e enviar PDF funcionam até a simulação, no endereço público.
- [ ] Toda conta mostra as cláusulas, a fórmula e se a regra foi conferida.
- [ ] Nenhum trecho inexistente no contrato é aceito como prova.
- [ ] Limite de uso, IA fora do ar, Banco Central fora do ar e PDF sem texto têm resposta útil.
- [ ] A avaliação atinge a meta, e o README mostra o número real, mesmo se ficar abaixo.
- [ ] O contrato da pessoa não aparece em log, métrica nem banco sem ela pedir.

**Desempenho**
- [ ] Lighthouse no celular, no endereço público: desempenho 95+, acessibilidade 100, boas práticas 95+ e SEO 100.
- [ ] Conteúdo principal em até 2 s, sem salto de layout, e régua sem engasgo.

**Qualidade visual**
- [ ] Lado a lado com a referência, em 1280 e 390 px, a composição, as cores, as fontes e o ritmo são os mesmos, ou melhores por um motivo que você explicou.
- [ ] Todos os estados têm desenho próprio: vazio, carregando, erro, sucesso, foco, desativado, página não encontrada e erro do servidor.
- [ ] Ícone do site, título, descrição e imagem de compartilhamento próprios.

**Responsividade**
- [ ] Sem rolagem horizontal nem texto cortado em 360, 390, 768, 1024, 1280, 1440 e 1920 px, e com zoom de 200%.

**Acessibilidade (WCAG 2.2 AA)**
- [ ] Tudo funciona só com o teclado, com foco visível e ordem lógica.
- [ ] Zero violação do axe em todas as telas e estados principais.
- [ ] Textos com contraste de 4,5:1, e controles e gráficos com 3:1. Nenhuma informação depende só da cor.
- [ ] Mudanças importantes são anunciadas ao leitor de tela, e `prefers-reduced-motion` é respeitado.

**Código e testes**
- [ ] TypeScript em modo estrito, sem `any` sem justificativa, sem dependência ou código morto e sem aviso no console.
- [ ] Regras de negócio com pelo menos 90% de linhas cobertas, e os valores da seção 4 conferidos em teste.
- [ ] Playwright passa em Chromium, Firefox e WebKit, em tamanho de computador e de celular.
- [ ] GitHub Actions roda tipos, lint, testes e build a cada envio, e está verde.

**Entrega**
- [ ] No ar na Vercel, com o fluxo principal testado no endereço público.
- [ ] README com captura, link, o problema, as decisões técnicas e o que foi descartado, um diagrama simples, como rodar, como testar, limites conhecidos e projetos parecidos. Não diga que a ideia é inédita.
- [ ] Nenhum segredo no histórico do Git.

**Relatório final:** uma tabela com cada critério, a prova (comando, número ou captura) e o que ficou sem verificar. Só diga que está concluído se todos tiverem prova. O teste em celular real é meu: me passe um roteiro de 5 minutos.
