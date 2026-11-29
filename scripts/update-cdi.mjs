// Atualiza src/data/cdi.json com a série 12 do SGS (Banco Central do Brasil):
// taxa DI (CDI) diária, em % ao dia.
//
//   node scripts/update-cdi.mjs          -> busca só os dias novos
//   node scripts/update-cdi.mjs --full   -> reconstrói a série inteira desde 1986
//
// A API do SGS limita consultas de séries diárias a janelas de 10 anos.
//
// O Banco Central costuma publicar o CDI de um dia só no dia útil seguinte (às vezes
// mais tarde). A B3 divulga a taxa na noite do próprio dia, e a calculadora dela já
// usa esse valor. Para os dias que o SGS ainda não publicou, usamos o arquivo diário
// da B3/Cetip (ftp.cetip.com.br/MediaCDI/AAAAMMDD.txt, taxa anual em centésimos de %).
// Quando o SGS publica, o valor dele substitui o da B3 (são o mesmo número).

import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const exec = promisify(execFile);

const ARQUIVO = new URL("../src/data/cdi.json", import.meta.url);
const SERIE = 12;
const INICIO_SERIE = "1986-03-06";

const paraBR = (iso) => iso.split("-").reverse().join("/");
const paraISO = (br) => br.split("/").reverse().join("-");

async function buscarJanela(inicioISO, fimISO) {
  const url =
    `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${SERIE}/dados?formato=json` +
    `&dataInicial=${paraBR(inicioISO)}&dataFinal=${paraBR(fimISO)}`;
  for (let tentativa = 1; tentativa <= 4; tentativa++) {
    try {
      const resp = await fetch(url, { headers: { Accept: "application/json" } });
      // O SGS responde 404 quando não há dados no intervalo.
      if (resp.status === 404) return [];
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      if (!Array.isArray(json)) throw new Error("resposta inesperada do SGS");
      return json.map(({ data, valor }) => {
        const taxa = Number(valor) / 100;
        if (!Number.isFinite(taxa)) throw new Error(`valor inválido em ${data}: ${valor}`);
        return [paraISO(data), Number(taxa.toFixed(8))];
      });
    } catch (erro) {
      if (tentativa === 4) throw erro;
      console.warn(`Falha ao consultar o SGS (${erro.message}); tentando de novo...`);
      await new Promise((r) => setTimeout(r, 2000 * tentativa));
    }
  }
}

// Taxa diária a partir da taxa anual, como a B3 calcula (8 casas decimais).
const taxaDiariaDeAnual = (anualPct) => Number(((1 + anualPct / 100) ** (1 / 252) - 1).toFixed(8));

async function buscarB3(dataISO) {
  const arquivo = `${dataISO.replaceAll("-", "")}.txt`;
  try {
    const { stdout } = await exec(
      "curl",
      ["-s", "--fail", "--max-time", "30", `ftp://ftp.cetip.com.br/MediaCDI/${arquivo}`],
      { encoding: "latin1" },
    );
    const bruto = stdout.trim();
    if (!/^\d{3,10}$/.test(bruto)) return null;
    const anual = Number(bruto) / 100; // "00001465" -> 14,65% a.a.
    if (!(anual > 0 && anual < 100)) return null;
    return taxaDiariaDeAnual(anual);
  } catch {
    return null; // sem arquivo: fim de semana, feriado ou ainda não publicado
  }
}

function somarDias(iso, dias) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const completo = process.argv.includes("--full");
  const atual = JSON.parse(await readFile(ARQUIVO, "utf8"));
  const porData = new Map(completo ? [] : atual.dados);

  const ultimo = completo ? null : atual.dados.at(-1)[0];
  // Revisita os últimos dias para o SGS confirmar valores que vieram da B3.
  let inicio = completo ? INICIO_SERIE : somarDias(ultimo, -10);
  const hoje = new Date().toISOString().slice(0, 10);

  let novos = 0;
  while (inicio <= hoje) {
    const fim = somarDias(inicio, 365 * 10 - 5) < hoje ? somarDias(inicio, 365 * 10 - 5) : hoje;
    for (const [data, taxa] of await buscarJanela(inicio, fim)) {
      if (!porData.has(data)) novos++;
      else if (porData.get(data) !== taxa) {
        console.warn(`Ajuste em ${data}: ${porData.get(data)} -> ${taxa} (SGS)`);
        novos++;
      }
      porData.set(data, taxa);
    }
    inicio = somarDias(fim, 1);
  }

  // Dias que o SGS ainda não publicou: busca na B3 (até 10 dias depois do último do SGS).
  const ultimoSGS = [...porData.keys()].sort().at(-1);
  for (let d = somarDias(ultimoSGS, 1); d <= hoje && d <= somarDias(ultimoSGS, 10); d = somarDias(d, 1)) {
    const diaSemana = new Date(`${d}T00:00:00Z`).getUTCDay();
    if (diaSemana === 0 || diaSemana === 6) continue;
    const taxa = await buscarB3(d);
    if (taxa === null) continue;
    const anterior = porData.get([...porData.keys()].filter((k) => k < d).sort().at(-1));
    if (anterior && Math.abs(taxa - anterior) > 0.0002) {
      console.warn(`Taxa da B3 em ${d} (${taxa}) muito diferente da anterior (${anterior}); ignorada.`);
      continue;
    }
    console.log(`B3: ${d} = ${taxa} (ainda não publicado pelo Banco Central)`);
    if (!porData.has(d)) novos++;
    porData.set(d, taxa);
  }

  const dados = [...porData.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  if (!completo && novos === 0) {
    console.log(`Nenhum dado novo. Último dia: ${ultimo}.`);
    return;
  }

  const saida = {
    fonte: "Banco Central do Brasil - SGS, série 12 (Taxa DI / CDI diária); dias mais recentes pela B3",
    atualizadoEm: dados.at(-1)[0],
    dados,
  };
  await writeFile(ARQUIVO, JSON.stringify(saida));
  console.log(`${novos} dia(s) novo(s). Série de ${dados[0][0]} a ${saida.atualizadoEm} (${dados.length} dias).`);
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
