import type { APIRoute } from "astro";
import cdi from "../../data/cdi.json";

// Série completa servida como arquivo estático para a calculadora.
export const GET: APIRoute = () =>
  new Response(JSON.stringify({ atualizadoEm: cdi.atualizadoEm, dados: cdi.dados }), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
