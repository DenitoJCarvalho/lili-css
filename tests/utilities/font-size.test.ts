import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

// [classe, menor tamanho em px (tela estreita), maior (tela larga)]
const sizes: [string, number, number][] = [
  ["xs", 12, 12],
  ["sm", 14, 14],
  ["base", 16, 16],
  ["lg", 18, 20],
  ["xl", 20, 24],
  ["2xl", 24, 30],
  ["3xl", 28, 36],
  ["4xl", 32, 48],
  ["5xl", 36, 60],
];
const css = stripComments(read(join(src, "utilities", "font-size.css")));
const tokens = stripComments(read(join(src, "variables", "typography.css")));

const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

describe("Utilitarios de font-size", () => {
  const ui = useBrowser();
  const sizeOf = async (sel = "#a") => parseFloat(await ui.css(sel, "font-size"));

  const atWidth = async <T>(width: number, fn: () => Promise<T>) => {
    const old = ui.page.viewportSize()!;
    await ui.page.setViewportSize({ width, height: old.height });
    try {
      return await fn();
    } finally {
      await ui.page.setViewportSize(old);
    }
  };

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const inCss = [...css.matchAll(/^\.(fs-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(sizes.map(([s]) => `fs-${s}`).sort());
  });

  it("os valores das classes sao os mesmos dos tokens --fs-*", () => {
    for (const [s] of sizes) {
      const inClass = css.match(new RegExp(`\\.fs-${s}\\s*\\{\\s*--font-size:\\s*([^;]+);`))?.[1];
      const inToken = tokens.match(new RegExp(`--fs-${s}:\\s*([^;]+);`))?.[1];
      expect(inClass, `fs-${s}`).toBe(inToken);
    }
  });

  it.each(sizes)("fs-%s: %ipx em tela estreita, %ipx em tela larga", async (s, min, max) => {
    await ui.mount(`<p id="a" class="outra fs-${s}">x</p>`);
    expect(await atWidth(320, () => sizeOf())).toBeCloseTo(min, 2);
    expect(await atWidth(1600, () => sizeOf())).toBeCloseTo(max, 2);
  });

  it("os tamanhos fluidos ficam entre o minimo e o maximo no meio do caminho", async () => {
    await ui.mount(sizes.map(([s]) => `<p id="s-${s}" class="fs-${s}">x</p>`).join(""));
    await atWidth(800, async () => {
      for (const [s, min, max] of sizes.filter(([, a, b]) => a !== b)) {
        const value = await sizeOf(`#s-${s}`);
        expect(value, `fs-${s}`).toBeGreaterThan(min);
        expect(value, `fs-${s}`).toBeLessThan(max);
      }
    });
  });

  it("a escala sempre cresce de xs ate 5xl", async () => {
    await ui.mount(sizes.map(([s]) => `<p id="s-${s}" class="fs-${s}">x</p>`).join(""));
    for (const width of [320, 800, 1600]) {
      const values = await atWidth(width, () => Promise.all(sizes.map(([s]) => sizeOf(`#s-${s}`))));
      expect(values, `${width}px`).toEqual([...new Set(values)].sort((a, b) => a - b));
    }
  });

  it("acompanha o tamanho de fonte do usuario (rem)", async () => {
    await ui.mount(`<p id="a" class="fs-sm">x</p>`, { fontSize: "24px" });
    expect(await sizeOf()).toBe(21);
  });

  it("nao depende do tamanho do pai", async () => {
    await ui.mount(`<div style="font-size:40px"><p id="a" class="fs-base">x</p></div>`);
    expect(await sizeOf()).toBe(16);
  });

  it("troca o tamanho dos titulos", async () => {
    await ui.mount(`<h1 id="a" class="fs-sm">x</h1><h6 id="b" class="fs-4xl">x</h6>`);
    expect(await sizeOf("#a")).toBe(14);
    expect(await sizeOf("#b")).toBeGreaterThan(32);
  });

  it("classe .font-size: sem a variavel fica em 16px; aceita px, rem e %", async () => {
    const inParent = (style: string) => `<div style="font-size:40px"><p id="a" class="font-size" style="${style}">x</p></div>`;
    for (const [style, expected] of [["", 16], ["--font-size: 30px", 30], ["--font-size: 2rem", 32], ["--font-size: 150%", 60]] as const) {
      await ui.mount(inParent(style));
      expect(await sizeOf(), style || "sem variavel").toBe(expected);
    }
  });

  // limite do @property: "em" no proprio font-size vira referencia circular.
  // Para um tamanho relativo ao pai, use %
  it("--font-size em 'em' nao multiplica: o elemento so herda o tamanho do pai", async () => {
    await ui.mount(`<div style="font-size:40px"><p id="a" class="font-size" style="--font-size: 1.5em">x</p></div>`);
    expect(await sizeOf()).toBe(40);
  });

  it("a variavel nao passa para os filhos (o font-size calculado passa)", async () => {
    await ui.mount(`<div class="fs-xs"><span id="a">x</span><span id="b" class="font-size">x</span></div>`);
    expect(await sizeOf("#a")).toBe(12);
    expect(await sizeOf("#b")).toBe(16);
  });

  it("nenhuma classe de componente comeca com fs-", () => {
    expect(componentClasses.length).toBeGreaterThan(100);
    expect(componentClasses.filter((c) => c.startsWith("fs-"))).toEqual([]);
  });

  it("fs- vence qualquer classe de componente", async () => {
    await ui.mount("");
    const ignored = await ui.page.evaluate((classes) => {
      const el = document.body.appendChild(document.createElement("div"));
      return classes.filter((c) => {
        el.className = `${c} fs-xs`;
        return getComputedStyle(el).fontSize !== "12px";
      });
    }, componentClasses);
    expect(ignored).toEqual([]);
  });
});