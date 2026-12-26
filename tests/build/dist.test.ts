import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { dist, read } from "../support/helpers";

// Estes testes leem o que o build gerou. "npm test" roda o build antes.
const names = ["lili.css", "lili.min.css"];

describe.each(names)("dist/%s", (name) => {
  const file = join(dist, name);
  let css = "";

  beforeAll(() => {
    expect(existsSync(file), `rode "npm run build" antes (faltou ${name})`).toBe(true);
    css = read(file);
  });

  it("nao sobrou nenhum @import (tudo foi embutido)", () => {
    expect(css).not.toMatch(/@import/);
  });

  it("todo url() relativo aponta para um arquivo que existe no dist", () => {
    const missing: string[] = [];
    for (const m of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      const u = m[1];
      if (/^(data:|https?:|#|\/\/)/.test(u)) continue;
      if (!existsSync(join(dirname(file), u))) missing.push(u);
    }
    expect(missing, `fontes/imagens que nao existem em dist/: ${missing.join(", ")}`).toEqual([]);
  });

  it("tem as classes principais de cada grupo", () => {
    for (const sel of [".btn-filled", ".card", ".tab", ".tf-field", ".switch", ".tooltip-content", ".toolbar", ".icon", ".shape-md", ".d-none"]) {
      expect(css, `faltou ${sel}`).toContain(sel);
    }
  });
});

describe("dist: tamanho e consistencia", () => {
  it("a versao minificada e menor e cabe no orcamento (gzip <= 70 KB)", () => {
    const full = statSync(join(dist, "lili.css")).size;
    const min = readFileSync(join(dist, "lili.min.css"));
    expect(min.length).toBeLessThan(full);
    const gz = gzipSync(min, { level: 9 }).length;
    expect(gz, `gzip = ${(gz / 1024).toFixed(1)} KB`).toBeLessThanOrEqual(70 * 1024);
  });

  it("as duas versoes tem o mesmo numero de @property", () => {
    const count = (n: string) => (read(join(dist, n)).match(/@property/g) ?? []).length;
    expect(count("lili.min.css")).toBe(count("lili.css"));
  });
});
