# CalcCDI

Calculadora e histórico do CDI — [calccdi.com.br](https://calccdi.com.br).

Site estático em [Astro](https://astro.build) com a calculadora como ilha React. Os dados vêm da
série 12 do SGS do Banco Central (taxa DI diária desde 1986) e ficam em `src/data/cdi.json`.

## Comandos

```bash
npm install
npm run dev          # servidor local em http://localhost:4321
npm test             # testes do motor de cálculo
npm run build        # gera o site em dist/
npm run update-data  # busca os dias novos no Banco Central
```

Atrás de proxy (ambientes de CI corporativos), rode `update-data` com `NODE_USE_ENV_PROXY=1`.

## Como o site é publicado

O workflow `.github/workflows/publicar.yml` roda a cada push no `main` e duas vezes por dia útil:

1. busca o CDI novo no Banco Central e faz commit em `src/data/cdi.json`;
2. roda os testes;
3. gera o site e publica o conteúdo de `dist/` no branch `deploy`;
4. a Hostinger faz o deploy automático do branch `deploy`.

## Configuração

Os IDs do Google ficam em `src/lib/site.ts` (`ADSENSE_CLIENT` e `GA_ID`). Eles podem ser
sobrescritos por variáveis do repositório (GitHub → Settings → Secrets and variables → Actions → Variables):

| Variável | Exemplo | Para quê |
|---|---|---|
| `PUBLIC_ADSENSE_CLIENT` | `ca-pub-1234567890123456` | anúncios e `ads.txt` |
| `PUBLIC_GA_ID` | `G-XXXXXXXXXX` | Google Analytics 4 |

Com `GA_ID` vazio o site funciona normalmente, só sem estatísticas.

Os dados do responsável pelo site (página Sobre) ficam em `src/lib/site.ts`.

## Estrutura

- `src/lib/calculo.ts` — motor de cálculo (fator do CDI, IR e IOF) e resumos por ano/mês.
- `src/lib/referencia-backend.json` — casos gerados pelo backend Python original, usados nos testes.
- `src/pages/` — páginas; `cdi/[ano].astro` gera uma página por ano a partir de 1995.
- `scripts/update-cdi.mjs` — atualização dos dados pelo SGS.
