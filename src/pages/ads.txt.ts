import type { APIRoute } from "astro";

// ads.txt exigido pelo AdSense. Gerado a partir de PUBLIC_ADSENSE_CLIENT (ca-pub-...).
export const GET: APIRoute = () => {
  const cliente = import.meta.env.PUBLIC_ADSENSE_CLIENT ?? "";
  const pub = cliente.replace(/^ca-/, "");
  const corpo = pub ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : "# AdSense ainda não configurado\n";
  return new Response(corpo, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
