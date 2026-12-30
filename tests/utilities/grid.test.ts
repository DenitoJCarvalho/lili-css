import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
// [classe, propriedade, valor]
const template = [
  ...upTo(12).map((n) => [`cols-${n}`, "grid-template-columns", `repeat(${n}, minmax(0px, 1fr))`]),
  ...upTo(6).map((n) => [`rows-${n}`, "grid-template-rows", `repeat(${n}, minmax(0px, 1fr))`]),
];
const flow = [["row", "row"], ["column", "column"], ["dense", "dense"], ["row-dense", "row dense"], ["column-dense", "column dense"]]
  .map(([s, v]) => [`grid-flow-${s}`, "grid-auto-flow", v]);
const auto = ["cols", "rows"].flatMap((axis) =>
  [["auto", "auto"], ["min", "min-content"], ["max", "max-content"], ["fr", "minmax(0px, 1fr)"]].map(([s, v]) => [
    `auto-${axis}-${s}`,
    axis === "cols" ? "grid-auto-columns" : "grid-auto-rows",
    v,
  ]),
);
const spans = [
  ...upTo(12).map((n) => [`colspan-${n}`, "grid-column-start", `span ${n}`]),
  ...upTo(6).map((n) => [`rowspan-${n}`, "grid-row-start", `span ${n}`]),
];
const simple = [...template, ...flow, ...auto, ...spans];
const full = ["colspan-full", "rowspan-full"];

const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

