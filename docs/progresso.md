# Progresso do Entrelinhas

Marque um item só depois de rodar a prova. Os itens com nome de commit são o mínimo esperado em cada etapa.

## Etapas

### 0. Preparação

Branch: `chore/preparacao`

- [x] Pasta conferida: vazia
- [x] Protótipo gravado em `referencia/prototipo.html`, sem mudança
- [x] Interações usadas e capturas guardadas em 1280 × 900 e 390 × 800
- [x] `docs/especificacao.md`, `docs/progresso.md` e `CLAUDE.md` criados
- [x] Plano aprovado
- [x] `chore: adiciona protótipo de referência e especificação`

### 1. Base do projeto

Branch: `chore/base-do-projeto`

- [x] Página simples no ar localmente
- [x] `chore: cria projeto Next.js com TypeScript estrito`
- [x] `test: configura Vitest e Playwright`
- [x] `ci: verifica tipos, lint, testes e build`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 2. Motor de regras

Branch: `feat/motor-de-regras`

- [x] Teste escrito antes de cada regra
- [x] Tabela de valores da seção 4 provada em teste
- [x] Casos de borda: prazo zero, mês maior que o prazo, multa fixa, contrato já proporcional, regras ausentes e virada de ano
- [x] `feat: calcula saída antecipada proporcional`
- [x] `feat: calcula multa e juros por atraso`
- [x] `feat: calcula reajuste por índice`
- [x] `test: cobre regras ausentes e limites`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`: não se aplica, sem mudança na tela
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 3. Interface da simulação

Branch: `feat/interface-da-simulacao`

- [x] Portão extra: fidelidade à referência em 1280 e 390 px
- [x] Defeitos do protótipo corrigidos (seção 3), mais o singular em “1 mês que falta”
- [x] `feat: cria folha com cláusulas destacadas`
- [x] `feat: adiciona painel de simulação`
- [x] `feat: adapta simulação ao celular`
- [x] `fix(a11y): anuncia resultado da simulação`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 4. Banco e exemplos

Branch: `feat/banco-e-exemplos`

- [x] `feat: adiciona esquema e migrações do banco`
- [x] `feat: carrega contratos de exemplo`
- [x] `feat: consulta IPCA e IGP-M com valor guardado`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 5. Entrada do contrato

Branch: `feat/entrada-do-contrato`

- [x] `feat: extrai texto de PDF`
- [x] `feat: mascara dados pessoais`
- [x] `feat: valida contrato antes do envio`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 6. Leitura do contrato

Branch: `feat/leitura-por-ia`

- [x] Primeiro com respostas gravadas
- [x] ~~Depois com a API de verdade~~: retirado, porque o projeto não terá custo
- [x] `feat: lê cláusulas por padrões de texto`
- [x] `feat: lê cláusulas com saída estruturada`
- [x] `feat: confere trechos com o texto original`
- [x] `feat: limita leituras por visitante e por dia`
- [x] `test: cobre recusa, corte e contrato malicioso`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 7. Conferência das regras

Branch: `feat/conferencia-das-regras`

- [x] `feat: permite conferir e corrigir regras lidas`
- [x] `feat: bloqueia cálculo com regra sem comprovação`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 8. Avaliação

Branch: `test/avaliacao-da-leitura`

- [x] `test: adiciona avaliação da leitura de contratos`
- [x] `docs: registra resultado da avaliação`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 9. Link privado e privacidade

Branch: `feat/link-privado`

- [x] `feat: guarda análise com validade e exclusão`
- [x] `docs: explica privacidade e limites`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 10. Refinamento

Branch: `feat/refinamento`

- [x] Todos os estados desenhados, com antes e depois apresentados
- [x] `fix(a11y): ...`
- [x] `perf: ...`
- [x] `feat: adiciona imagem de compartilhamento`
- [x] Portão: tipos, lint, testes e build sem erro
- [x] Comparação visual com `referencia/`
- [x] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

### 11. Publicação

Branch: `docs/publicacao`

- [x] Fluxo principal testado no endereço público
- [ ] Relatório final com prova de cada critério
- [x] `docs: escreve README com decisões e limites`
- [ ] `chore: prepara versão 1.0.0`
- [ ] Marca `v1.0.0`
- [ ] Portão: tipos, lint, testes e build sem erro
- [ ] Comparação visual com `referencia/`
- [ ] `docs/progresso.md` atualizado e branch unida à `main` com `--no-ff`

## Depende da Dryelle

- [x] Repositório no GitHub: https://github.com/dryelleebelin/entrelinhas, público
- [x] Banco na Neon: projeto `entrelinhas`, plano gratuito, em São Paulo
- [x] Projeto na Vercel: https://entrelinhas-umber.vercel.app, plano gratuito
- [x] Chave da Claude API: não é mais necessária, porque a leitura é por código
- [x] Avaliação paga: cancelada, porque o projeto não tem custo
- [ ] Teste no celular

## Critérios de conclusão

### Funcionalidade
- [x] As três perguntas funcionam com os três exemplos, sem chamar a IA. _Prova: `simulation.spec.ts`, nos cinco perfis._
- [x] Colar texto e enviar PDF funcionam até a simulação, no endereço público. _Prova: `entry.spec.ts` e `reading.spec.ts` rodados contra o endereço público._
- [x] Toda conta mostra as cláusulas, a fórmula e se a regra foi conferida. _Prova: `simulation.spec.ts` e `review.spec.ts`._
- [x] Nenhum trecho inexistente no contrato é aceito como prova. _Prova: testes de `src/domain`._
- [x] Limite de uso, IA fora do ar, Banco Central fora do ar e PDF sem texto têm resposta útil. _Prova: testes de unidade e de navegador. A IA está desligada; o limite vale para o link privado, com 100 por dia._
- [ ] A avaliação atinge a meta, e o README mostra o número real, mesmo se ficar abaixo. **Meta não atingida: 88,8%.** O README mostra o número.
- [x] O contrato da pessoa não aparece em log, métrica nem banco sem ela pedir. _Prova: `private-link.spec.ts` confere que nada sai do navegador antes do pedido._

### Desempenho
- [x] Lighthouse no celular, no endereço público: desempenho 95+, acessibilidade 100, boas práticas 95+ e SEO 100. _Prova: PageSpeed Insights em 31/12/2026, página inicial, celular: 100 nas quatro._
- [x] Conteúdo principal em até 2 s, sem salto de layout, e régua sem engasgo. _Prova: no endereço público, LCP de 1,0 s e CLS 0. A régua foi medida só no computador local, com 10 ms por passo._

### Qualidade visual
- [x] Lado a lado com a referência, em 1280 e 390 px, a composição, as cores, as fontes e o ritmo são os mesmos, ou melhores por um motivo que você explicou. _Prova: capturas em `referencia/` comparadas em 1280 e 390 px na etapa 10._
- [x] Todos os estados têm desenho próprio: vazio, carregando, erro, sucesso, foco, desativado, página não encontrada e erro do servidor. _Prova: `site.spec.ts` e capturas da etapa 10._
- [x] Ícone do site, título, descrição e imagem de compartilhamento próprios. _Prova: `site.spec.ts`._

### Responsividade
- [x] Sem rolagem horizontal nem texto cortado em 360, 390, 768, 1024, 1280, 1440 e 1920 px, e com zoom de 200%. _Prova: `layout.spec.ts`; 640 px equivale a 1280 px com zoom de 200%._

### Acessibilidade (WCAG 2.2 AA)
- [x] Tudo funciona só com o teclado, com foco visível e ordem lógica. _Prova: `site.spec.ts` percorre a simulação. No Safari, links só recebem Tab com a opção do sistema ligada._
- [x] Zero violação do axe em todas as telas e estados principais. _Prova: axe nos testes de navegador, nos cinco perfis._
- [x] Textos com contraste de 4,5:1, e controles e gráficos com 3:1. Nenhuma informação depende só da cor. _Prova: axe para textos; bordas dos controles com 3,6:1, calculado._
- [x] Mudanças importantes são anunciadas ao leitor de tela, e `prefers-reduced-motion` é respeitado. _Prova: regiões `status` e `prefers-reduced-motion` no código. Sem teste com leitor de tela real._

### Código e testes
- [x] TypeScript em modo estrito, sem `any` sem justificativa, sem dependência ou código morto e sem aviso no console. _Prova: `npm run typecheck`, `npm run lint` e busca de código morto com o knip. O código da IA foi mantido de propósito, desligado._
- [x] Regras de negócio com pelo menos 90% de linhas cobertas, e os valores da seção 4 conferidos em teste. _Prova: `npm run test:coverage`._
- [x] Playwright passa em Chromium, Firefox e WebKit, em tamanho de computador e de celular. _Prova: `npm run test:e2e`, 268 testes._
- [x] GitHub Actions roda tipos, lint, testes e build a cada envio, e está verde. _Prova: rodada do commit bdf106a._

### Entrega
- [x] No ar na Vercel, com o fluxo principal testado no endereço público.
- [x] README com captura, link, o problema, as decisões técnicas e o que foi descartado, um diagrama simples, como rodar, como testar, limites conhecidos e projetos parecidos. Não diga que a ideia é inédita.
- [x] Nenhum segredo no histórico do Git. _Prova: busca em todo o histórico em 30/12/2026._

## Registro

- 30/12/2026: preparação feita. O protótipo dá os mesmos valores da tabela da seção 4 nos dois tamanhos. O IPCA de 12/2025 a 11/2026, pela série 433, dá 4,8164%.
- 30/12/2026: etapa 1 pronta. O ESLint fica na 9.39.5 porque três plugins do Next ainda não aceitam a 10. A versão 9 já aparece como sem suporte: rever quando os plugins atualizarem.
- 30/12/2026: etapa 2 pronta, com 69 testes. A multa em aluguéis também depende da cláusula do aluguel, então a conta de saída cita as cláusulas 1, 2 e 5 (o protótipo citava só 1 e 5).
- 30/12/2026: etapa 3 pronta: 48 testes de navegador nos cinco perfis. Os testes de navegador das etapas 1 e 2 não valiam: a porta 3100 já era de outro projeto local, e o Playwright aproveitou aquele servidor. A porta agora é 3417 e o reaproveitamento foi desligado.
- 30/12/2026: etapa 4 pronta. O banco na Neon ainda não existe: tudo foi testado no PGlite, e a migração e a carga rodaram contra um servidor Postgres local. Consulta real em 30/12/2026: IPCA de 4,82% até novembro e IGP-M de 6,73% até dezembro.
- 30/12/2026: etapa 5 pronta, com 94 testes de navegador. A página /contrato funciona até a revisão e ainda não tem link na página inicial, porque a leitura entra na etapa 6. Sobre a etapa 4: a união à main aconteceu antes de a suíte passar. Naquela rodada, 5 dos 58 testes falharam por tempo esgotado, em uma execução que levou 2 horas. A repetição no mesmo código passou inteira, em 1,3 minuto.
- 30/12/2026: etapa 6 em andamento. A leitura, os limites e a tela estão prontos e testados com respostas montadas no formato da API: 224 testes de unidade e 134 de navegador. Nenhuma chamada real foi feita: falta a chave da Claude API. A branch só se une à `main` depois desse teste.
- 30/12/2026: a Dryelle decidiu que o projeto não terá nenhum custo. Não haverá chamada real à Claude API nem avaliação paga, então a etapa 6 não será testada com a API e a etapa 8 não roda como foi escrita.
- 30/12/2026: com a aprovação da Dryelle, a leitura por IA foi trocada por um leitor em código. A mudança está descrita no começo de `docs/especificacao.md`.
- 30/12/2026: leitor por padrões de texto no lugar da IA. Portão sem erro e 109 testes de navegador nos cinco perfis. O total caiu de 134 porque saíram as telas de envio à IA. O leitor ainda não foi medido com contratos que ele não conhece: isso é a etapa 8.
- 30/12/2026: conferência das regras pronta, com 144 testes de navegador nos cinco perfis. Os testes acharam um defeito real: o texto colado antes de a página carregar se perdia. Corrigido, com teste.
- 30/12/2026: avaliação pronta e gratuita. Na medição final, em 10 contratos nunca vistos, o leitor acertou 71 de 80 campos (88,8%), com 3 erros sem aviso, 2 em dinheiro: a meta de 95% não foi atingida. Os erros foram corrigidos com teste, mas a versão corrigida não tem medida em contratos inéditos. As cinco rodadas estão em `evals/README.md`.
- 30/12/2026: link privado e página de privacidade prontos, com 184 testes de navegador nos cinco perfis, agora com um Postgres em memória. O link guarda só o texto mascarado e o hash do endereço. O endereço aparece no registro de acesso da hospedagem, e a página de privacidade diz isso. Vercel (Hobby) e Neon (Free) conferidas: gratuitas, e pausam no limite em vez de cobrar. A Neon não pede cartão; a página da Vercel não informa.
- 30/12/2026: refinamento pronto, com 215 testes de navegador nos cinco perfis. Lighthouse de celular no computador local: 100 nas quatro categorias em /, /contrato e /privacidade, com LCP de 0,9 s e CLS 0. Falta repetir no endereço público. Com processador 6x mais lento e um contrato de 58 mil caracteres, a régua caiu de 20 para 10 ms por passo (p95). No alto contraste do Windows, a trilha da régua, a aba escolhida e as caixas sumiam: corrigido, com imagem em docs/antes-e-depois-alto-contraste.png. Uma falha intermitente dos testes vinha do banco de teste, que misturava consultas de conexões diferentes: foi trocado por um servidor próprio, que o db:local também usa.
- 30/12/2026: etapa 11 em andamento. README, preparo do banco na publicação e roteiro do celular prontos; a publicação foi ensaiada neste computador com um banco vazio, e uma cópia limpa do repositório instala e passa em tipos, lint e formato. 215 testes de navegador sem falha. Faltam o GitHub, a Vercel, a Neon, os testes no endereço público e a versão 1.0.0.
- 30/12/2026: primeiro teste da Dryelle, com um contrato em PDF. A pergunta sobre sair não dava valor, porque a multa de 3 aluguéis acaba depois de 12 meses, com aviso, e o site não calculava isenção: o leitor deixava a multa sem valor de propósito. Agora ele lê e calcula, e os sete valores que ela mandou conferem. O teste que exigia deixar esse caso sem valor deu lugar aos da isenção. O teste também mostrou um erro sem aviso: a isenção escrita em anos, como "após um ano", era ignorada. Corrigido. Portão sem erro e 243 testes de navegador nos cinco perfis. Os 2 a menos são de um teste só de computador, pulado nos dois perfis de celular. Os testes acharam uma parada extra do Tab no Firefox, corrigida. A versão nova do leitor continua sem medida em contratos inéditos.
- 30/12/2026: a pedido da Dryelle, o texto do PDF perde o cabeçalho e o rodapé repetidos, e cada linha de tabela fica na sua. A conta usa a posição de cada trecho na página. Separar a tabela mostrou um erro de dinheiro no leitor: o total do mês, R$ 3.000,00, passava na frente do aluguel, R$ 2.400,00. Corrigido, com teste. Conferido também em PDFs gerados pelo Chromium com os 48 contratos da avaliação: o texto, com cabeçalho nas páginas, sai igual ao que saía sem cabeçalho. Portão sem erro e 248 testes de navegador nos cinco perfis.
- 30/12/2026: a pedido da Dryelle, a tela de envio diz quais contratos servem, quais não servem e quais arquivos aceita. Um contrato que não fala em aluguel e em locador ou locatário já era recusado. O aluguel comercial e o por temporada, que passavam sem aviso, agora recebem um na conferência e na simulação, sem impedir de seguir. O tipo é reconhecido por frases comuns; nenhum dos 48 contratos de avaliação deu alarme falso. Portão sem erro e 268 testes de navegador nos cinco perfis. A primeira rodada falhou por falta de memória na máquina e foi repetida com menos janelas.
- 30/12/2026: projeto enviado ao GitHub com o ok da Dryelle. A primeira rodada do GitHub Actions falhou em um teste de teclado do WebKit, que supunha no Linux o comportamento do Windows; o teste passou a exigir também o link. O Actions só verifica cada envio, e a hospedagem será na Vercel.
- 31/12/2026: site no ar em https://entrelinhas-umber.vercel.app, com o banco na Neon. Contra o endereço público passaram 55 de 56 testes em Chromium e WebKit; o que falhou solta o PDF antes de o JavaScript carregar, e com a página carregada funcionou 6 de 6. O link privado foi criado, aberto e apagado. O Lighthouse neste computador variou de 65 a 100 conforme a carga da máquina, por isso a prova é a do PageSpeed Insights. Faltam o teste no celular, o relatório final e a versão 1.0.0.
