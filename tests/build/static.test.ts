import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { imports, listCss, propertyRules, read, rel, src, stripComments } from "../support/helpers";

const indexCss = read(join(src, "index.css"));
const imported = imports(indexCss);
const files = listCss(src).map(rel).filter((f) => f !== "index.css");

describe("index.css", () => {
  it("todos os @import apontam para arquivos que existem", () => {
    const missing = imported.filter((f) => !existsSync(join(src, f)));
    expect(missing, `imports quebrados: ${missing.join(", ")}`).toEqual([]);
  });

  it("nao importa o mesmo arquivo duas vezes", () => {
    const dup = imported.filter((f, i) => imported.indexOf(f) !== i);
    expect(dup, `repetidos: ${dup.join(", ")}`).toEqual([]);
  });

  it("todo arquivo de src/ esta importado (nenhum orfao)", () => {
    const orphans = files.filter((f) => !imported.includes(f));
    expect(orphans, `nao importados: ${orphans.join(", ")}`).toEqual([]);
  });

  it("ordem: variaveis -> reset -> componentes -> utilitarios -> estados", () => {
    const idx = (p: RegExp) => imported.map((f, i) => (p.test(f) ? i : -1)).filter((i) => i >= 0);
    const vars = idx(/^variables\//);
    const reset = idx(/^reset\.css$/);
    const comps = idx(/^components\//);
    const utils = idx(/^utilities\//);
    expect(Math.max(...vars)).toBeLessThan(Math.min(...reset));
    expect(Math.max(...reset)).toBeLessThan(Math.min(...comps));
    // utilitarios depois dos componentes: so assim "d-none", "rd-lg" etc. vencem o componente
    expect(Math.max(...comps)).toBeLessThan(Math.min(...utils));
  });

  it("estados (hover, focus, active, disabled) sao os ultimos imports", () => {
    expect(imported.slice(-4)).toEqual([
      "utilities/hover.css",
      "utilities/focus.css",
      "utilities/active.css",
      "utilities/disabled.css",
    ]);
  });

  it("list.css vem antes de search.css (search reutiliza o list-item)", () => {
    expect(imported.indexOf("components/list.css")).toBeLessThan(imported.indexOf("components/search.css"));
  });
});

describe("@property", () => {
  const all = files.flatMap((f) => propertyRules(f, read(join(src, f))));

  it("existem regras @property", () => {
    expect(all.length).toBeGreaterThan(100);
  });

  it("nenhum nome e registrado em dois arquivos", () => {
    const seen = new Map<string, string>();
    const dup: string[] = [];
    for (const p of all) {
      if (seen.has(p.name)) dup.push(`${p.name} (${seen.get(p.name)} e ${p.file})`);
      else seen.set(p.name, p.file);
    }
    expect(dup).toEqual([]);
  });

  it("initial-value nao usa unidade relativa (rem, em, ch, lh...): o navegador descarta a regra inteira", () => {
    const relative = /[\d.]\s*(rem|em|ex|ch|lh|rlh|cap|ic|rcap|ric|rex|rch)\b/i;
    const bad = all.filter((p) => p.initial && relative.test(p.initial)).map((p) => `${p.name} em ${p.file}: ${p.initial}`);
    expect(bad).toEqual([]);
  });

  it("toda @property tem syntax e inherits; sem initial-value so quando syntax e '*'", () => {
    const bad = all
      .filter((p) => !p.syntax || !p.inherits || (p.initial === null && !/^["']\*["']$/.test(p.syntax)))
      .map((p) => `${p.name} em ${p.file}`);
    expect(bad).toEqual([]);
  });
});

describe("variaveis e regras", () => {
  const sources = files.map((f) => ({ f, css: stripComments(read(join(src, f))) }));

  it("nenhum var(--x) usa variavel que nao existe (sem fallback)", () => {
    const defined = new Set<string>();
    for (const { css } of sources) {
      for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
      for (const m of css.matchAll(/@property\s+(--[\w-]+)/g)) defined.add(m[1]); // registradas
    }
    const missing: string[] = [];
    for (const { f, css } of sources) {
      for (const m of css.matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) {
        if (m[2] === ")" && !defined.has(m[1])) missing.push(`${m[1]} em ${f}`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });

  it("nenhuma regra vazia (minificadores removem; a classe deixa de existir)", () => {
    const empty: string[] = [];
    for (const { f, css } of sources) {
      for (const m of css.matchAll(/([^{}]+)\{\s*\}/g)) empty.push(`${m[1].trim().slice(0, 40)} em ${f}`);
    }
    expect(empty).toEqual([]);
  });

  it("chaves balanceadas em todos os arquivos", () => {
    const bad = sources
      .filter(({ css }) => (css.match(/\{/g) ?? []).length !== (css.match(/\}/g) ?? []).length)
      .map(({ f }) => f);
    expect(bad).toEqual([]);
  });
});
