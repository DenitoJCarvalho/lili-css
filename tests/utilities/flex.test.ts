import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

// [sufixo, valor computado]
const direction = ["row", "row-reverse", "column", "column-reverse"].map((v) => [`fd-${v}`, "flex-direction", v]);
const wrap = [["nowrap", "nowrap"], ["wrap", "wrap"], ["reverse", "wrap-reverse"]]
  .map(([s, v]) => [`fwrap-${s}`, "flex-wrap", v]);
const grow = [0, 1, 2, 3].map((n) => [`grow-${n}`, "flex-grow", String(n)]);
const shrink = [0, 1].map((n) => [`shrink-${n}`, "flex-shrink", String(n)]);
const basis = [["auto", "auto"], ["0", "0px"], ["25", "25%"], ["50", "50%"], ["75", "75%"], ["100", "100%"], ["content", "content"]]
  .map(([s, v]) => [`basis-${s}`, "flex-basis", v]);
const order = [["first", "-9999"], ["last", "9999"], ...[0, 1, 2, 3, 4, 5].map((n) => [String(n), String(n)])]
  .map(([s, v]) => [`order-${s}`, "order", v]);
const simple = [...direction, ...wrap, ...grow, ...shrink, ...basis, ...order];

// atalho: [classe, grow, shrink, basis]
const shorthand = [
  ["fx-1", "1", "1", "0%"],
  ["fx-auto", "1", "1", "auto"],
  ["fx-initial", "0", "1", "auto"],
  ["fx-none", "0", "0", "auto"],
];

const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

describe("Utilitarios de flex", () => {
  const ui = useBrowser();
  const item = async (sel = "#a") => [
    await ui.css(sel, "flex-grow"),
    await ui.css(sel, "flex-shrink"),
    await ui.css(sel, "flex-basis"),
  ];

  // container flex de 300px com tres itens de 50px
  const row = (container = "", a = "", b = "", c = "") =>
    ui.mount(
      `<div class="d-flex ${container}" style="width:300px">` +
        [["a", a], ["b", b], ["c", c]]
          .map(([id, cls]) => `<div id="${id}" class="${cls}" style="width:50px;height:20px"></div>`)
          .join("") +
        `</div>`,
    );
  const boxes = async () => [await ui.box("#a"), await ui.box("#b"), await ui.box("#c")];

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "flex.css")));
    const inCss = [...css.matchAll(/^\.([a-z]+-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual([...simple, ...shorthand].map((c) => c[0]).sort());
  });

  it.each(simple)("%s", async (cls, prop, value) => {
    await ui.mount(`<div id="a" class="outra ${cls}">x</div>`);
    expect(await ui.css("#a", prop)).toBe(value);
  });

  it.each(shorthand)("%s", async (cls, ...expected) => {
    await ui.mount(`<div id="a" class="outra ${cls}">x</div>`);
    expect(await item()).toEqual(expected);
  });

  it.each([
    ["flex-direction", "--flex-direction: column", "flex-direction", "row", "column"],
    ["flex-wrap", "--flex-wrap: wrap", "flex-wrap", "nowrap", "wrap"],
    ["flex-grow", "--flex-grow: 5", "flex-grow", "0", "5"],
    ["flex-shrink", "--flex-shrink: 3", "flex-shrink", "1", "3"],
    ["flex-basis", "--flex-basis: 10rem", "flex-basis", "auto", "160px"],
    ["order", "--order: -2", "order", "0", "-2"],
  ])("classe .%s usa a variavel", async (cls, style, prop, initial, value) => {
    await ui.mount(`<div id="a" class="${cls}">x</div>`);
    expect(await ui.css("#a", prop)).toBe(initial);
    await ui.mount(`<div id="a" class="${cls}" style="${style}">x</div>`);
    expect(await ui.css("#a", prop)).toBe(value);
  });

  it("classe .flex-item: sem --flex fica no padrao; com --flex usa o valor", async () => {
    await ui.mount(`<div id="a" class="flex-item">x</div>`);
    expect(await item()).toEqual(["0", "1", "auto"]);
    await ui.mount(`<div id="a" class="flex-item" style="--flex: 2 0 40px">x</div>`);
    expect(await item()).toEqual(["2", "0", "40px"]);
  });

  it("grow, shrink e basis vencem o atalho, em qualquer ordem no HTML", async () => {
    await ui.mount(`<div id="a" class="grow-0 shrink-0 basis-50 fx-1">x</div>`);
    expect(await item()).toEqual(["0", "0", "50%"]);
  });

  it("as variaveis nao passam para os filhos", async () => {
    await ui.mount(`<div class="fd-column order-3"><div id="a" class="flex-direction order">x</div></div>`);
    expect(await ui.css("#a", "flex-direction")).toBe("row");
    expect(await ui.css("#a", "order")).toBe("0");
  });

  it("fd-row-reverse e fd-column mudam a posicao dos itens", async () => {
    await row("fd-row-reverse");
    expect((await boxes()).map((b) => b.x)).toEqual([250, 200, 150]);
    await row("fd-column");
    expect((await boxes()).map((b) => b.y)).toEqual([0, 20, 40]);
  });

  it("fwrap-wrap quebra a linha", async () => {
    await row("fwrap-wrap", "basis-50", "basis-50", "basis-50");
    expect((await boxes()).map((b) => [b.x, b.y])).toEqual([[0, 0], [150, 0], [0, 20]]);
  });

  it("fx-1 divide o espaco em partes iguais", async () => {
    await row("", "fx-1", "fx-1", "fx-1");
    expect((await boxes()).map((b) => b.w)).toEqual([100, 100, 100]);
  });

  it("grow distribui a sobra na proporcao", async () => {
    // sobra 150px: 100 para o "a" e 50 para o "b"
    await row("", "grow-2", "grow-1");
    expect((await boxes()).map((b) => b.w)).toEqual([150, 100, 50]);
  });

  it("shrink-0 impede o item de encolher", async () => {
    await row("", "basis-100 shrink-0");
    expect((await ui.box("#a")).w).toBe(300);
  });

  it("order-first e order-last mudam a ordem visual", async () => {
    await row("", "order-last", "", "order-first");
    expect((await boxes()).map((b) => b.x)).toEqual([100, 50, 0]);
  });

  it("nenhuma classe de componente ativa as regras por engano", () => {
    const prefix = /^(fd|fwrap|fx|grow|shrink|basis|order)-/;
    expect(componentClasses.length).toBeGreaterThan(100);
    expect(componentClasses.filter((c) => prefix.test(c))).toEqual([]);
  });

  it.each([
    ["fd-row-reverse", "flex-direction", "row-reverse"],
    ["fwrap-reverse", "flex-wrap", "wrap-reverse"],
    ["grow-3", "flex-grow", "3"],
    ["shrink-1", "flex-shrink", "1"],
    ["basis-75", "flex-basis", "75%"],
    ["order-5", "order", "5"],
  ])("%s vence qualquer classe de componente", async (cls, prop, value) => {
    await ui.mount("");
    const ignored = await ui.page.evaluate(
      ({ classes, cls, prop, value }) => {
        const el = document.body.appendChild(document.createElement("div"));
        return classes.filter((c) => {
          el.className = `${c} ${cls}`;
          return getComputedStyle(el).getPropertyValue(prop) !== value;
        });
      },
      { classes: componentClasses, cls, prop, value },
    );
    expect(ignored).toEqual([]);
  });
});