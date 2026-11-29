import { describe, expect, it } from "vitest";
import cdi from "../data/cdi.json";
import referencia from "./referencia-backend.json";
import {
  aliquotaIOF,
  aliquotaIR,
  calcular,
  ErroCalculo,
  fatorCDI,
  resumoPor,
  type SerieCDI,
} from "./calculo";

const serie = cdi.dados as unknown as SerieCDI;

describe("série do CDI", () => {
  it("está ordenada, sem datas repetidas e sem taxas inválidas", () => {
    for (let i = 1; i < serie.length; i++) expect(serie[i][0] > serie[i - 1][0]).toBe(true);
    for (const [, t] of serie) expect(Number.isFinite(t) && t > 0 && t < 0.05).toBe(true);
  });

  it("não tem buracos em dias úteis desde o Plano Real", () => {
    // Nenhum intervalo maior que 5 dias corridos entre duas taxas (feriados prolongados no máximo).
    const de = serie.findIndex(([d]) => d >= "1994-07-01");
    for (let i = de + 1; i < serie.length; i++) {
      const gap = (Date.parse(serie[i][0]) - Date.parse(serie[i - 1][0])) / 86_400_000;
      expect(gap, `buraco entre ${serie[i - 1][0]} e ${serie[i][0]}`).toBeLessThanOrEqual(5);
    }
  });
});

describe("compatibilidade com o backend original (Python)", () => {
  for (const r of referencia) {
    it(`${r.inicio} → ${r.fim}, ${r.percentual}% + ${r.spread}%`, () => {
      const res = calcular(serie, {
        inicio: r.inicio,
        fim: r.fim,
        percentualCDI: r.percentual,
        spread: r.spread,
        valor: r.valor,
      });
      expect(res.diasUteis).toBe(r.dias_uteis);
      expect(res.fator).toBeCloseTo(r.fator_correcao, 8);
      // O backend Python arredondava o valor; o site trunca como a B3 (diferença máxima de 1 centavo).
      expect(Math.abs(res.valorBruto - r.valor_corrigido)).toBeLessThanOrEqual(0.0100001);
      expect(res.valorBruto).toBe(Math.trunc(r.valor * r.fator_correcao * 100 + 1e-7) / 100);
    });
  }
});

describe("valores oficiais conhecidos", () => {
  it("CDI acumulado de 2024 ≈ 10,88%", () => {
    const ano = resumoPor(serie, 4).find((a) => a.chave === "2024")!;
    expect(ano.acumulado).toBeCloseTo(0.1088, 4);
    expect(ano.diasUteis).toBe(253);
  });

  it("CDI acumulado de 2022 e 2023 ≈ 12,39% e 13,04%", () => {
    expect(resumoPor(serie, 4).find((a) => a.chave === "2022")!.acumulado).toBeCloseTo(0.1239, 4);
    expect(resumoPor(serie, 4).find((a) => a.chave === "2023")!.acumulado).toBeCloseTo(0.1304, 4);
  });

  it("fator anual de 2024 bate com o produto das taxas", () => {
    const { fator, diasUteis } = fatorCDI(serie, "2024-01-01", "2025-01-01");
    expect(diasUteis).toBe(253);
    expect(fator).toBeCloseTo(1.10875983, 6);
  });
});

describe("impostos", () => {
  it("IR regressivo por faixa de dias corridos", () => {
    expect(aliquotaIR(1)).toBe(0.225);
    expect(aliquotaIR(180)).toBe(0.225);
    expect(aliquotaIR(181)).toBe(0.2);
    expect(aliquotaIR(360)).toBe(0.2);
    expect(aliquotaIR(361)).toBe(0.175);
    expect(aliquotaIR(720)).toBe(0.175);
    expect(aliquotaIR(721)).toBe(0.15);
  });

  it("IOF regressivo até o 29º dia", () => {
    expect(aliquotaIOF(1)).toBe(0.96);
    expect(aliquotaIOF(10)).toBe(0.66);
    expect(aliquotaIOF(29)).toBe(0.03);
    expect(aliquotaIOF(30)).toBe(0);
    expect(aliquotaIOF(400)).toBe(0);
  });

  it("aplica IOF antes do IR e calcula o líquido", () => {
    const r = calcular(serie, { inicio: "2025-06-10", fim: "2025-06-20", percentualCDI: 100, spread: 0, valor: 1000 });
    expect(r.diasCorridos).toBe(10);
    expect(r.aliquotaIOF).toBe(0.66);
    expect(r.iof).toBeCloseTo(r.rendimentoBruto * 0.66, 2);
    expect(r.ir).toBeCloseTo((r.rendimentoBruto - r.iof) * 0.225, 2);
    expect(r.valorLiquido).toBeCloseTo(r.valorBruto - r.iof - r.ir, 2);
  });

  it("aplicação de 1 ano: sem IOF, IR de 17,5%", () => {
    const r = calcular(serie, { inicio: "2024-01-02", fim: "2025-01-02", percentualCDI: 100, spread: 0, valor: 1000 });
    expect(r.iof).toBe(0);
    expect(r.aliquotaIR).toBe(0.175);
    expect(r.ir).toBeCloseTo(108.76 * 0.175, 2);
  });
});

