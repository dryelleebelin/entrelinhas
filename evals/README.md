# Avaliação da leitura

`npm run eval` mede o leitor em contratos fictícios com gabarito. É gratuito e roda em segundos. `npm run eval principal -- --detalhes` mostra cada diferença.

## Resultado

**Em 10 contratos que o leitor nunca tinha visto, ele acertou 71 de 80 campos (88,8%).** A meta era 95%, com nenhum valor em dinheiro errado sem aviso, e **não foi atingida**: houve 3 erros sem aviso, 2 deles em dinheiro. O site conta com isso: toda regra lida aparece ao lado do trecho para a pessoa confirmar, corrigir ou marcar "não consta".

Cada rodada mediu contratos inéditos. Depois da medida, eles foram abertos, as causas dos erros viraram teste e a rodada seguinte usou contratos novos.

| Rodada | Contratos inéditos | Campos certos | Deixados para a pessoa | Errados sem aviso | Em dinheiro |
| --- | --- | --- | --- | --- | --- |
| 1ª, leitor inicial | 10 | 65 de 80 (81,3%) | 14 | 1 | 0 |
| 2ª, depois dos primeiros ajustes | 8 | 37 de 64 (57,8%) | 23 | 4 | 1 |
| 3ª | 10 | 73 de 80 (91,3%) | 5 | 2 | 0 |
| 4ª | 10 | 75 de 80 (93,8%) | 4 | 1 | 0 |
| **5ª, final** | 10 | **71 de 80 (88,8%)** | 6 | 3 | 2 |

- Antes de medir a 5ª rodada, ficou decidido que ela seria a última, qualquer que fosse o número. Repetir até passar não seria medir.
- Os erros da 5ª rodada também foram corrigidos. Hoje o leitor acerta os 48 contratos, mas isso não mede nada: ele foi ajustado com eles. **A versão atual não foi medida em contratos inéditos.**
- Em 30/12/2026 o site passou a calcular a multa que acaba depois de certo tempo. O gabarito de um contrato do conjunto `principal`, `cobertura-regras-nao-calculaveis`, pedia para deixar essa multa sem valor e agora traz o valor. Os números da tabela são de antes disso e não mudaram.
- A 3ª rodada apareceu primeiro como 86,3%. O comparador contava como erro a regra ausente que o leitor, com razão, não achou. A nota da tabela já é a corrigida.
- São poucos contratos por rodada, então alguns pontos de diferença entre elas podem ser acaso.

## Conjuntos

- **`principal`** (38 contratos): os das rodadas 1 a 4.
- **`reserva`** (10 contratos): os da rodada final.

Os contratos foram escritos por agentes de IA que não viram o código do leitor nem os outros contratos. Contratos reais podem ser mais difíceis.

## Como a nota é dada

O gabarito traz o valor, a cláusula e, quando não há valor, o motivo em `why`: `absent` se a regra não existe, ou por que ela não cabe na conta.

- **Certo:** o valor é igual ao do gabarito. Sem valor dos dois lados, também precisa concordar se a cláusula existe.
- **Deixado para a pessoa:** o leitor não deu valor, e o site pede para preencher.
- **Errado sem aviso:** o pior caso, em que ele deu um valor diferente.
