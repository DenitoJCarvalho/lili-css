import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

// [classe, valor em em]
const spacings = [
  ["tighter", -0.05],
  ["tight", -0.025],
  ["wide", 0.025],
  ["wider", 0.05],
  ["widest", 0.1],
] as const;
const css = stripComments(read(join(src, "utilities", "letter-spacing.css")));

const componentClasses = [
  ...new Set(
    listCss(join(src, "components")).flatMap((f) =>
      [...stripComments(read(f)).matchAll(/([^{};]+)\{/g)]
        .filter((m) => !m[1].trim().startsWith("@"))
        .flatMap((m) => [...m[1].matchAll(/\.([a-zA-Z][\w-]*)/g)].map((c) => c[1])),
    ),
  ),
].sort();

describe("Utilitarios de letter-spacing", () => {
  const ui = useBrowser();
  // "normal" continua como texto; o resto vem em px
  const spacingOf = (sel = "#a") => ui.css(sel, "letter-spacing");
  const px = async (sel = "#a") => parseFloat(await spacingOf(sel));

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const inCss = [...css.matchAll(/^\.(ls-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual([...spacings.map(([name]) => `ls-${name}`), "ls-normal"].sort());
  });

  it.each(spacings)("ls-%s = %fem, proporcional a fonte do elemento", async (name, em) => {
    for (const size of [20, 40]) {
      await ui.mount(`<p id="a" class="outra ls-${name}" style="font-size:${size}px">x</p>`);
      expect(await px(), `${size}px`).toBeCloseTo(em * size, 3);
    }
  });

  it("ls-normal tira o espacamento herdado", async () => {
    await ui.mount(`<div style="letter-spacing:4px"><p id="a" class="ls-normal">x</p></div>`);
    expect(await spacingOf()).toBe("normal");
  });

  it("usa a fonte do proprio elemento junto com fs-", async () => {
    await ui.mount(`<p id="a" class="ls-widest fs-sm">x</p>`);
    expect(await px()).toBeCloseTo(1.4, 3);
  });

  it("classe .letter-spacing: sem a variavel fica normal; aceita px, rem e em", async () => {
    const inParent = (style: string) =>
      `<div style="letter-spacing:9px"><p id="a" class="letter-spacing" style="font-size:20px;${style}">x</p></div>`;
    await ui.mount(inParent(""));
    expect(await spacingOf()).toBe("normal");
    for (const [value, expected] of [["3px", "3px"], ["0.5rem", "8px"], ["0.2em", "4px"]]) {
      await ui.mount(inParent(`--letter-spacing: ${value}`));
      expect(await spacingOf(), value).toBe(expected);
    }
  });

  it("os filhos herdam o valor ja calculado em px", async () => {
    await ui.mount(`<div class="ls-widest" style="font-size:20px"><span id="a" style="font-size:40px">x</span></div>`);
    expect(await spacingOf()).toBe("2px");
  });

  it("a variavel nao passa para os filhos", async () => {
    await ui.mount(`<div class="ls-widest"><p id="a" class="letter-spacing">x</p></div>`);
    expect(await spacingOf()).toBe("normal");
  });

  it("muda a largura do texto", async () => {
    await ui.mount(
      ["ls-tighter", "ls-normal", "ls-widest"]
        .map((cls) => `<span id="${cls}" class="${cls}" style="font-size:32px">Lili.css</span><br>`)
        .join(""),
    );
    await ui.page.evaluate(() => document.fonts.ready);
    const width = async (cls: string) => (await ui.box(`#${cls}`)).w;
    expect(await width("ls-tighter")).toBeLessThan(await width("ls-normal"));
    expect(await width("ls-widest")).toBeGreaterThan(await width("ls-normal"));
  });

  it("vale em icones", async () => {
    await ui.mount(`<span id="a" class="icon ls-widest">x</span>`);
    expect(await px()).toBeCloseTo(2.4, 3);
  });

  it("nenhuma classe de componente comeca com ls-", () => {
    expect(componentClasses.length).toBeGreaterThan(100);
    expect(componentClasses.filter((c) => c.startsWith("ls-"))).toEqual([]);
  });

  it("ls- vence qualquer classe de componente", async () => {
    await ui.mount("");
    const ignored = await ui.page.evaluate((classes) => {
      const el = document.body.appendChild(document.createElement("div"));
      el.style.fontSize = "20px";
      return classes.filter((c) => {
        el.className = `${c} ls-widest`;
        // alguns componentes tem a propria fonte: compara com 0.1em do elemento
        const style = getComputedStyle(el);
        return Math.abs(parseFloat(style.letterSpacing) - parseFloat(style.fontSize) * 0.1) > 0.01;
      });
    }, componentClasses);
    expect(ignored).toEqual([]);
  });
});