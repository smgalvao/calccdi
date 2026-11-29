// @ts-check
import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://calccdi.com.br",
  trailingSlash: "ignore",
  // A compressão remove espaços entre texto e links quebrados em linhas diferentes.
  compressHTML: false,
  integrations: [react(), sitemap()],
});
