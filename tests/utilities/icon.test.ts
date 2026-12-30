import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { read, src, stripComments } from "../support/helpers";
import { useBrowser } from "../support/browser";

const sizes = [["icon-xs", 16], ["icon-sm", 20], ["", 24], ["icon-lg", 32], ["icon-xl", 40]] as const;
const families = [
  ["icon-outlined", "Material Symbols Outlined"],
  ["icon-rounded", "Material Symbols Rounded"],
  ["icon-sharp", "Material Symbols Sharp"],
];
const svg = `<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>`;
const mask = `url('data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><path d=%22M0 0h12v24H0z%22/></svg>')`;

describe("Utilitario icon", () => {
  const ui = useBrowser();
  const styleOf = (prop: string, sel = "#a") => ui.css(sel, prop);
  const size = async (sel = "#a") => {
    const b = await ui.box(sel);
    return [b.w, b.h];
  };

  it("a lista do teste cobre todas as classes do arquivo", () => {
    const css = stripComments(read(join(src, "utilities", "icon.css")));
    const inCss = [...new Set([...css.matchAll(/\.(icon[\w-]*)/g)].map((m) => m[1]))];
    const tested = [
      "icon", "icon-mask", "icon-filled", "icon-light", "icon-bold", "icon-spin", "icon-flip-rtl",
      ...sizes.map(([cls]) => cls).filter(Boolean),
      ...families.map(([cls]) => cls),
    ];
    expect(inCss.sort()).toEqual(tested.sort());
  });

  it.each(sizes)("tamanho '%s' = %ipx, em span e em svg", async (cls, px) => {
    await ui.mount(`<span id="a" class="icon ${cls}">${svg}</span><svg id="b" class="icon ${cls}" viewBox="0 0 24 24"></svg>`);
    expect(await size("#a")).toEqual([px, px]);
    expect(await size("#a svg")).toEqual([px, px]);
    expect(await size("#b")).toEqual([px, px]);
    expect(await styleOf("font-size")).toBe(`${px}px`);
  });

  it("o tamanho acompanha o rem e aceita --icon-size no style", async () => {
    await ui.mount(`<span id="a" class="icon">x</span>`, { fontSize: "24px" });
    expect(await size()).toEqual([36, 36]);
    // o .icon declara o tamanho: para trocar no style, a variavel vai no proprio elemento
    await ui.mount(`<span id="a" class="icon" style="--icon-size: 64px">x</span>`);
    expect(await size()).toEqual([64, 64]);
  });

  it("nao encolhe nem estica dentro de um flex e corta o texto da ligadura", async () => {
    await ui.mount(`<div class="d-flex" style="width:40px;height:80px"><span id="a" class="icon">favorite_border</span><div style="width:200px;flex:none"></div></div>`);
    expect(await size()).toEqual([24, 24]);
    expect(await styleOf("overflow")).toBe("hidden");
  });

  it("nao herda o estilo de texto do pai (ligadura intacta)", async () => {
    await ui.mount(
      `<div style="text-transform:uppercase;letter-spacing:4px;font-style:italic;font-weight:700;direction:rtl"><span id="a" class="icon">home</span></div>`,
    );
    expect(await styleOf("text-transform")).toBe("none");
    expect(await styleOf("letter-spacing")).toBe("normal");
    expect(await styleOf("font-style")).toBe("normal");
    expect(await styleOf("font-weight")).toBe("400");
    expect(await styleOf("direction")).toBe("ltr");
    expect(await styleOf("font-feature-settings")).toBe('"liga"');
  });

  it("herda a cor do texto, inclusive no desenho do svg", async () => {
    await ui.mount(`<div style="color:rgb(255,0,0)"><span id="a" class="icon">${svg}</span></div>`);
    expect(await styleOf("color")).toBe("rgb(255, 0, 0)");
    expect(await styleOf("fill", "#a path")).toBe("rgb(255, 0, 0)");
    expect(await ui.pixel(12, 12)).toEqual([255, 0, 0]);
  });

  it("classe de cor da paleta vale no proprio icone", async () => {
    await ui.mount(`<span id="a" class="icon clr-red-500">${svg}</span><span id="b" class="clr-red-500">x</span>`);
    expect(await styleOf("color")).toBe(await styleOf("color", "#b"));
  });

  it.each([
    ["d-none", "display", "none"],
    ["vert-top", "vertical-align", "top"],
    ["fw-bold", "font-weight", "700"],
  ])("utilitario %s vale no icone", async (cls, prop, value) => {
    await ui.mount(`<span id="a" class="icon ${cls}">x</span>`);
    expect(await styleOf(prop)).toBe(value);
  });

  it("classes de icone dos componentes mantem tamanho e cor quando somadas ao .icon", async () => {
    await ui.mount(
      `<div class="dialog" style="--dialog-accent: rgb(0,128,0)"><svg id="a" class="icon dialog-icon" viewBox="0 0 24 24"></svg></div>` +
        `<div style="color:rgb(255,0,0)"><svg id="b" class="icon chip-icon" viewBox="0 0 24 24"></svg></div>`,
    );
    expect(await styleOf("fill")).toBe("rgb(0, 128, 0)");
    const chip = await ui.css("#b", "inline-size");
    await ui.mount(`<svg id="b" class="chip-icon" viewBox="0 0 24 24"></svg>`);
    expect(chip).toBe(await ui.css("#b", "inline-size"));
  });

  it("icon-mask pinta o desenho com a cor do texto", async () => {
    await ui.mount(`<span id="a" class="icon icon-mask icon-xl" style="color:rgb(0,0,255);--icon-src: ${mask}"></span>`);
    await ui.page.waitForTimeout(100);
    expect(await ui.pixel(10, 20)).toEqual([0, 0, 255]);
    expect(await ui.pixel(30, 20)).toEqual([255, 255, 255]);
  });

  it.each(families)("%s usa a fonte %s", async (cls, font) => {
    await ui.mount(`<span id="a" class="icon ${cls}">home</span>`);
    expect((await styleOf("font-family")).startsWith(`"${font}"`)).toBe(true);
  });

  it("icon-filled, icon-light e icon-bold mudam a fonte variavel", async () => {
    const settings = async (cls: string) => {
      await ui.mount(`<span id="a" class="icon ${cls}">home</span>`);
      return styleOf("font-variation-settings");
    };
    expect(await settings("")).toBe('"FILL" 0, "GRAD" 0, "wght" 400');
    expect(await settings("icon-filled")).toBe('"FILL" 1, "GRAD" 0, "wght" 400');
    expect(await settings("icon-light")).toBe('"FILL" 0, "GRAD" 0, "wght" 300');
    expect(await settings("icon-filled icon-bold")).toBe('"FILL" 1, "GRAD" 0, "wght" 600');
  });

  it("icon-spin gira; com movimento reduzido gira mais devagar", async () => {
    try {
      for (const [motion, duration] of [["no-preference", "1s"], ["reduce", "3s"]] as const) {
        await ui.page.emulateMedia({ reducedMotion: motion });
        await ui.mount(`<span id="a" class="icon icon-spin">x</span>`);
        expect(await styleOf("animation-name")).toBe("icon-spin");
        expect(await styleOf("animation-duration"), motion).toBe(duration);
        expect(await styleOf("animation-iteration-count")).toBe("infinite");
      }
    } finally {
      await ui.page.emulateMedia({ reducedMotion: null });
    }
  });

  it("icon-flip-rtl espelha so em direita-para-esquerda", async () => {
    await ui.mount(`<span id="a" class="icon icon-flip-rtl">x</span>`);
    expect(await styleOf("scale")).toBe("none");
    await ui.mount(`<span id="a" class="icon icon-flip-rtl">x</span>`, { dir: "rtl" });
    expect(await styleOf("scale")).toBe("-1 1");
  });
});