// Motor de cálculo do CalcCDI.
//
// O fator do CDI segue a mesma fórmula do backend original (backend-cdi/main.py):
//   fator = round8( Π (1 + taxaDiária × %CDI) ) × (1 + spread)^(dias úteis / 252)
// considerando os dias úteis com taxa publicada em [início, fim): o dia da
// aplicação rende, o dia do resgate não.

export type SerieCDI = readonly (readonly [string, number])[];

export interface Entrada {
  inicio: string; // AAAA-MM-DD (data da aplicação)
  fim: string; // AAAA-MM-DD (data do resgate)
  percentualCDI: number; // ex.: 110 para 110% do CDI
  spread: number; // % ao ano somado ao CDI (CDI + x%), 0 se não houver
  valor: number; // valor aplicado, em R$
}

export interface Resultado {
  diasUteis: number;
  diasCorridos: number;
  fator: number;
  valorBruto: number;
  rendimentoBruto: number;
  aliquotaIOF: number; // fração, ex.: 0.96
  iof: number;
  aliquotaIR: number; // fração, ex.: 0.15
  ir: number;
  valorLiquido: number;
  rendimentoLiquido: number;
  rentabilidadeBruta: number; // fração do período
  rentabilidadeLiquida: number;
  taxaAnualEquivalente: number; // rentabilidade bruta anualizada (base 252)
  cdiPeriodo: number; // 100% do CDI no período (fração)
  cdiAnualEquivalente: number; // 100% do CDI anualizado (base 252)
  percentualCDIEquivalente: number; // ex.: 105 para 105% do CDI
  spreadEquivalente: number; // % ao ano sobre 100% do CDI (CDI + x%)
  primeiroDia: string;
  ultimoDia: string;
}

export const arred = (x: number, casas: number) => {
  const f = 10 ** casas;
  return Math.round((x + Number.EPSILON * Math.sign(x)) * f) / f;
};

/** Trunca em `casas` decimais (convenção da B3 para o valor corrigido). */
export const truncar = (x: number, casas: number) => {
  const f = 10 ** casas;
  return Math.trunc(x * f + 1e-7 * Math.sign(x)) / f;
};

const DIA_MS = 86_400_000;
export const diasEntre = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DIA_MS);

// IOF regressivo sobre o rendimento (Decreto 6.306/2007, anexo): resgates com
// 1 a 29 dias corridos. A partir do 30º dia a alíquota é zero.
const TABELA_IOF = [
  96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16,
  13, 10, 6, 3,
];

export function aliquotaIOF(diasCorridos: number): number {
  if (diasCorridos <= 0) return 0;
  if (diasCorridos >= 30) return 0;
  return TABELA_IOF[diasCorridos - 1] / 100;
}

// IR regressivo para renda fixa (Lei 11.033/2004).
export function aliquotaIR(diasCorridos: number): number {
  if (diasCorridos <= 180) return 0.225;
  if (diasCorridos <= 360) return 0.2;
  if (diasCorridos <= 720) return 0.175;
  return 0.15;
}

/** Índice do primeiro elemento com data >= alvo (busca binária). */
export function indiceData(serie: SerieCDI, alvo: string): number {
  let lo = 0;
  let hi = serie.length;
  while (lo < hi) {
    const meio = (lo + hi) >> 1;
    if (serie[meio][0] < alvo) lo = meio + 1;
    else hi = meio;
  }
  return lo;
}

export function fatorCDI(serie: SerieCDI, inicio: string, fim: string, percentualCDI = 100, spread = 0) {
  const de = indiceData(serie, inicio);
  const ate = indiceData(serie, fim);
  const p = percentualCDI / 100;
  let produto = 1;
  for (let i = de; i < ate; i++) produto *= 1 + serie[i][1] * p;
  const diasUteis = Math.max(0, ate - de);
  const fator = arred(produto, 8) * (1 + spread / 100) ** (diasUteis / 252);
  return {
    fator,
    diasUteis,
    primeiroDia: diasUteis ? serie[de][0] : "",
    ultimoDia: diasUteis ? serie[ate - 1][0] : "",
  };
}

/**
 * Percentual do CDI que reproduz o fator informado no mesmo intervalo:
 * resolve Π (1 + taxa_i × p) = fator por bisseção (a função é crescente em p).
 */
export function percentualEquivalente(serie: SerieCDI, inicio: string, fim: string, fator: number): number {
  const de = indiceData(serie, inicio);
  const ate = indiceData(serie, fim);
  const alvo = Math.log(fator);
  const f = (p: number) => {
    let soma = 0;
    for (let i = de; i < ate; i++) soma += Math.log(1 + serie[i][1] * p);
    return soma - alvo;
  };
  let lo = 0;
  let hi = 1;
  while (f(hi) < 0 && hi < 1e4) hi *= 2;
  for (let k = 0; k < 200 && hi - lo > 1e-12; k++) {
    const meio = (lo + hi) / 2;
    if (f(meio) < 0) lo = meio;
    else hi = meio;
  }
  return ((lo + hi) / 2) * 100;
}

/** Spread anual sobre 100% do CDI que reproduz o fator: CDI × (1 + s)^(du/252) = fator. */
export const spreadEquivalente = (fatorCDI100: number, fator: number, diasUteis: number) =>
  ((fator / fatorCDI100) ** (252 / diasUteis) - 1) * 100;

