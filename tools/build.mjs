// Gera dist/lili.css, dist/lili.min.css e dist/fonts a partir de src/index.css.
// Uso: npm run build
import { bundle, Features } from "lightningcss";
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const entry = resolve(root, "src/index.css");
const dist = resolve(root, "dist");

// As fontes ficam em src/fonts e o font-family.css as referencia como
// "../fonts/...". No dist elas ficam ao lado do CSS: "./fonts/...".
const visitor = {
  Url(url) {
    if (url.url.startsWith("../fonts/")) {
      return { ...url, url: url.url.replace("../fonts/", "./fonts/") };
    }
  },
};

if (existsSync(dist)) rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// O alvo serve so para os prefixos de navegador: sem ele o lightningcss apaga o
// -webkit-backdrop-filter (Safari antes do 18). O "exclude" desliga as outras
// conversoes, como reescrever :dir() em listas de :lang().
const targets = { safari: 16 << 16, ios_saf: 16 << 16 };
const exclude = Object.values(Features).reduce((all, f) => all | f, 0) & ~Features.VendorPrefixes;

const fontsUsed = new Set();

for (const [name, minify] of [
  ["lili.css", false],
  ["lili.min.css", true],
]) {
  const { code } = bundle({ filename: entry, minify, visitor, targets, exclude });
  writeFileSync(resolve(dist, name), code);
  for (const m of code.toString().matchAll(/url\("?\.\/(fonts\/[^")]+)"?\)/g)) fontsUsed.add(m[1]);
  console.log(`dist/${name}  ${(code.length / 1024).toFixed(1)} KB`);
}

// copia so as fontes que o CSS realmente usa
for (const rel of fontsUsed) {
  mkdirSync(dirname(resolve(dist, rel)), { recursive: true });
  copyFileSync(resolve(root, "src", rel), resolve(dist, rel));
}
console.log(`dist/fonts  ${fontsUsed.size} arquivo(s)`);