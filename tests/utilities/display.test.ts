import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const values = [
  "block", "inline", "inline-block", "flex", "inline-flex", "grid", "inline-grid", "contents", "list-item",
  "table", "table-caption", "table-cell", "table-column", "table-column-group", "table-footer-group",
  "table-header-group", "table-row", "none",
];

// todas as classes usadas nos seletores dos componentes
const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

describe("Utilitarios de display", () => {
  const ui = useBrowser();
  const display = () => ui.css("#a", "display");

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "display.css")));
    const inCss = [...css.matchAll(/^\.(d-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(values.map((v) => `d-${v}`).sort());
  });

  it.each(values)("d-%s", async (value) => {
    // <div> e <span> partem de displays diferentes; a classe vale nos dois
    for (const tag of ["div", "span"]) {
      await ui.mount(`<${tag} id="a" class="outra d-${value}">x</${tag}>`);
      expect(await display(), tag).toBe(value);
    }
  });

  it("classe .display usa a variavel --d (padrao: block)", async () => {
    await ui.mount(`<span id="a" class="display">x</span>`);
    expect(await display()).toBe("block");
    await ui.mount(`<span id="a" class="display" style="--d: grid">x</span>`);
    expect(await display()).toBe("grid");
  });

  it("a variavel nao passa para os filhos", async () => {
    await ui.mount(`<div class="d-flex"><div id="a" class="display">x</div></div>`);
    expect(await display()).toBe("block");
  });

  it("d-none tira o elemento da tela; os vizinhos ocupam o lugar", async () => {
    await ui.mount(`<div class="d-none" style="height:50px">x</div><div id="a">y</div>`);
    expect((await ui.box("#a")).y).toBe(0);
  });

  it("d-flex e d-grid mudam o layout dos filhos", async () => {
    const two = (cls: string) =>
      `<div class="${cls}" style="width:200px"><div id="a" style="width:50px">a</div><div id="b" style="width:50px">b</div></div>`;
    await ui.mount(two("d-flex"));
    expect((await ui.box("#b")).x - (await ui.box("#a")).x).toBe(50);
    await ui.mount(two("d-grid"));
    expect((await ui.box("#b")).y).toBeGreaterThan((await ui.box("#a")).y);
  });

  it("d-none esconde qualquer classe de componente", async () => {
    expect(componentClasses.length).toBeGreaterThan(100);
    const visible = await ui.page.evaluate((classes) => {
      const el = document.body.appendChild(document.createElement("div"));
      return classes.filter((c) => {
        el.className = `${c} d-none`;
        return getComputedStyle(el).display !== "none";
      });
    }, componentClasses);
    expect(visible).toEqual([]);
  });

  it.each([
    ["menu aberto", `<div id="a" class="menu d-none">x</div>`],
    ["dialog aberto", `<dialog id="a" class="dialog d-none" open>x</dialog>`],
  ])("d-none esconde %s", async (_, html) => {
    await ui.mount(html);
    expect(await display()).toBe("none");
  });

  it("uma classe d- vence o atributo hidden (use d-none para esconder)", async () => {
    await ui.mount(`<div id="a" class="d-flex" hidden>x</div>`);
    expect(await display()).toBe("flex");
  });
});