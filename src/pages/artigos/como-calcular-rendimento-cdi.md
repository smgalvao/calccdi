---
layout: ../../layouts/Artigo.astro
titulo: "Como calcular o rendimento do CDI (com fórmula e exemplo)"
descricao: "Passo a passo para calcular quanto rende um investimento atrelado ao CDI: taxa diária, fator acumulado, percentual do CDI, CDI + spread, IR e IOF, com exemplo real."
publicado: "2026-11-29"
---

Saber que um CDB "rende 100% do CDI" não diz quanto dinheiro você vai ter no resgate. O CDI muda quase todo mês, e o rendimento é calculado dia a dia. Este artigo mostra a conta completa, a mesma que a [calculadora do CalcCDI](/) faz.

## 1. Transformar a taxa anual em diária

O CDI é divulgado ao ano, na base de 252 dias úteis. Para cada dia útil, a taxa diária é:

<pre class="formula">taxa diária = (1 + CDI anual)^(1/252) − 1</pre>

Com o CDI a 14,65% ao ano, por exemplo: (1,1465)^(1/252) − 1 = 0,054266% ao dia. O Banco Central já publica a taxa diária pronta, com seis casas decimais, e é esse número que usamos.

## 2. Aplicar o percentual contratado

Se o título rende um percentual do CDI, cada dia útil é multiplicado por:

<pre class="formula">fator do dia = 1 + taxa diária × (percentual / 100)</pre>

A 110% do CDI e com a taxa acima: 1 + 0,00054266 × 1,10 = 1,000596926.

Repare que o percentual multiplica a **taxa diária**, não a anual. Por isso 110% do CDI não é exatamente "CDI anual × 1,1": o efeito dos juros compostos faz a taxa anual equivalente ficar um pouco acima disso.

## 3. Multiplicar todos os dias do período

O fator acumulado é o produto dos fatores de cada dia útil entre a aplicação e o resgate:

<pre class="formula">fator acumulado = fator(dia 1) × fator(dia 2) × … × fator(último dia)</pre>

O dia da aplicação conta e o dia do resgate não, porque o dinheiro rende "de um dia para o outro". O valor bruto no resgate é:

<pre class="formula">valor bruto = valor aplicado × fator acumulado (truncado nos centavos)</pre>

## 4. Títulos "CDI + x%"

Quando o título paga o CDI mais uma taxa fixa, o adicional é capitalizado pelos mesmos dias úteis:

<pre class="formula">fator total = fator do CDI × (1 + x)^(dias úteis / 252)</pre>

## 5. Descontar os impostos

Em CDB, RDB e LC, o rendimento paga Imposto de Renda no resgate, com alíquota que cai conforme o prazo (em dias corridos):

| Prazo da aplicação | Alíquota de IR |
|---|---|
| Até 180 dias | 22,5% |
| De 181 a 360 dias | 20% |
| De 361 a 720 dias | 17,5% |
| Acima de 720 dias | 15% |

Se o resgate acontecer antes de 30 dias, há também **IOF**, que começa em 96% do rendimento no primeiro dia e cai até zero no 30º. O IOF é descontado antes, e o IR incide sobre o que sobra. Os detalhes estão no artigo sobre [IR e IOF na renda fixa](/artigos/imposto-de-renda-renda-fixa/).

LCI, LCA, CRI e CRA são isentos de IR para pessoa física: para eles, o valor bruto já é o líquido.

## Exemplo com números reais

R$ 1.000 aplicados a 100% do CDI de 2 de janeiro de 2024 a 2 de janeiro de 2025:

- Foram **253 dias úteis** com CDI no período.
- O fator acumulado foi **1,10875983**, ou seja, 10,88% de rendimento bruto.
- Valor bruto: R$ 1.000 × 1,10875983 = R$ 1.108,75983, que fica **R$ 1.108,75** (como na calculadora da B3, o valor é truncado nos centavos, sem arredondar).
- Prazo de 366 dias corridos: IR de 17,5% sobre R$ 108,75 = R$ 19,03.
- Valor líquido: **R$ 1.089,72**.

Você pode conferir esse resultado na [calculadora](/?valor=1.000,00&inicio=2024-01-02&fim=2025-01-02&cdi=100&spread=0).

## Por que fazer a conta com as taxas diárias

Usar só a taxa "de hoje" para projetar o passado dá resultado errado sempre que a Selic mudou no período, e em quase todo ano ela muda. Em 2024, por exemplo, o CDI começou o ano perto de 11,65% e terminou acima de 12%. A conta dia a dia é a única que reproduz o que o banco credita na sua conta.