describe("Utilitarios de grid", () => {
  const ui = useBrowser();
  const styleOf = (prop: string, sel = "#a") => ui.css(sel, prop);
  // computado de um valor escrito a mao (o Chromium resume alguns, como "row dense")
  const computed = (prop: string, value: string) =>
    ui.page.evaluate(
      ([p, v]) => {
        const el = document.body.appendChild(document.createElement("div"));
        el.style.setProperty(p, v);
        const result = getComputedStyle(el).getPropertyValue(p);
        el.remove();
        return result;
      },
      [prop, value],
    );

  // container grid de 300px; itens de 20px de altura, identificados por i1, i2...
  const grid = (container: string, items: string[], style = "") =>
    ui.mount(
      `<div id="g" class="d-grid ${container}" style="width:300px;${style}">` +
        items.map((cls, i) => `<div id="i${i + 1}" class="${cls}" style="min-height:20px"></div>`).join("") +
        `</div>`,
    );
  const box = (n: number) => ui.box(`#i${n}`);
  const pos = async (n: number) => {
    const b = await box(n);
    return [b.x, b.y, b.w];
  };

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "grid.css")));
    const inCss = [...css.matchAll(/^\.([a-z-]+-[\w]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual([...simple.map((c) => c[0]), ...full].sort());
  });

  it.each(simple)("%s", async (cls, prop, value) => {
    await ui.mount(`<div id="a" class="outra ${cls}">x</div>`);
    expect(await styleOf(prop)).toBe(await computed(prop, value));
  });

  it("colspan-full e rowspan-full vao da primeira a ultima linha", async () => {
    await ui.mount(`<div id="a" class="colspan-full rowspan-full">x</div>`);
    for (const axis of ["column", "row"]) {
      expect(await styleOf(`grid-${axis}-start`)).toBe("1");
      expect(await styleOf(`grid-${axis}-end`)).toBe("-1");
    }
  });

  it("full vence o span numerico, em qualquer ordem no HTML", async () => {
    await ui.mount(`<div id="a" class="colspan-full colspan-2">x</div>`);
    expect(await styleOf("grid-column-end")).toBe("-1");
  });

  it("classes base usam a variavel e tem padrao 1", async () => {
    await ui.mount(`<div id="a" class="grid-cols grid-rows grid-col-span grid-row-span">x</div>`);
    expect(await styleOf("grid-template-columns")).toBe("repeat(1, minmax(0px, 1fr))");
    expect(await styleOf("grid-template-rows")).toBe("repeat(1, minmax(0px, 1fr))");
    expect(await styleOf("grid-column-start")).toBe("span 1");
    expect(await styleOf("grid-row-start")).toBe("span 1");
    await ui.mount(`<div id="a" class="grid-cols grid-col-span" style="--grid-cols: 15; --grid-col-span: 14">x</div>`);
    expect(await styleOf("grid-template-columns")).toBe("repeat(15, minmax(0px, 1fr))");
    expect(await styleOf("grid-column-start")).toBe("span 14");
  });

  it("classes base de fluxo e trilhas automaticas", async () => {
    await ui.mount(`<div id="a" class="grid-flow grid-auto-columns grid-auto-rows">x</div>`);
    expect(await styleOf("grid-auto-flow")).toBe("row");
    expect(await styleOf("grid-auto-columns")).toBe("auto");
    await ui.mount(
      `<div id="a" class="grid-flow grid-auto-columns grid-auto-rows" style="--grid-flow: column; --grid-auto-columns: 5rem; --grid-auto-rows: 40px">x</div>`,
    );
    expect(await styleOf("grid-auto-flow")).toBe("column");
    expect(await styleOf("grid-auto-columns")).toBe("80px");
    expect(await styleOf("grid-auto-rows")).toBe("40px");
  });

  it("as variaveis nao passam para os filhos", async () => {
    await ui.mount(`<div class="cols-4"><div id="a" class="grid-cols">x</div></div>`);
    expect(await styleOf("grid-template-columns")).toBe("repeat(1, minmax(0px, 1fr))");
  });

  it("auto-cols-* nao e confundido com cols-*", async () => {
    await ui.mount(`<div id="a" class="outra auto-cols-fr auto-rows-fr">x</div>`);
    expect(await styleOf("grid-template-columns")).toBe("none");
    expect(await styleOf("grid-template-rows")).toBe("none");
  });

  it("cols-3 cria tres colunas iguais", async () => {
    await grid("cols-3", ["", "", "", ""]);
    expect([await pos(1), await pos(2), await pos(3), await pos(4)]).toEqual([
      [0, 0, 100], [100, 0, 100], [200, 0, 100], [0, 20, 100],
    ]);
  });

  it("conteudo largo nao estoura a coluna", async () => {
    await grid("cols-3", ["", "", ""]);
    await ui.page.evaluate(() => (document.getElementById("i1")!.textContent = "x".repeat(200)));
    expect((await box(1)).w).toBe(100);
    expect((await box(3)).x).toBe(200);
  });

  it("rows-2 divide a altura em partes iguais", async () => {
    await grid("rows-2", ["", ""], "height:100px");
    expect([(await box(1)).h, (await box(2)).h]).toEqual([50, 50]);
  });

  it("colspan e rowspan ocupam varias trilhas", async () => {
    await grid("cols-3", ["colspan-2 rowspan-2", "", "", "colspan-full"]);
    expect(await pos(1)).toEqual([0, 0, 200]);
    expect((await box(1)).h).toBe(40);
    expect(await pos(2)).toEqual([200, 0, 100]);
    expect(await pos(3)).toEqual([200, 20, 100]);
    expect(await pos(4)).toEqual([0, 40, 300]);
  });

  it("rowspan-full pega todas as linhas declaradas", async () => {
    await grid("cols-2 rows-3", ["rowspan-full", "", "", ""], "height:90px");
    expect((await box(1)).h).toBe(90);
  });

  it("grid-flow-column enche em colunas; auto-cols-fr divide o espaco", async () => {
    await grid("grid-flow-column auto-cols-fr", ["", "", ""]);
    expect([await pos(1), await pos(2), await pos(3)]).toEqual([[0, 0, 100], [100, 0, 100], [200, 0, 100]]);
  });

  it("grid-flow-dense preenche os buracos", async () => {
    const items = ["colspan-2", "colspan-2", ""];
    await grid("cols-3", items);
    expect(await pos(3)).toEqual([200, 20, 100]);
    await grid("cols-3 grid-flow-dense", items);
    expect(await pos(3)).toEqual([200, 0, 100]);
  });

  it("auto-rows-fr iguala a altura das linhas criadas", async () => {
    await ui.mount(
      `<div class="d-grid auto-rows-fr" style="width:100px"><div id="i1" style="height:60px"></div><div id="i2"></div></div>`,
    );
    expect((await box(2)).h).toBe(60);
  });

  it("nenhuma classe de componente ativa as regras por engano", () => {
    const prefix = /^(cols|rows|colspan|rowspan|grid-flow|auto-cols|auto-rows)-/;
    expect(componentClasses.length).toBeGreaterThan(100);
    expect(componentClasses.filter((c) => prefix.test(c))).toEqual([]);
  });

  it.each([
    ["cols-3", "grid-template-columns"],
    ["rows-3", "grid-template-rows"],
    ["colspan-3", "grid-column-start"],
    ["rowspan-3", "grid-row-start"],
    ["grid-flow-column-dense", "grid-auto-flow"],
    ["auto-cols-min", "grid-auto-columns"],
    ["auto-rows-max", "grid-auto-rows"],
  ])("%s vence qualquer classe de componente", async (cls, prop) => {
    await ui.mount(`<div id="a" class="${cls}">x</div>`);
    const expected = await styleOf(prop);
    const ignored = await ui.page.evaluate(
      ({ classes, cls, prop, expected }) => {
        const el = document.getElementById("a")!;
        return classes.filter((c) => {
          el.className = `${c} ${cls}`;
          // num elemento grid o computado vira px; display:block mantem o valor escrito
          el.style.display = "block";
          return getComputedStyle(el).getPropertyValue(prop) !== expected;
        });
      },
      { classes: componentClasses, cls, prop, expected },
    );
    expect(ignored).toEqual([]);
  });
});