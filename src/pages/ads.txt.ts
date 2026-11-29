import type { APIRoute } from "astro";
import { ADSENSE_CLIENT } from "../lib/site";

// ads.txt exigido pelo AdSense.
export const GET: APIRoute = () => {
  const pub = ADSENSE_CLIENT.replace(/^ca-/, "");
  const corpo = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : "# AdSense ainda não configurado\n";
  return new Response(corpo, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
