import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";

// Stage only what the site shows. Keep generators and native icons out of it.
const branding = new URL("../branding/pumpkin-launcher/", import.meta.url);
const assets = new URL("./assets/brand/", import.meta.url);
mkdirSync(assets, { recursive: true });
copyFileSync(new URL("assets/mark.svg", branding), new URL("mark.svg", assets));
copyFileSync(new URL("web/favicon.svg", branding), new URL("favicon.svg", assets));
copyFileSync(new URL("source/fonts/pumpkin-sans.woff2", branding), new URL("pumpkin-sans.woff2", assets));

const page = (name) => fileURLToPath(new URL(name, import.meta.url));

/** The launcher screenshots appear once all of them are in website/public/; a page without them must still be publishable. */
const optionalScreens = {
  name: "optional-screens",
  transformIndexHtml: {
    order: "pre",
    handler: (html) => html.replace(/ *<!-- screens -->\n([\s\S]*?) *<!-- \/screens -->\n/, (_, section) => {
      const pictures = [...section.matchAll(/src="([^"]+)"/g)].map(([, path]) => path);
      return pictures.every((path) => existsSync(new URL(path, import.meta.url))) ? section : "";
    }),
  },
};

/** The Open Font License travels with Pumpkin Sans, a subset of Mona Sans by GitHub. */
const fontLicense = {
  name: "font-license",
  generateBundle() {
    this.emitFile({ type: "asset", fileName: "assets/pumpkin-sans-license.txt", source: readFileSync(new URL("source/fonts/MonaSans-OFL.txt", branding)) });
  },
};

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  base: "./",
  publicDir: false,
  plugins: [optionalScreens, fontLicense],
  server: { host: "127.0.0.1", port: 1430, strictPort: true },
  preview: { host: "127.0.0.1", port: 1431, strictPort: true },
  build: {
    outDir: "dist",
    assetsInlineLimit: 0,
    rollupOptions: { input: { index: page("index.html"), privacy: page("privacy/index.html"), legalNotice: page("legal-notice/index.html") } },
  },
});
