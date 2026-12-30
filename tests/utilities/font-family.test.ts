import { describe, expect, it } from "vitest";
import { statSync } from "node:fs";
import { join } from "node:path";
import { dist, listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const families = [["roboto", "Roboto"], ["montserrat", "Montserrat"], ["inter", "Inter"]];
const stack = (name: string) => `"${name}", system-ui, -apple-system, "Segoe UI", sans-serif`;
const css = stripComments(read(join(src, "utilities", "font-family.css")));

const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

describe("Utilitarios de font-family", () => {
  const ui = useBrowser();
  const fontOf = (sel = "#a") => ui.css(sel, "font-family");

  // valor computado de um font-family escrito a mao, para comparar no mesmo formato
  const computed = (value: string) =>
    ui.page.evaluate((v) => {
      const el = document.body.appendChild(document.createElement("div"));
      el.style.fontFamily = v;
      const result = getComputedStyle(el).fontFamily;
      el.remove();
      return result;
    }, value);

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const inCss = [...css.matchAll(/^\.(ff-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(families.map(([cls]) => `ff-${cls}`).sort());
  });

  it.each(families)("ff-%s usa %s com fontes de reserva", async (cls, name) => {
    await ui.mount(`<div id="a" class="outra ff-${cls}">x</div><button id="b" class="ff-${cls}">x</button>`);
    expect(await fontOf("#a")).toBe(await computed(stack(name)));
    expect(await fontOf("#b")).toBe(await computed(stack(name)));
  });

  it.each(families)("o arquivo da fonte %s carrega de verdade", async (_, name) => {
    await ui.mount("");
    const status = await ui.page.evaluate(async (family) => {
      const faces = await document.fonts.load(`400 16px "${family}"`);
      return faces.map((f) => `${f.status} ${f.weight}`);
    }, name);
    expect(status).toEqual(["loaded 100 900"]);
  });

  it.each(families)("o build copia a fonte %s e ajusta o caminho", (cls) => {
    const file = `fonts/${cls}/${cls}-latin-wght-normal.woff2`;
    for (const out of ["lili.css", "lili.min.css"]) {
      const built = read(join(dist, out));
      expect(built, out).toContain(`./${file}`);
      expect(built, out).not.toContain(`../${file}`);
    }
    expect(statSync(join(dist, file)).size).toBeGreaterThan(10_000);
  });

  it("as tres fontes desenham o texto de formas diferentes", async () => {
    await ui.mount(
      families.map(([cls]) => `<span id="${cls}" class="ff-${cls}" style="font-size:64px">Lili.css 0123456789</span><br>`).join(""),
    );
    await ui.page.evaluate(() => document.fonts.ready);
    const widths = await Promise.all(families.map(async ([cls]) => (await ui.box(`#${cls}`)).w));
    expect(new Set(widths).size).toBe(3);
  });

  it("padrao: corpo em Inter e titulos em Montserrat; a classe troca os dois", async () => {
    await ui.mount(`<p id="p">x</p><h2 id="h">x</h2><p id="p2" class="ff-roboto">x</p><h2 id="h2" class="ff-inter">x</h2>`);
    expect(await fontOf("#p")).toBe(await computed(stack("Inter")));
    expect(await fontOf("#h")).toBe(await computed(stack("Montserrat")));
    expect(await fontOf("#p2")).toBe(await computed(stack("Roboto")));
    expect(await fontOf("#h2")).toBe(await computed(stack("Inter")));
  });

  it("os filhos herdam a fonte do pai", async () => {
    await ui.mount(`<div class="ff-roboto"><p><span id="a">x</span></p></div>`);
    expect(await fontOf()).toBe(await computed(stack("Roboto")));
  });

  it("classe .font-family: sem a variavel herda; com a variavel usa o valor", async () => {
    await ui.mount(`<div style="font-family: cursive"><div id="a" class="font-family">x</div></div>`);
    expect(await fontOf()).toBe("cursive");
    await ui.mount(`<div id="a" class="font-family" style="--font-family: monospace">x</div>`);
    expect(await fontOf()).toBe("monospace");
  });

  it("a variavel nao passa para os filhos", async () => {
    await ui.mount(`<div class="ff-roboto"><div style="font-family: cursive"><div id="a" class="font-family">x</div></div></div>`);
    expect(await fontOf()).toBe("cursive");
  });

  it("os tokens --font-* podem ser trocados no tema", async () => {
    await ui.mount(`<div style="--font-roboto: monospace"><div id="a" class="ff-roboto">x</div></div>`);
    expect(await fontOf()).toBe("monospace");
  });

  it("nenhuma classe de componente comeca com ff-", () => {
    expect(componentClasses.length).toBeGreaterThan(100);
    expect(componentClasses.filter((c) => c.startsWith("ff-"))).toEqual([]);
  });

  it("ff- vence qualquer classe de componente", async () => {
    await ui.mount("");
    const expected = await computed(stack("Roboto"));
    const ignored = await ui.page.evaluate(
      ({ classes, expected }) => {
        const el = document.body.appendChild(document.createElement("div"));
        return classes.filter((c) => {
          el.className = `${c} ff-roboto`;
          return getComputedStyle(el).fontFamily !== expected;
        });
      },
      { classes: componentClasses, expected },
    );
    expect(ignored).toEqual([]);
  });
});