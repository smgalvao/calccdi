import cdi from "../data/cdi.json";
import { acumulado12Meses, resumoPor, taxaAnual, type SerieCDI } from "./calculo";

export const serie = cdi.dados as unknown as SerieCDI;
export const fonte = cdi.fonte;
export const ultimoDia = serie[serie.length - 1][0];
export const taxaDiariaAtual = serie[serie.length - 1][1];
export const taxaAnualAtual = taxaAnual(taxaDiariaAtual);

export const anos = resumoPor(serie, 4);
export const meses = resumoPor(serie, 7);
export const doze = acumulado12Meses(serie);

export const NOMES_MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export const nomeMes = (chave: string) => NOMES_MESES[Number(chave.slice(5, 7)) - 1];

/** Primeiro ano com série diária completa (Plano Real). */
export const ANO_INICIAL_PAGINAS = 1995;
