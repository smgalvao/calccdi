// Dados institucionais do site.
export const EMAIL_CONTATO = "contato@calccdi.com.br";

export const AUTOR = {
  nome: "Samuel Motta Galvão",
  bio:
    "Executivo de Tesouraria e Mercado de Capitais, com mais de 14 anos de experiência em estruturação de capital e " +
    "gestão de dívida corporativa em empresas de real estate, infraestrutura e fintech. Liderou operações que somam " +
    "mais de R$ 16 bilhões em instrumentos como CRI, FIDC, debêntures e notas comerciais. Criou o CalcCDI para que " +
    "qualquer pessoa consiga fazer, com dados oficiais, a mesma conta de rendimento que o mercado faz.",
  linkedin: "https://www.linkedin.com/in/samuelmottagalvao",
};

export const DATA_POLITICAS = "2026-11-29";

// IDs públicos do Google (aparecem no código de qualquer página). Variáveis de ambiente
// PUBLIC_ADSENSE_CLIENT / PUBLIC_GA_ID, se definidas, têm prioridade.
export const ADSENSE_CLIENT = import.meta.env.PUBLIC_ADSENSE_CLIENT || "ca-pub-3017453632131747";
export const GA_ID = import.meta.env.PUBLIC_GA_ID || "G-P5J576P0C7";
