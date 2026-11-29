// Atualiza src/data/cdi.json com a série 12 do SGS (Banco Central do Brasil):
// taxa DI (CDI) diária, em % ao dia.
//
//   node scripts/update-cdi.mjs          -> busca só os dias novos
//   node scripts/update-cdi.mjs --full   -> reconstrói a série inteira desde 1986
//
// A API do SGS limita consultas de séries diárias a janelas de 10 anos.

import { readFile, writeFile } from "node:fs/promises";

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
  let inicio = completo ? INICIO_SERIE : somarDias(ultimo, 1);
  const hoje = new Date().toISOString().slice(0, 10);

  let novos = 0;
  while (inicio <= hoje) {
    const fim = somarDias(inicio, 365 * 10 - 5) < hoje ? somarDias(inicio, 365 * 10 - 5) : hoje;
    for (const [data, taxa] of await buscarJanela(inicio, fim)) {
      if (!porData.has(data)) novos++;
      porData.set(data, taxa);
    }
    inicio = somarDias(fim, 1);
  }

  const dados = [...porData.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  if (!completo && novos === 0) {
    console.log(`Nenhum dado novo. Último dia: ${ultimo}.`);
    return;
  }

  const saida = {
    fonte: "Banco Central do Brasil - SGS, série 12 (Taxa DI / CDI diária)",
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
