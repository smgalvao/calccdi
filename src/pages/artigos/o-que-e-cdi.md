---
layout: ../../layouts/Artigo.astro
titulo: "O que é o CDI e como ele afeta seus investimentos"
descricao: "Entenda o que é o CDI, como a taxa é calculada, qual a relação com a Selic e por que quase toda a renda fixa no Brasil usa o CDI como referência."
publicado: "2026-11-29"
---

Se você já olhou um CDB, uma LCI ou um fundo de renda fixa, viu a sigla **CDI** em algum lugar: "rende 100% do CDI", "CDI + 2%", "superou o CDI no ano". Ele é a régua mais usada da renda fixa brasileira, e entender o que ele mede ajuda a comparar investimentos sem cair em pegadinhas.

## O que o CDI mede

CDI é a sigla de **Certificado de Depósito Interbancário**. É um título que os bancos usam para emprestar dinheiro uns aos outros por um dia. Todo dia útil os bancos fecham o caixa e, por regra do Banco Central, nenhum pode terminar o dia no negativo. Quem sobrou dinheiro empresta para quem faltou, e a taxa média dessas operações de um dia é a **taxa DI**, que todo mundo chama simplesmente de CDI.

Quem calcula e divulga a taxa é a B3. O Banco Central republica o número na série 12 do seu sistema de séries temporais (SGS), que é a fonte usada aqui no CalcCDI.

## A relação com a Selic

A Selic é a taxa básica de juros, definida pelo Copom a cada 45 dias. Como os bancos sempre podem emprestar ao Banco Central pela Selic, eles não aceitam emprestar uns aos outros por muito menos que isso. O resultado é que o **CDI anda colado na Selic**, normalmente uns 0,10 ponto percentual abaixo.

Quando o Copom sobe a Selic, o CDI sobe junto no dia seguinte, e seus investimentos atrelados ao CDI passam a render mais. Quando a Selic cai, acontece o contrário. Você pode acompanhar esse movimento ano a ano no [histórico do CDI](/historico/).

## Por que os investimentos usam o CDI

O CDI é uma taxa diária, pública e difícil de manipular, o que o torna uma boa referência para títulos **pós-fixados**, aqueles em que você só sabe quanto vai ganhar no final. Os formatos mais comuns são:

- **Percentual do CDI** (ex.: 100%, 110%): o título rende aquele percentual da taxa de cada dia. Um CDB de 110% do CDI rende 10% a mais que o próprio CDI.
- **CDI + taxa fixa** (ex.: CDI + 2% ao ano): rende o CDI inteiro mais um adicional fixo. É comum em debêntures e CDBs de bancos menores.

Fundos de renda fixa e multimercado também usam o CDI como *benchmark*: dizer que um fundo "rendeu 120% do CDI" significa que ele rendeu 20% a mais que o CDI no mesmo período.

## O CDI é ao ano, mas rende por dia útil

O CDI é divulgado como uma taxa anual, por exemplo 13,65% ao ano, mas é aplicado **dia a dia**, só nos dias úteis. O ano financeiro tem por convenção 252 dias úteis, e a taxa diária é obtida assim:

<pre class="formula">taxa diária = (1 + taxa anual)^(1/252) − 1</pre>

Cada dia útil, o saldo é multiplicado por (1 + taxa diária × percentual contratado). Fins de semana e feriados não rendem. Por isso, para saber quanto um investimento rendeu de verdade, é preciso juntar as taxas de todos os dias do período. É o que a [calculadora](/) faz, e o passo a passo está em [como calcular o rendimento do CDI](/artigos/como-calcular-rendimento-cdi/).

## Resumo

- O CDI é a taxa média dos empréstimos de um dia entre bancos.
- Ele acompanha a Selic de perto, um pouco abaixo dela.
- É a referência dos investimentos pós-fixados: "x% do CDI" ou "CDI + x%".
- Rende por dia útil, com base em 252 dias por ano.
