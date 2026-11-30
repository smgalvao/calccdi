import { useEffect, useRef, useState, type FormEvent } from "react";
import { brl, calcular, ErroCalculo, formatarData, pct, type Resultado, type SerieCDI } from "../lib/calculo";

interface Props {
  /** Data do último CDI publicado (AAAA-MM-DD), conhecida no build. */
  ultimoDia: string;
  inicioPadrao: string;
}

const hojeISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// Aceita "1.234,56", "1234,56" e "1234.56".
const lerNumero = (texto: string) => {
  const t = texto.trim().replace(/\s|R\$/g, "");
  if (!t) return NaN;
  const normal = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  return Number(normal);
};

const numero = (x: number, casas = 2) =>
  x.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

// Formatos para colar em planilhas (pt-BR): sem "R$" e sem separador de milhar.
const paraPlanilha = (x: number, casas: number) => x.toFixed(casas).replace(".", ",");
const pctPlanilha = (fracao: number, casas = 2) => `${paraPlanilha(fracao * 100, casas)}%`;

async function copiarTexto(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    const t = document.createElement("textarea");
    t.value = texto;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
}

function Copiar({ texto, rotulo }: { texto: string; rotulo: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      className={`copiar${copiado ? " copiado" : ""}`}
      aria-label={`Copiar ${rotulo}: ${texto}`}
      title={copiado ? "Copiado!" : `Copiar ${rotulo}`}
      onClick={async () => {
        await copiarTexto(texto);
        setCopiado(true);
        setTimeout(() => setCopiado(false), 1500);
      }}
    >
      {copiado ? (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
          <path d="M15.5 5.5v-.5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h.5" fill="none" stroke="currentColor" strokeWidth="1.9" />
        </svg>
      )}
      <span className="copiar-aviso" aria-hidden="true">{copiado ? "Copiado!" : ""}</span>
    </button>
  );
}

let cacheSerie: Promise<SerieCDI> | null = null;
const carregarSerie = () =>
  (cacheSerie ??= fetch("/dados/cdi.json")
    .then((r) => {
      if (!r.ok) throw new Error();
      return r.json();
    })
    .then((j) => j.dados as SerieCDI)
    .catch((e) => {
      cacheSerie = null;
      throw e;
    }));

