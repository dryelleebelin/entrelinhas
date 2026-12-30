# Avaliação da leitura

`npm run eval` mede o leitor em contratos fictícios com gabarito. É gratuito e roda em segundos. `npm run eval principal -- --detalhes` mostra cada diferença.

- **`principal`** (10 contratos): serve para melhorar o leitor. As frases que ele perde aqui viram teste.
- **`reserva`** (8 contratos): só para medir. Ninguém ajusta o leitor olhando para ele, então o número mostra como o leitor vai em um contrato que nunca viu.

Os contratos foram escritos por um agente de IA que não viu o código do leitor. O gabarito traz o valor, a cláusula e, quando a regra existe mas não cabe no formato, o motivo em `why`.

Um campo conta como certo quando o valor é igual ao do gabarito. Sem valor dos dois lados, também precisa concordar se a cláusula existe. "Deixado para a pessoa" quer dizer que o leitor não deu valor. "Errado sem aviso" é o pior caso: ele deu um valor diferente.
