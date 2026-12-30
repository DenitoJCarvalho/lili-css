import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const weights = [
  ["thin", "100"],
  ["extralight", "200"],
  ["light", "300"],
  ["normal", "400"],
  ["medium", "500"],
  ["semibold", "600"],
  ["bold", "700"],
  ["extrabold", "800"],
];
const css = stripComments(read(join(src, "utilities", "font-weight.css")));

const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

describe("Utilitarios de font-weight", () => {
  const ui = useBrowser();
  const weightOf = (sel = "#a") => ui.css(sel, "font-weight");

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const inCss = [...css.matchAll(/^\.(fw-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual(weights.map(([name]) => `fw-${name}`).sort());
  });

  it.each(weights)("fw-%s = %s", async (name, value) => {
    await ui.mount(`<p id="a" class="outra fw-${name}">x</p><button id="b" class="fw-${name}">x</button>`);
    expect(await weightOf("#a")).toBe(value);
    expect(await weightOf("#b")).toBe(value);
  });

  it("fw-normal e fw-bold batem com os tokens --fw-*", async () => {
    await ui.mount(`<p id="a" style="font-weight: var(--fw-normal)">x</p><p id="b" style="font-weight: var(--fw-bold)">x</p>`);
    expect(await weightOf("#a")).toBe("400");
    expect(await weightOf("#b")).toBe("700");
  });

  it("troca o peso de titulos e de <strong>", async () => {
    await ui.mount(`<h1 id="a" class="fw-light">x</h1><strong id="b" class="fw-normal">x</strong>`);
    expect(await weightOf("#a")).toBe("300");
    expect(await weightOf("#b")).toBe("400");
  });

  it("classe .font-weight: sem a variavel fica em 400; aceita qualquer numero", async () => {
    await ui.mount(`<div class="fw-bold"><p id="a" class="font-weight">x</p></div>`);
    expect(await weightOf()).toBe("400");
    await ui.mount(`<p id="a" class="font-weight" style="--font-weight: 900">x</p>`);
    expect(await weightOf()).toBe("900");
    await ui.mount(`<p id="a" class="font-weight" style="--font-weight: 450">x</p>`);
    expect(await weightOf()).toBe("450");
  });

  // o @property so aceita numero: palavras como "bold" sao ignoradas
  it("--font-weight com palavra volta ao padrao", async () => {
    await ui.mount(`<p id="a" class="font-weight" style="--font-weight: bold">x</p>`);
    expect(await weightOf()).toBe("400");
  });

  it("os filhos herdam o peso", async () => {
    await ui.mount(`<div class="fw-semibold"><p><span id="a">x</span></p></div>`);
    expect(await weightOf()).toBe("600");
  });

  it("o peso muda o desenho das letras (fonte variavel)", async () => {
    await ui.mount(
      weights.map(([name]) => `<span id="${name}" class="ff-inter fw-${name}" style="font-size:64px">Lili.css</span><br>`).join(""),
    );
    await ui.page.evaluate(() => document.fonts.ready);
    const widths: number[] = [];
    for (const [name] of weights) widths.push((await ui.box(`#${name}`)).w);
    expect(widths).toEqual([...new Set(widths)].sort((a, b) => a - b));
  });

  it("nenhuma classe de componente comeca com fw-", () => {
    expect(componentClasses.length).toBeGreaterThan(100);
    expect(componentClasses.filter((c) => c.startsWith("fw-"))).toEqual([]);
  });

  it("fw- vence qualquer classe de componente", async () => {
    await ui.mount("");
    const ignored = await ui.page.evaluate((classes) => {
      const el = document.body.appendChild(document.createElement("div"));
      return classes.filter((c) => {
        el.className = `${c} fw-thin`;
        return getComputedStyle(el).fontWeight !== "100";
      });
    }, componentClasses);
    expect(ignored).toEqual([]);
  });
});