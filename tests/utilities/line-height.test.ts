import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { listCss, read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

// [classe, multiplicador da fonte]
const heights = [
  ["none", 1],
  ["tight", 1.25],
  ["snug", 1.375],
  ["base", 1.5],
  ["relaxed", 1.625],
  ["loose", 2],
] as const;
const css = stripComments(read(join(src, "utilities", "line-height.css")));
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

describe("Utilitarios de line-height", () => {
  const ui = useBrowser();
  const heightOf = (sel = "#a") => ui.css(sel, "line-height");

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const inCss = [...css.matchAll(/^\.(lh-[\w-]+)\s*\{/gm)].map((m) => m[1]);
    expect(inCss.sort()).toEqual([...heights.map(([name]) => `lh-${name}`), "lh-normal"].sort());
  });

  it("lh-tight e lh-base batem com os tokens --lh-*", () => {
    for (const name of ["tight", "base"]) {
      const inClass = css.match(new RegExp(`\\.lh-${name}\\s*\\{\\s*--line-height:\\s*([^;]+);`))?.[1];
      const inToken = tokens.match(new RegExp(`--lh-${name}:\\s*([^;]+);`))?.[1];
      expect(inClass, name).toBe(inToken);
    }
  });

  it.each(heights)("lh-%s = %f vezes a fonte", async (name, factor) => {
    for (const size of [16, 40]) {
      await ui.mount(`<p id="a" class="outra lh-${name}" style="font-size:${size}px">x</p>`);
      expect(parseFloat(await heightOf()), `${size}px`).toBeCloseTo(factor * size, 3);
    }
  });

  it("lh-normal troca a altura do body", async () => {
    await ui.mount(`<p id="p">x</p><p id="a" class="lh-normal">x</p>`);
    expect(await heightOf("#p")).toBe("24px");
    expect(await heightOf()).toBe("normal");
  });

  it("o numero e herdado como multiplicador: cada filho usa a propria fonte", async () => {
    await ui.mount(`<div class="lh-loose"><p id="a" style="font-size:40px">x</p></div>`);
    expect(await heightOf()).toBe("80px");
  });

  it("classe .line-height: sem a variavel fica normal; aceita numero, px e %", async () => {
    const inParent = (style: string) =>
      `<div style="line-height:9"><p id="a" class="line-height" style="font-size:20px;${style}">x</p></div>`;
    await ui.mount(inParent(""));
    expect(await heightOf()).toBe("normal");
    for (const [value, expected] of [["3", "60px"], ["33px", "33px"], ["150%", "30px"], ["2em", "40px"]]) {
      await ui.mount(inParent(`--line-height: ${value}`));
      expect(await heightOf(), value).toBe(expected);
    }
  });

  it("a variavel nao passa para os filhos", async () => {
    await ui.mount(`<div class="lh-loose"><p id="a" class="line-height">x</p></div>`);
    expect(await heightOf()).toBe("normal");
  });

  it("muda a altura das linhas do texto", async () => {
    await ui.mount(`<div id="a" class="lh-loose" style="font-size:20px">linha 1<br>linha 2<br>linha 3</div>`);
    expect((await ui.box("#a")).h).toBe(120);
  });

  it("vale em titulos e em icones", async () => {
    await ui.mount(`<h2 id="a" class="lh-loose" style="font-size:20px">x</h2><span id="b" class="icon lh-loose">x</span>`);
    expect(await heightOf("#a")).toBe("40px");
    expect(await heightOf("#b")).toBe("48px");
  });

  it("nenhuma classe de componente comeca com lh-", () => {
    expect(componentClasses.length).toBeGreaterThan(100);
    expect(componentClasses.filter((c) => c.startsWith("lh-"))).toEqual([]);
  });

  it("lh- vence qualquer classe de componente", async () => {
    await ui.mount("");
    const ignored = await ui.page.evaluate((classes) => {
      const el = document.body.appendChild(document.createElement("div"));
      return classes.filter((c) => {
        el.className = `${c} lh-loose`;
        // alguns componentes tem a propria fonte: compara com 2x a do elemento
        const style = getComputedStyle(el);
        return Math.abs(parseFloat(style.lineHeight) - parseFloat(style.fontSize) * 2) > 0.01;
      });
    }, componentClasses);
    expect(ignored).toEqual([]);
  });
});