describe("validação de entrada", () => {
  const base = { inicio: "2024-01-02", fim: "2025-01-02", percentualCDI: 100, spread: 0, valor: 1000 };
  it("rejeita resgate antes da aplicação", () => {
    expect(() => calcular(serie, { ...base, fim: "2023-01-01" })).toThrow(ErroCalculo);
  });
  it("rejeita valor zero", () => {
    expect(() => calcular(serie, { ...base, valor: 0 })).toThrow(ErroCalculo);
  });
  it("rejeita início antes da série", () => {
    expect(() => calcular(serie, { ...base, inicio: "1980-01-01" })).toThrow(ErroCalculo);
  });
  it("aceita resgate no futuro e usa só os dias publicados", () => {
    const r = calcular(serie, { ...base, inicio: "2026-01-02", fim: "2030-01-01" });
    expect(r.ultimoDia).toBe(serie[serie.length - 1][0]);
  });
});

describe("taxas equivalentes", () => {
  const base = { inicio: "2024-01-02", fim: "2025-01-02", spread: 0, valor: 1000 };

  it("100% do CDI: equivale a CDI + 0%", () => {
    const r = calcular(serie, { ...base, percentualCDI: 100 });
    expect(r.percentualCDIEquivalente).toBe(100);
    expect(r.spreadEquivalente).toBeCloseTo(0, 6);
    expect(r.cdiPeriodo).toBeCloseTo(r.rentabilidadeBruta, 8);
  });

  it("105% do CDI: spread positivo que reproduz o mesmo fator", () => {
    const r = calcular(serie, { ...base, percentualCDI: 105 });
    expect(r.percentualCDIEquivalente).toBe(105);
    expect(r.spreadEquivalente).toBeGreaterThan(0.4);
    expect(r.spreadEquivalente).toBeLessThan(0.8);
    const volta = calcular(serie, { ...base, percentualCDI: 100, spread: r.spreadEquivalente });
    expect(volta.fator).toBeCloseTo(r.fator, 7);
  });

  it("CDI + 1%: percentual equivalente que reproduz o mesmo fator", () => {
    const r = calcular(serie, { ...base, percentualCDI: 100, spread: 1 });
    expect(r.spreadEquivalente).toBeCloseTo(1, 6);
    expect(r.percentualCDIEquivalente).toBeGreaterThan(105);
    expect(r.percentualCDIEquivalente).toBeLessThan(112);
    const volta = calcular(serie, { ...base, percentualCDI: r.percentualCDIEquivalente, spread: 0 });
    expect(volta.fator).toBeCloseTo(r.fator, 7);
  });

  it("taxa anual equivalente de um ano cheio é próxima da do período", () => {
    const r = calcular(serie, { ...base, percentualCDI: 100 });
    expect(r.taxaAnualEquivalente).toBeCloseTo(r.fator ** (252 / 253) - 1, 10);
  });
});

describe("igual à calculadora da B3", () => {
  // Consulta feita em 29/11/2026 na calculadora DI da B3: 26/11/2025 a 29/11/2026, 105%, R$ 1.000,00
  // -> fator 1,15045507, taxa 15,05%, valor calculado 1.150,45.
  it("26/11/2025 a 29/11/2026, 105% do CDI", () => {
    const r = calcular(serie, { inicio: "2025-11-26", fim: "2026-11-29", percentualCDI: 105, spread: 0, valor: 1000 });
    expect(r.fator).toBe(1.15045507);
    expect(r.valorBruto).toBe(1150.45);
    expect(Math.round(r.rentabilidadeBruta * 10000) / 100).toBe(15.05);
  });
});