export default function Calculadora({ ultimoDia, inicioPadrao }: Props) {
  const [valor, setValor] = useState("10.000,00");
  const [inicio, setInicio] = useState(inicioPadrao);
  const [fim, setFim] = useState(hojeISO());
  const [percentual, setPercentual] = useState("100");
  const [spread, setSpread] = useState("0");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [erro, setErro] = useState("");
  const [calculando, setCalculando] = useState(false);
  const refResultado = useRef<HTMLDivElement>(null);

  // Preenche a partir da URL (?valor=&inicio=&fim=&cdi=&spread=) para links compartilháveis.
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("valor")) setValor(p.get("valor")!);
    if (p.get("inicio")) setInicio(p.get("inicio")!);
    if (p.get("fim")) setFim(p.get("fim")!);
    if (p.get("cdi")) setPercentual(p.get("cdi")!);
    if (p.get("spread")) setSpread(p.get("spread")!);
    carregarSerie().catch(() => {});
  }, []);

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    setErro("");
    setCalculando(true);
    try {
      const serie = await carregarSerie();
      const r = calcular(serie, {
        inicio,
        fim,
        valor: lerNumero(valor),
        percentualCDI: lerNumero(percentual),
        spread: lerNumero(spread || "0"),
      });
      setResultado(r);
      // Evento do Google Analytics (se carregado).
      const w = window as unknown as { gtag?: (...a: unknown[]) => void };
      w.gtag?.("event", "calcular", {
        percentual_cdi: lerNumero(percentual),
        spread: lerNumero(spread || "0"),
        dias_corridos: r.diasCorridos,
      });
      const p = new URLSearchParams({ valor, inicio, fim, cdi: percentual, spread });
      window.history.replaceState(null, "", `?${p}`);
      requestAnimationFrame(() => refResultado.current?.focus());
    } catch (e) {
      setResultado(null);
      setErro(
        e instanceof ErroCalculo
          ? e.message
          : "Não foi possível carregar os dados do CDI. Verifique sua conexão e tente de novo.",
      );
    } finally {
      setCalculando(false);
    }
  }

  const parcial = resultado && fim > ultimoDia;

  return (
    <form className="cartao" onSubmit={enviar} noValidate>
      <div className="campos">
        <div className="campo">
          <label htmlFor="valor">Valor aplicado (R$)</label>
          <input id="valor" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="inicio">Data da aplicação</label>
          <input id="inicio" type="date" min="1986-03-06" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="fim">Data do resgate</label>
          <input id="fim" type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="percentual">Percentual do CDI (%)</label>
          <input id="percentual" inputMode="decimal" value={percentual} onChange={(e) => setPercentual(e.target.value)} />
          <p className="ajuda">Ex.: 100 para um CDB de 100% do CDI, 110 para 110%.</p>
        </div>
        <div className="campo">
          <label htmlFor="spread">Taxa adicional (% ao ano)</label>
          <input id="spread" inputMode="decimal" value={spread} onChange={(e) => setSpread(e.target.value)} />
          <p className="ajuda">Para títulos "CDI + x%". Deixe 0 se não houver.</p>
        </div>
        <div className="campo campo-acao">
          <button className="botao" type="submit" disabled={calculando}>
            {calculando ? "Calculando…" : "Calcular rendimento"}
          </button>
        </div>
      </div>

      <div aria-live="polite">
        {erro && <p className="erro">{erro}</p>}
        {resultado && (
          <div className="resultado" ref={refResultado} tabIndex={-1}>
            <div className="resultado-destaque">
              <div className="indicador">
                <p className="rotulo">Valor bruto no resgate</p>
                <p className="valor">
                  {brl(resultado.valorBruto)}
                  <Copiar rotulo="valor bruto" texto={paraPlanilha(resultado.valorBruto, 2)} />
                </p>
                <p className="nota">Rendimento de {brl(resultado.rendimentoBruto)} ({pct(resultado.rentabilidadeBruta)})</p>
              </div>
              <div className="indicador">
                <p className="rotulo">Valor líquido (após IR e IOF)</p>
                <p className="valor">
                  {brl(resultado.valorLiquido)}
                  <Copiar rotulo="valor líquido" texto={paraPlanilha(resultado.valorLiquido, 2)} />
                </p>
                <p className="nota">
                  Rendimento de {brl(resultado.rendimentoLiquido)} ({pct(resultado.rentabilidadeLiquida)})
                </p>
              </div>
            </div>

            <h3 className="titulo-taxas">Taxas do período (brutas, antes de IR)</h3>
            <div className="resultado-destaque taxas">
              <div className="indicador">
                <p className="rotulo">Taxa no período</p>
                <p className="valor">
                  {pct(resultado.rentabilidadeBruta)}
                  <Copiar rotulo="taxa no período" texto={pctPlanilha(resultado.rentabilidadeBruta)} />
                </p>
                <p className="nota">Equivale a {pct(resultado.taxaAnualEquivalente)} ao ano</p>
              </div>
              <div className="indicador">
                <p className="rotulo">Em % do CDI</p>
                <p className="valor">
                  {numero(resultado.percentualCDIEquivalente)}% do CDI
                  <Copiar rotulo="percentual do CDI" texto={`${numero(resultado.percentualCDIEquivalente)}%`} />
                </p>
                <p className="nota">
                  {resultado.percentualCDIEquivalente === Number(lerNumero(percentual)) && !lerNumero(spread || "0")
                    ? "O percentual contratado"
                    : "Percentual que daria o mesmo resultado"}
                </p>
              </div>
              <div className="indicador">
                <p className="rotulo">Em CDI +</p>
                <p className="valor">
                  CDI {resultado.spreadEquivalente < -0.00005 ? "−" : "+"} {numero(Math.abs(resultado.spreadEquivalente))}% a.a.
                  <Copiar rotulo="taxa adicional ao CDI" texto={pctPlanilha(resultado.spreadEquivalente / 100)} />
                </p>
                <p className="nota">Taxa adicional sobre 100% do CDI</p>
              </div>
            </div>

            <div className="tabela-rolagem detalhes">
              <table>
                <tbody>
                  <tr>
                    <td>CDI no período (100% do CDI)</td>
                    <td>
                      {pct(resultado.cdiPeriodo)}
                      <Copiar rotulo="CDI no período" texto={pctPlanilha(resultado.cdiPeriodo)} />
                    </td>
                  </tr>
                  <tr>
                    <td>Dias úteis com CDI no período</td>
                    <td>{resultado.diasUteis}</td>
                  </tr>
                  <tr>
                    <td>Dias corridos</td>
                    <td>{resultado.diasCorridos}</td>
                  </tr>
                  <tr className="linha-fator">
                    <td>Fator acumulado</td>
                    <td>
                      {resultado.fator.toLocaleString("pt-BR", { minimumFractionDigits: 8 })}
                      <Copiar rotulo="fator" texto={paraPlanilha(resultado.fator, 8)} />
                    </td>
                  </tr>
                  <tr>
                    <td>IOF ({pct(resultado.aliquotaIOF, 0)} do rendimento)</td>
                    <td>
                      {brl(resultado.iof)}
                      <Copiar rotulo="IOF" texto={paraPlanilha(resultado.iof, 2)} />
                    </td>
                  </tr>
                  <tr>
                    <td>Imposto de Renda ({pct(resultado.aliquotaIR, 1)})</td>
                    <td>
                      {brl(resultado.ir)}
                      <Copiar rotulo="Imposto de Renda" texto={paraPlanilha(resultado.ir, 2)} />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="pequeno">
              CDI considerado de {formatarData(resultado.primeiroDia)} a {formatarData(resultado.ultimoDia)}.
              {parcial &&
                ` O último CDI publicado é de ${formatarData(ultimoDia)}; os dias seguintes ainda não entram no cálculo.`}{" "}
              IR e IOF seguem as tabelas regressivas de CDB, RDB e LC. LCI, LCA, CRI e CRA são isentos de IR para pessoa
              física: para eles, considere o valor bruto.
            </p>
          </div>
        )}
      </div>
    </form>
  );
}