export class ErroCalculo extends Error {}

export function calcular(serie: SerieCDI, e: Entrada): Resultado {
  if (!e.inicio || !e.fim) throw new ErroCalculo("Informe as datas de aplicação e de resgate.");
  if (e.fim <= e.inicio) throw new ErroCalculo("A data de resgate precisa ser depois da data de aplicação.");
  if (!(e.valor > 0)) throw new ErroCalculo("Informe um valor maior que zero.");
  if (!(e.percentualCDI >= 0)) throw new ErroCalculo("Informe um percentual do CDI válido.");
  if (e.inicio < serie[0][0]) throw new ErroCalculo(`O histórico do CDI começa em ${formatarData(serie[0][0])}.`);

  const ultimaTaxa = serie[serie.length - 1][0];
  if (e.inicio > ultimaTaxa) {
    throw new ErroCalculo(`Ainda não há CDI publicado depois de ${formatarData(ultimaTaxa)}.`);
  }

  const { fator, diasUteis, primeiroDia, ultimoDia } = fatorCDI(serie, e.inicio, e.fim, e.percentualCDI, e.spread);
  if (diasUteis === 0) throw new ErroCalculo("Não há dias úteis com CDI publicado nesse período.");

  const diasCorridos = diasEntre(e.inicio, e.fim);
  const cdi100 = fatorCDI(serie, e.inicio, e.fim).fator;
  // A B3 trunca o valor corrigido em centavos (ex.: 1.150,45507 -> 1.150,45).
  const valorBruto = truncar(e.valor * arred(fator, 8), 2);
  const rendimentoBruto = arred(valorBruto - e.valor, 2);
  const aIOF = aliquotaIOF(diasCorridos);
  const iof = arred(Math.max(0, rendimentoBruto) * aIOF, 2);
  const aIR = aliquotaIR(diasCorridos);
  const ir = arred(Math.max(0, rendimentoBruto - iof) * aIR, 2);
  const valorLiquido = arred(valorBruto - iof - ir, 2);

  return {
    diasUteis,
    diasCorridos,
    fator: arred(fator, 8),
    valorBruto,
    rendimentoBruto,
    aliquotaIOF: aIOF,
    iof,
    aliquotaIR: aIR,
    ir,
    valorLiquido,
    rendimentoLiquido: arred(valorLiquido - e.valor, 2),
    rentabilidadeBruta: fator - 1,
    rentabilidadeLiquida: (valorLiquido - e.valor) / e.valor,
    taxaAnualEquivalente: fator ** (252 / diasUteis) - 1,
    cdiPeriodo: cdi100 - 1,
    cdiAnualEquivalente: cdi100 ** (252 / diasUteis) - 1,
    percentualCDIEquivalente:
      e.spread === 0 ? e.percentualCDI : percentualEquivalente(serie, e.inicio, e.fim, fator),
    spreadEquivalente: spreadEquivalente(cdi100, fator, diasUteis),
    primeiroDia,
    ultimoDia,
  };
}

/** Taxa anual equivalente (base 252) a partir da taxa diária. */
export const taxaAnual = (taxaDiaria: number) => (1 + taxaDiaria) ** 252 - 1;

export interface ResumoPeriodo {
  chave: string; // "2024" ou "2024-03"
  inicio: string;
  fim: string;
  diasUteis: number;
  acumulado: number; // fração
  taxaAnualMedia: number; // anualizada base 252
  ultimaTaxaAnual: number;
}

function resumir(serie: SerieCDI, chave: string, de: number, ate: number): ResumoPeriodo {
  let produto = 1;
  for (let i = de; i < ate; i++) produto *= 1 + serie[i][1];
  const n = ate - de;
  return {
    chave,
    inicio: serie[de][0],
    fim: serie[ate - 1][0],
    diasUteis: n,
    acumulado: produto - 1,
    taxaAnualMedia: produto ** (252 / n) - 1,
    ultimaTaxaAnual: taxaAnual(serie[ate - 1][1]),
  };
}

/** Agrupa a série por prefixo de data: 4 = ano, 7 = mês. */
export function resumoPor(serie: SerieCDI, tamanhoPrefixo: 4 | 7): ResumoPeriodo[] {
  const saida: ResumoPeriodo[] = [];
  let de = 0;
  for (let i = 1; i <= serie.length; i++) {
    const chave = serie[de][0].slice(0, tamanhoPrefixo);
    if (i === serie.length || serie[i][0].slice(0, tamanhoPrefixo) !== chave) {
      saida.push(resumir(serie, chave, de, i));
      de = i;
    }
  }
  return saida;
}

/** Acumulado dos últimos 12 meses até o último dia publicado. */
export function acumulado12Meses(serie: SerieCDI) {
  const ultimo = serie[serie.length - 1][0];
  const [a, m, d] = ultimo.split("-");
  const inicio = `${Number(a) - 1}-${m}-${d}`;
  const de = indiceData(serie, inicio) + (serie[indiceData(serie, inicio)]?.[0] === inicio ? 1 : 0);
  return resumir(serie, "12m", de, serie.length);
}

export const formatarData = (iso: string) => iso.split("-").reverse().join("/");

const fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = (x: number) => fmtBRL.format(x);
export const pct = (fracao: number, casas = 2) =>
  `${(fracao * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`;
